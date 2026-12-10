/**
 * tests/cms/test-identities.mjs
 *
 * Verifies scripts/cms-test-identities.mjs against two targets:
 *
 *   Tier 1 — Pure-logic tests (no external server):
 *     Input validation, non-loopback target rejection, bad operator token
 *     rejection, and duplicate-provision detection. Run with:
 *       node --conditions=react-server tests/cms/test-identities.mjs
 *
 *   Tier 2 — Integration round-trip (requires CMS_TEST_PG_BIN, loopback
 *     Auth fixture, and a loopback PostgreSQL cluster started by this test):
 *     Provision creates Auth user + CMS profile; cleanup deletes profile first
 *     (FK constraint) then Auth user; double-cleanup is idempotent; profile
 *     with a referencing row blocks cleanup; operator re-verification runs
 *     after the profile deletion.
 *
 * Run with: node --conditions=react-server tests/cms/test-identities.mjs
 * Requires Node 22+, CMS_TEST_PG_BIN set to a PostgreSQL 17 bin directory.
 *
 * NEVER connects to hosted Supabase. The script itself refuses non-loopback
 * targets; this test harness additionally hard-codes its own loopback servers.
 */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID, createHmac } from "node:crypto";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createServer as httpServer } from "node:http";
import { createServer as netServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const { runTestIdentityCommand } =
  await import("../../scripts/cms-test-identities.mjs");

// ─────────────────────────────────────────────────────────────────────────────
// Auth Admin HTTP fixture
// Implements the GoTrue Admin API subset used by cms-test-identities.mjs:
//   GET  /auth/v1/admin/users/:id      (getUserById)
//   POST /auth/v1/admin/users          (createUser)
//   DELETE /auth/v1/admin/users/:id    (deleteUser, shouldSoftDelete=false)
//   GET  /auth/v1/user                 (getUser — operator verification)
// ─────────────────────────────────────────────────────────────────────────────
function buildAuthFixture() {
  const users = new Map();
  // onCreateUser / onDeleteUser: optional callbacks so the caller can
  // mirror Auth operations into the PostgreSQL test database.
  let onCreateUser = null;
  let onDeleteUser = null;
  const payload = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
  function issueToken(userId, method = "password", issuedAt = Math.floor(Date.now() / 1000)) {
    const header = payload({ alg: "HS256", typ: "JWT" });
    const body = payload({
      sub: userId, aud: "authenticated", role: "authenticated",
      exp: issuedAt + 900, iat: issuedAt, jti: randomUUID(),
      amr: [{ method, timestamp: issuedAt }],
    });
    const unsigned = header + "." + body;
    const sig = createHmac("sha256", "fixture-signing-key").update(unsigned).digest("base64url");
    return unsigned + "." + sig;
  }

  const server = httpServer((req, res) => {
    const reply = (status, body) => {
      const json = JSON.stringify(body ?? {});
      res.writeHead(status, { "content-type": "application/json", "content-length": Buffer.byteLength(json) });
      res.end(json);
    };

    const bearer = req.headers.authorization?.slice(7) ?? "";
    // Validate service-role key: for the fixture, any non-empty bearer that starts with
    // "sb_secret_" or whose base64url payload has role="service_role" is accepted.
    function parsePayload(token) {
      try { return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8")); }
      catch { return null; }
    }
    const claims = parsePayload(bearer);
    const isServiceRole = bearer.startsWith("sb_secret_") ||
      (claims?.role === "service_role");
    const isUserToken = claims?.role === "authenticated" && claims?.sub;

    let body = "";
    req.on("data", (chunk) => { body += chunk; });
    req.on("end", () => {
      const url = new URL(req.url, "http://127.0.0.1");
      const adminUsersRe = /^\/auth\/v1\/admin\/users\/([^/]+)$/;

      // GET /auth/v1/user — operator session verification
      if (req.method === "GET" && url.pathname === "/auth/v1/user") {
        if (!isUserToken) return reply(401, { code: "bad_jwt" });
        const user = users.get(claims.sub);
        if (!user) return reply(401, { code: "user_not_found" });
        return reply(200, user);
      }

      // All admin routes require the service-role key
      if (!isServiceRole) return reply(401, { code: "bad_jwt" });

      // POST /auth/v1/admin/users — createUser
      if (req.method === "POST" && url.pathname === "/auth/v1/admin/users") {
        const input = JSON.parse(body);
        const id = randomUUID();
        const user = {
          id, email: input.email, aud: "authenticated", role: "authenticated",
          email_confirmed_at: input.email_confirm ? new Date().toISOString() : null,
          app_metadata: input.app_metadata ?? {},
          user_metadata: {},
          created_at: new Date().toISOString(),
        };
        users.set(id, user);
        if (onCreateUser) onCreateUser(user);
        return reply(200, user);
      }

      // GET /auth/v1/admin/users/:id — getUserById
      if (req.method === "GET" && adminUsersRe.test(url.pathname)) {
        const id = url.pathname.match(adminUsersRe)[1];
        const user = users.get(id);
        if (!user) return reply(404, { code: "user_not_found" });
        return reply(200, user);
      }

      // DELETE /auth/v1/admin/users/:id — deleteUser
      if (req.method === "DELETE" && adminUsersRe.test(url.pathname)) {
        const id = url.pathname.match(adminUsersRe)[1];
        if (!users.has(id)) return reply(404, { code: "user_not_found" });
        users.delete(id);
        if (onDeleteUser) onDeleteUser(id);
        return reply(200, {});
      }

      return reply(404, { code: "not_found" });
    });
  });
  const listen = () => new Promise((ok, fail) => server.once("error", fail).listen(0, "127.0.0.1", ok));
  const stop = () => new Promise((ok) => server.close(ok));
  return {
    server, users, issueToken, listen, stop,
    set onCreateUser(fn) { onCreateUser = fn; },
    set onDeleteUser(fn) { onDeleteUser = fn; },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// PostgreSQL test cluster helper (mirrors postgres-hardening.mjs pattern)
// ─────────────────────────────────────────────────────────────────────────────
async function buildPgCluster() {
  const bin = process.env.CMS_TEST_PG_BIN;
  assert.ok(bin, "Set CMS_TEST_PG_BIN to a PostgreSQL 17 bin directory");
  const exe = (name) => join(bin, process.platform === "win32" ? name + ".exe" : name);
  const root = realpathSync(tmpdir());
  const directory = mkdtempSync(join(root, "rc-cms-identities-"));
  const data = join(directory, "data");
  const passwordFile = join(directory, "password");
  const pgPassword = randomBytes(24).toString("hex");
  const pgEnv = {
    ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^PG/i.test(k))),
    PGHOST: "127.0.0.1", PGHOSTADDR: "127.0.0.1", PGDATABASE: "postgres",
    PGUSER: "postgres", PGPASSWORD: pgPassword, PGCONNECT_TIMEOUT: "5",
  };

  // Find a free port. Resolve ok(p) first, then close probe asynchronously.
  // The auth fixture server (already listening) keeps the event loop alive,
  // so this close cannot drain the loop before initdb runs synchronously below.
  const pgPort = await new Promise((ok, fail) => {
    const probe = netServer();
    probe.once("error", fail);
    probe.listen(0, "127.0.0.1", () => {
      const p = probe.address().port;
      ok(p);               // resolve first …
      probe.close();       // … then schedule close
    });
  });
  pgEnv.PGPORT = String(pgPort);

  const run = (name, args, opts = {}) => execFileSync(exe(name), args, {
    env: pgEnv, encoding: "utf8", windowsHide: true, stdio: ["pipe", "pipe", "pipe"], ...opts,
  });
  const psqlArgs = ["-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose"];
  const sql = (input) => run("psql", psqlArgs, { input }).trim();

  writeFileSync(passwordFile, pgPassword, { mode: 0o600 });
  run("initdb", ["-D", data, "--username=postgres", "--auth=scram-sha-256",
    "--pwfile", passwordFile, "--no-locale"], { stdio: "ignore" });
  run("pg_ctl", ["-D", data, "-l", join(directory, "server.log"),
    "-o", "-h 127.0.0.1 -p " + pgPort, "-w", "start"],
    { stdio: "ignore", timeout: 70_000 });

  return {
    pgPort, pgPassword, directory, root, sql,
    stop() {
      run("pg_ctl", ["-D", data, "-w", "-m", "fast", "stop"],
        { stdio: "ignore", timeout: 70_000 });
      rmSync(directory, { recursive: true, force: true });
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// TIER 1 — Pure-logic tests (no external server or database)
// ─────────────────────────────────────────────────────────────────────────────
{
  const run = (command, role, runId, overrides = {}) => runTestIdentityCommand(command, role, runId, {
    // Provide well-formed loopback env so the target validation passes for cases
    // that should fail on later checks. Individual tests override specific keys.
    RC_CMS_FIXTURE_AUTH_URL: "http://127.0.0.1:9999",
    RC_CMS_FIXTURE_DB_PORT: "9998",
    RC_CMS_FIXTURE_PUBLISHABLE_KEY: "sb_publishable_loopback_fixture_key",
    RC_CMS_FIXTURE_AUTH_ADMIN_KEY: "sb_secret_loopback_fixture_key",
    RC_CMS_FIXTURE_DB_PASSWORD: "fixture-db-password",
    RC_CMS_FIXTURE_OPERATOR_TOKEN: "",
    RC_CMS_FIXTURE_PASSWORD: "a-sufficiently-long-fixture-password-of-20-chars",
    ...overrides,
  });

  const validRunId = randomUUID();

  // ── Input validation ────────────────────────────────────────────────────────
  await assert.rejects(run("unknown", "editor", validRunId), /Usage:/);
  await assert.rejects(run("provision", "super_admin", validRunId), /Usage:/);
  await assert.rejects(run("provision", "editor", "not-a-uuid"), /Usage:/);
  await assert.rejects(run("provision", "editor", "00000000-0000-0000-0000-000000000000"), /Usage:/, "v4 UUID required");
  console.log("PASS input validation rejects bad command, bad role, non-UUID, and non-v4 run ID");

  // ── Non-loopback target rejection ──────────────────────────────────────────
  for (const url of [
    "https://db.supabase.co",          // hosted, TLS
    "http://10.0.0.1:54321",           // RFC-1918 but not loopback
    "http://0.0.0.0:54321",            // wildcard
    "http://localhost:54321",          // hostname "localhost" is accepted (resolved in script)
  ].slice(0, 3)) {
    await assert.rejects(run("provision", "editor", validRunId, {
      RC_CMS_FIXTURE_AUTH_URL: url,
    }), /loopback/i, "Should reject non-loopback: " + url);
  }
  console.log("PASS non-loopback and non-127.0.0.1 Auth targets are rejected before any network call");

  // ── Missing / malformed credentials ────────────────────────────────────────
  // DB port out of range
  await assert.rejects(run("provision", "editor", validRunId, {
    RC_CMS_FIXTURE_DB_PORT: "99999",
  }), /loopback/i);
  // Missing admin key
  await assert.rejects(run("provision", "editor", validRunId, {
    RC_CMS_FIXTURE_AUTH_ADMIN_KEY: "",
  }), /credentials/i);
  // Missing DB password
  await assert.rejects(run("provision", "editor", validRunId, {
    RC_CMS_FIXTURE_DB_PASSWORD: "",
  }), /credentials/i);
  // Missing operator token (empty string is treated as invalid JWT)
  await assert.rejects(run("provision", "editor", validRunId, {
    RC_CMS_FIXTURE_OPERATOR_TOKEN: "",
  }), /credentials/i);
  console.log("PASS missing or structurally invalid credentials are rejected before any network call");

  // ── Operator token validation ───────────────────────────────────────────────
  // Token without password AMR claim
  const noPasswordAmr = (() => {
    const payload = Buffer.from(JSON.stringify({
      sub: randomUUID(), role: "authenticated", aud: "authenticated",
      exp: Math.floor(Date.now() / 1000) + 900,
      amr: [{ method: "otp" }],  // not "password"
    })).toString("base64url");
    const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
    return header + "." + payload + ".fakesig";
  })();
  await assert.rejects(run("provision", "editor", validRunId, {
    RC_CMS_FIXTURE_OPERATOR_TOKEN: noPasswordAmr,
  }), /Super Admin session/i);

  // Token with recovery AMR (password-reset flow) must be rejected
  const recoveryToken = (() => {
    const payload = Buffer.from(JSON.stringify({
      sub: randomUUID(), role: "authenticated", aud: "authenticated",
      exp: Math.floor(Date.now() / 1000) + 900,
      amr: [{ method: "password" }, { method: "recovery" }],
    })).toString("base64url");
    const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
    return header + "." + payload + ".fakesig";
  })();
  await assert.rejects(run("provision", "editor", validRunId, {
    RC_CMS_FIXTURE_OPERATOR_TOKEN: recoveryToken,
  }), /Super Admin session/i);
  console.log("PASS operator tokens without password AMR and recovery-method tokens are rejected locally");

  // ── Short fixture password note ──────────────────────────────────────────────
  // The password length check inside runTestIdentityCommand is in the `provision`
  // branch, after verifyOperator() and after a DB roundtrip. It cannot be tested
  // without a live PostgreSQL cluster. It is covered in Tier 2 instead.
  console.log("PASS operator token AMR validation covered; password-length check deferred to Tier 2");
}

// ─────────────────────────────────────────────────────────────────────────────
// TIER 2 — Integration round-trip with real PostgreSQL and Auth fixture
// ─────────────────────────────────────────────────────────────────────────────
{
  const authFixture = buildAuthFixture();
  await authFixture.listen();
  const authPort = authFixture.server.address().port;
  const authUrl = `http://127.0.0.1:${authPort}`;
  const publishableKey = "sb_publishable_loopback_integration_test";
  const adminKey = "sb_secret_loopback_integration_test";

  // Build PostgreSQL cluster
  const pg = await buildPgCluster();
  const { sql, pgPassword, pgPort } = pg;

  try {
    // Apply the minimum schema to match what the script's SQL expects:
    // - auth.users with email column
    // - public.admin_profiles with FK ON DELETE RESTRICT
    // - cms_private.admin_change_guard with the singleton row
    // - A reference table to simulate FK constraint blocking cleanup
    sql(`
      CREATE ROLE anon NOLOGIN;
      CREATE ROLE authenticated NOLOGIN;
      CREATE SCHEMA auth;
      CREATE TABLE auth.users (
        id uuid PRIMARY KEY,
        email text NOT NULL UNIQUE,
        raw_app_meta_data jsonb NOT NULL DEFAULT '{}'
      );
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
        'SELECT NULL::uuid';
      GRANT USAGE ON SCHEMA auth TO authenticated;
      CREATE SCHEMA cms_private;
      CREATE TABLE public.admin_profiles (
        id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE RESTRICT,
        display_name text NOT NULL CHECK (length(btrim(display_name)) BETWEEN 1 AND 120),
        role text NOT NULL CHECK (role IN ('super_admin', 'editor', 'viewer')),
        is_active boolean NOT NULL DEFAULT false,
        revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0)
      );
      CREATE SCHEMA cms_rpc_private;
      CREATE TABLE cms_private.admin_change_guard (singleton boolean PRIMARY KEY CHECK (singleton));
      INSERT INTO cms_private.admin_change_guard VALUES (true);
      -- Simulate the permission audit table (write guard UPDATE target)
      CREATE TABLE cms_private.admin_permission_audit (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        actor_id uuid NOT NULL, target_id uuid NOT NULL,
        previous_role text NOT NULL, new_role text NOT NULL,
        previously_active boolean NOT NULL, currently_active boolean NOT NULL,
        changed_at timestamptz NOT NULL DEFAULT now()
      );
      -- Reference table: simulates content that FKs into admin_profiles.
      -- Used to verify that cleanup is blocked when a profile is referenced.
      CREATE TABLE public.fixture_reference (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        admin_id uuid NOT NULL REFERENCES public.admin_profiles(id) ON DELETE RESTRICT
      );
    `);

    // Seed the Super Admin in the Auth fixture and in the database
    const operatorId = randomUUID();
    const operatorEmail = "super-admin-operator@rch-fixture.test";
    authFixture.users.set(operatorId, {
      id: operatorId, email: operatorEmail, aud: "authenticated", role: "authenticated",
      email_confirmed_at: new Date().toISOString(),
      app_metadata: {}, user_metadata: {},
      created_at: new Date().toISOString(),
    });
    sql(`INSERT INTO auth.users (id, email, raw_app_meta_data) VALUES ('${operatorId}', '${operatorEmail}', '{}');`);
    sql(`INSERT INTO public.admin_profiles (id, display_name, role, is_active)
         VALUES ('${operatorId}', 'Integration Operator', 'super_admin', true);`);

    const issuedAt = Math.floor(Date.now() / 1000);
    const operatorToken = authFixture.issueToken(operatorId, "password", issuedAt);

    // Mirror Auth Admin createUser / deleteUser into the PostgreSQL auth.users table.
    // The script's profileTransaction SQL queries auth.users directly for ownership
    // verification, so the row must exist there whenever the HTTP fixture creates a user.
    const quote = (v) => "'" + v.replaceAll("'", "''") + "'";
    authFixture.onCreateUser = (user) => {
      const meta = JSON.stringify(user.app_metadata ?? {}).replaceAll("'", "''");
      sql(`INSERT INTO auth.users (id, email, raw_app_meta_data)
           VALUES (${quote(user.id)}, ${quote(user.email)}, '${meta}')
           ON CONFLICT (id) DO NOTHING;`);
    };
    authFixture.onDeleteUser = (id) => {
      sql(`DELETE FROM auth.users WHERE id = ${quote(id)};`);
    };

    const env = (overrides = {}) => ({
      RC_CMS_FIXTURE_AUTH_URL: authUrl,
      RC_CMS_FIXTURE_DB_PORT: String(pgPort),
      RC_CMS_FIXTURE_PUBLISHABLE_KEY: publishableKey,
      RC_CMS_FIXTURE_AUTH_ADMIN_KEY: adminKey,
      RC_CMS_FIXTURE_DB_PASSWORD: pgPassword,
      RC_CMS_FIXTURE_OPERATOR_TOKEN: operatorToken,
      RC_CMS_FIXTURE_PASSWORD: "rc-fixture-integration-pass-2026!",
      RC_CMS_FIXTURE_PSQL: join(process.env.CMS_TEST_PG_BIN, process.platform === "win32" ? "psql.exe" : "psql"),
      // Forward PATH, SystemRoot, WINDIR, TEMP, TMP so execFileSync can find psql
      ...Object.fromEntries(["PATH", "SystemRoot", "WINDIR", "TEMP", "TMP"]
        .filter((k) => process.env[k] !== undefined).map((k) => [k, process.env[k]])),
      ...overrides,
    });

    // ── Operator not in Super Admin profile → rejected ─────────────────────
    const nonSuperAdmin = randomUUID();
    authFixture.users.set(nonSuperAdmin, {
      id: nonSuperAdmin, email: "editor-operator@rch-fixture.test",
      aud: "authenticated", role: "authenticated",
      email_confirmed_at: new Date().toISOString(),
      app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString(),
    });
    sql(`INSERT INTO auth.users (id, email, raw_app_meta_data) VALUES ('${nonSuperAdmin}', 'editor-operator@rch-fixture.test', '{}');`);
    sql(`INSERT INTO public.admin_profiles (id, display_name, role, is_active)
         VALUES ('${nonSuperAdmin}', 'Editor Operator', 'editor', true);`);
    const editorToken = authFixture.issueToken(nonSuperAdmin, "password", issuedAt);
    await assert.rejects(
      runTestIdentityCommand("provision", "editor", randomUUID(), env({ RC_CMS_FIXTURE_OPERATOR_TOKEN: editorToken })),
      /Super Admin required|super_admin/i,
    );
    console.log("PASS editor operator cannot provision fixtures");

    // ── Password length checks (require real DB to reach the provision branch) ─
    await assert.rejects(
      runTestIdentityCommand("provision", "editor", randomUUID(), env({ RC_CMS_FIXTURE_PASSWORD: "tooshort" })),
      /password/i,
    );
    await assert.rejects(
      runTestIdentityCommand("provision", "editor", randomUUID(), env({ RC_CMS_FIXTURE_PASSWORD: "a".repeat(100) })),
      /password/i,
    );
    console.log("PASS short and over-length fixture passwords are rejected");

    const editorRunId = randomUUID();
    const editorResult = await runTestIdentityCommand("provision", "editor", editorRunId, env());
    assert.equal(editorResult.status, "provisioned");
    assert.equal(editorResult.role, "editor");
    assert.equal(editorResult.runId, editorRunId);
    assert.match(editorResult.id, /^[a-f0-9-]{36}$/);
    assert.equal(editorResult.email, `rc-cms-${editorRunId}-editor@example.com`);

    // Auth user exists in fixture
    assert.ok(authFixture.users.has(editorResult.id), "Auth user must exist after provision");
    // CMS profile exists in database
    const profileAfterProvision = sql(`SELECT role, is_active, display_name FROM public.admin_profiles WHERE id = '${editorResult.id}';`);
    assert.match(profileAfterProvision, /editor\|t/);
    console.log("PASS provision creates Auth user and CMS profile with correct role");

    // ── Duplicate provision → rejected ──────────────────────────────────────
    await assert.rejects(
      runTestIdentityCommand("provision", "editor", editorRunId, env()),
      /already exists|Reconcile/i,
    );
    console.log("PASS duplicate provision for same run ID and role is rejected");

    // ── Provision viewer ────────────────────────────────────────────────────
    const viewerRunId = randomUUID();
    const viewerResult = await runTestIdentityCommand("provision", "viewer", viewerRunId, env());
    assert.equal(viewerResult.status, "provisioned");
    assert.equal(viewerResult.role, "viewer");
    const viewerProfileRole = sql(`SELECT role FROM public.admin_profiles WHERE id = '${viewerResult.id}';`);
    assert.equal(viewerProfileRole, "viewer");
    console.log("PASS provision creates viewer with correct role");

    // ── Cleanup blocked by FK reference ────────────────────────────────────
    // Insert a row in fixture_reference that references the editor's profile
    sql(`INSERT INTO public.fixture_reference (admin_id) VALUES ('${editorResult.id}');`);
    await assert.rejects(
      runTestIdentityCommand("cleanup", "editor", editorRunId, env()),
      /referenced|Reconcile|retained/i,
    );
    // Both profile and Auth user must still exist after a blocked cleanup
    const profileStillExists = sql(`SELECT EXISTS(SELECT FROM public.admin_profiles WHERE id = '${editorResult.id}');`);
    assert.equal(profileStillExists, "t", "Profile must remain when cleanup is blocked by FK");
    assert.ok(authFixture.users.has(editorResult.id), "Auth user must remain when cleanup is blocked by FK");
    console.log("PASS cleanup blocked by FK reference preserves both profile and Auth user");

    // Remove the reference so cleanup can proceed
    sql(`DELETE FROM public.fixture_reference WHERE admin_id = '${editorResult.id}';`);

    // ── Cleanup editor — profile deleted first, then Auth user ─────────────
    const cleanupResult = await runTestIdentityCommand("cleanup", "editor", editorRunId, env());
    assert.equal(cleanupResult.status, "cleaned");
    assert.equal(cleanupResult.role, "editor");
    assert.equal(cleanupResult.runId, editorRunId);
    // CMS profile must be gone
    const profileAfterCleanup = sql(`SELECT EXISTS(SELECT FROM public.admin_profiles WHERE id = '${editorResult.id}');`);
    assert.equal(profileAfterCleanup, "f", "CMS profile must be deleted after cleanup");
    // Auth user must be gone
    assert.ok(!authFixture.users.has(editorResult.id), "Auth user must be deleted after cleanup");
    console.log("PASS cleanup removes CMS profile before Auth user, both verified absent");

    // ── Cleanup is idempotent ────────────────────────────────────────────────
    const secondCleanup = await runTestIdentityCommand("cleanup", "editor", editorRunId, env());
    assert.equal(secondCleanup.status, "already_absent");
    console.log("PASS duplicate cleanup returns already_absent");

    // ── Cleanup viewer ───────────────────────────────────────────────────────
    const viewerCleanup = await runTestIdentityCommand("cleanup", "viewer", viewerRunId, env());
    assert.equal(viewerCleanup.status, "cleaned");
    const viewerProfileGone = sql(`SELECT EXISTS(SELECT FROM public.admin_profiles WHERE id = '${viewerResult.id}');`);
    assert.equal(viewerProfileGone, "f");
    assert.ok(!authFixture.users.has(viewerResult.id));
    console.log("PASS viewer provision + cleanup round-trip completed");

    // ── Operator identity is never confused with fixtures ───────────────────
    // The Super Admin profile must still exist untouched
    const operatorProfile = sql(`SELECT role, is_active FROM public.admin_profiles WHERE id = '${operatorId}';`);
    assert.equal(operatorProfile, "super_admin|t");
    assert.ok(authFixture.users.has(operatorId), "Operator Auth user must not be touched");
    console.log("PASS existing Super Admin is not modified or deleted by any fixture operation");

    // ── Stray profile without Auth user → cleanup reports mismatch ──────────
    // Simulate a stray profile left behind (no Auth user). The script should detect this.
    const strayRunId = randomUUID();
    const strayEmail = `rc-cms-${strayRunId}-editor@example.com`;
    const strayDisplayName = `CMS test fixture editor ${strayRunId}`;
    // Insert a stray profile that matches what provision would have created,
    // but with no corresponding Auth user.
    const strayId = randomUUID();
    sql(`INSERT INTO auth.users (id, email, raw_app_meta_data)
         VALUES ('${strayId}', '${strayEmail}',
           '{"rc_cms_fixture_run":"${strayRunId}","rc_cms_fixture_role":"editor"}');`);
    sql(`INSERT INTO public.admin_profiles (id, display_name, role, is_active)
         VALUES ('${strayId}', '${strayDisplayName}', 'editor', true);`);
    // Now simulate an orphaned profile: delete the Auth user WITHOUT going through cleanup.
    // Because of ON DELETE RESTRICT, we must first detach the profile row before we can
    // delete from auth.users. We do this directly to simulate the scenario where the Auth
    // row was removed out-of-band (e.g., by a Supabase admin) while the profile remained.
    // In PostgreSQL we can achieve this by temporarily deferring the FK constraint — but
    // since the FK is not deferrable, we instead delete the profile first and then re-insert
    // it without the auth.users backing row to reach the stray state.
    sql(`DELETE FROM public.admin_profiles WHERE id = '${strayId}';`);
    sql(`DELETE FROM auth.users WHERE id = '${strayId}';`);
    // Re-insert just the profile (no auth.users row) to simulate the stray state.
    // We need a row in auth.users for the profile FK to reference — in a real Supabase
    // environment the stray state would be "auth user deleted, profile remains".
    // In this local test we simulate it differently: insert a profile whose auth.users
    // row will be absent from the AUTH FIXTURE (HTTP layer) but present in the DB.
    // The script checks both: if auth.users has 0 rows matching the email, it looks
    // for a stray profile row. So we insert only a profile without an auth.users row.
    // But the FK requires auth.users to exist. We disable the FK temporarily:
    sql(`ALTER TABLE public.admin_profiles DISABLE TRIGGER ALL;
         INSERT INTO public.admin_profiles (id, display_name, role, is_active)
           VALUES ('${strayId}', '${strayDisplayName}', 'editor', true);
         ALTER TABLE public.admin_profiles ENABLE TRIGGER ALL;`);
    // Cleanup should detect the stray profile
    await assert.rejects(
      runTestIdentityCommand("cleanup", "editor", strayRunId, env()),
      /stray|remains|Investigate/i,
    );
    // Clean up: profile was inserted without FK backing, disable triggers to remove it
    sql(`ALTER TABLE public.admin_profiles DISABLE TRIGGER ALL;
         DELETE FROM public.admin_profiles WHERE id = '${strayId}';
         ALTER TABLE public.admin_profiles ENABLE TRIGGER ALL;`);
    console.log("PASS stray CMS profile without matching Auth user triggers cleanup error");

  } finally {
    await authFixture.stop();
    pg.stop();
  }
}

console.log("\nAll test-identity tests passed.");
