import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

// ── Seed UUIDs (same as postgres-hardening.mjs for consistency) ──────────
const a        = "10000000-0000-4000-8000-000000000001"; // super_admin active
const b        = "10000000-0000-4000-8000-000000000002"; // super_admin active
const editor   = "10000000-0000-4000-8000-000000000003"; // editor active
const viewer   = "10000000-0000-4000-8000-000000000004"; // viewer active
const inactive = "10000000-0000-4000-8000-000000000005"; // super_admin inactive
const absent   = "10000000-0000-4000-8000-000000000099"; // no profile at all

const bin = process.env.CMS_TEST_PG_BIN;
assert.ok(bin, "Set CMS_TEST_PG_BIN to a PostgreSQL 17 bin directory");

const exe   = (name) => join(bin, process.platform === "win32" ? name + ".exe" : name);
const root  = realpathSync(tmpdir());
const directory  = mkdtempSync(join(root, "rc-cms-publish-"));
const data  = join(directory, "data");
const passwordFile = join(directory, "password");
const password = randomBytes(24).toString("hex");

// Keep OS settings needed by executables; strip all inherited libpq settings.
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^PG/i.test(k))),
  PGHOST:           "127.0.0.1",
  PGHOSTADDR:       "127.0.0.1",
  PGDATABASE:       "postgres",
  PGUSER:           "postgres",
  PGPASSWORD:       password,
  PGCONNECT_TIMEOUT: "5",
};
const portProbe = createServer();
await new Promise((ok, fail) => portProbe.once("error", fail).listen(0, "127.0.0.1", ok));
env.PGPORT = String(portProbe.address().port);
await new Promise((ok) => portProbe.close(ok));

const run = (name, args, options = {}) =>
  execFileSync(exe(name), args, { env, encoding: "utf8", windowsHide: true, ...options });
const psqlArgs = ["-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose"];
const sql = (source) =>
  run("psql", psqlArgs, { input: source, stdio: ["pipe", "pipe", "pipe"] }).trim();
const sqlError = (stderr, code) => new RegExp("ERROR:\\s+" + code + "\\b").test(stderr);
const expectError = (source, code) =>
  assert.throws(() => sql(source), (err) => sqlError(err.stderr, code), "Expected SQLSTATE " + code);

// ── RPC helpers ───────────────────────────────────────────────────────────
// publish_snapshot(p_actor_id, key, hash, size, schema_ver, summary, diff)
const publish = (actorId, key, hash = "abc123", size = 1024, schemaVer = 1, summary = "test", diff = "null") =>
  `SELECT cms.publish_snapshot('${actorId}','${key}','${hash}',${size},${schemaVer},'${summary}',${diff});`;

// rollback_snapshot(p_actor_id, target_snapshot_id, summary)
const rollback = (actorId, targetId, summary = "rollback") =>
  `SELECT cms.rollback_snapshot('${actorId}','${targetId}','${summary}');`;

// Count active snapshots
const countActive = () => sql("SELECT count(*) FROM public.snapshot_versions WHERE status = 'active';");
// Get the current active snapshot key
const activeKey = () => sql("SELECT snapshot_key FROM public.snapshot_versions WHERE status = 'active';");
// Get all snapshot ids ordered by created_at
const allIds = () => sql("SELECT id FROM public.snapshot_versions ORDER BY created_at;");
// Get snapshot status by id
const statusOf = (id) => sql(`SELECT status FROM public.snapshot_versions WHERE id = '${id}';`);

// Spawn a long-running psql session for concurrency tests
function session(name) {
  const child = spawn(exe("psql"), psqlArgs, {
    env: { ...env, PGAPPNAME: name },
    windowsHide: true,
    stdio: ["pipe", "pipe", "pipe"],
  });
  let out = "";
  let err = "";
  child.stdout.setEncoding("utf8").on("data", (chunk) => { out += chunk; });
  child.stderr.setEncoding("utf8").on("data", (chunk) => { err += chunk; });
  const done = new Promise((ok, fail) => {
    child.on("error", fail);
    child.on("close", (code) => ok({ code, out, err }));
  });
  return { child, done, get output() { return out; } };
}

// ── Bootstrap a minimal PostgreSQL environment ────────────────────────────
// The migration applies as postgres (superuser), which is the cluster default.
// We need: auth.users table + auth.uid() stub, standard roles, and the three
// migration files in dependency order.

const bootstrapSQL = `
-- Roles expected by the migrations
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF; END $$;

-- Minimal auth schema (simulates Supabase Auth internals)
CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE IF NOT EXISTS auth.users (id uuid PRIMARY KEY, email text NOT NULL);

-- auth.jwt() reads from a GUC that tests set directly
CREATE OR REPLACE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('request.jwt.claims', true), '')::jsonb
$$;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT (auth.jwt() ->> 'sub')::uuid
$$;

GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
GRANT SELECT ON auth.users TO authenticated, service_role;

-- Seed auth identities (UUIDs only; no Auth service involved)
INSERT INTO auth.users (id, email) VALUES
  ('${a}',        'super.a@example.test'),
  ('${b}',        'super.b@example.test'),
  ('${editor}',   'editor@example.test'),
  ('${viewer}',   'viewer@example.test'),
  ('${inactive}', 'inactive@example.test')
ON CONFLICT (id) DO NOTHING;
`;

// Utility: strip the BEGIN/COMMIT wrapper that 20261204000000 adds
// (it wraps in an explicit transaction which is fine for psql -f but we need
// to replay it via input so we strip those two keywords at the top-level only).
// We replay using -f (file path) to avoid quoting issues with the complex SQL.

let started = false;
try {
  writeFileSync(passwordFile, password, { mode: 0o600 });
  run("initdb", ["-D", data, "--username=postgres", "--auth=scram-sha-256",
    "--pwfile", passwordFile, "--no-locale"],
    { stdio: ["ignore", "pipe", "pipe"] });
  run("pg_ctl", ["-D", data, "-l", join(directory, "server.log"),
    "-o", "-h 127.0.0.1 -p " + env.PGPORT, "-w", "start"],
    { stdio: "ignore", timeout: 70000 });
  started = true;

  // Apply bootstrap SQL then three migration files in dependency order.
  sql(bootstrapSQL);
  run("psql", [...psqlArgs, "-f",
    resolve("supabase/migrations/20261204000000_cms_admin_profiles.sql")]);
  run("psql", [...psqlArgs, "-f",
    resolve("supabase/migrations/20261204010000_cms_admin_security_hardening.sql")]);
  run("psql", [...psqlArgs, "-f",
    resolve("supabase/migrations/20261208045000_cms_publish_snapshots.sql")]);

  // Seed admin profiles matching the postgres-hardening.mjs fixture
  sql(`
    INSERT INTO public.admin_profiles (id, display_name, role, is_active) VALUES
      ('${a}',        'Super A',   'super_admin', true),
      ('${b}',        'Super B',   'super_admin', true),
      ('${editor}',   'Editor',    'editor',      true),
      ('${viewer}',   'Viewer',    'viewer',      true),
      ('${inactive}', 'Inactive',  'super_admin', false);
  `);

  // ── Test 1: Initial publication ──────────────────────────────────────────
  // super_admin publishes first snapshot; verify 1 active row, correct key,
  // audit log entry with correct actor_id and role.
  sql(publish(a, "snapshots/home-v1.json"));
  assert.equal(countActive(), "1", "T1: expected 1 active snapshot");
  assert.equal(activeKey(), "snapshots/home-v1.json", "T1: active key mismatch");
  {
    const auditRow = sql(
      `SELECT actor_id, action, actor_role
         FROM public.cms_publish_audit ORDER BY id DESC LIMIT 1;`
    );
    assert.equal(auditRow, `${a}|publish|super_admin`, "T1: audit row mismatch");
  }
  console.log("PASS T1: initial publication — 1 active snapshot, correct key, audit entry");

  // ── Test 2: Subsequent publication ───────────────────────────────────────
  // Previous becomes 'superseded'; new is 'active'; still exactly 1 active row.
  const idAfterT1 = sql("SELECT id FROM public.snapshot_versions WHERE status='active';");
  sql(publish(a, "snapshots/home-v2.json"));
  assert.equal(countActive(), "1", "T2: expected 1 active snapshot after second publish");
  assert.equal(activeKey(), "snapshots/home-v2.json", "T2: active key should be v2");
  assert.equal(statusOf(idAfterT1), "superseded", "T2: v1 should be superseded");
  console.log("PASS T2: subsequent publication — previous superseded, new active, count still 1");

  // ── Test 3: Editor can publish ────────────────────────────────────────────
  sql(publish(editor, "snapshots/home-v3.json"));
  assert.equal(countActive(), "1", "T3: expected 1 active snapshot after editor publish");
  assert.equal(activeKey(), "snapshots/home-v3.json", "T3: editor publish did not activate");
  console.log("PASS T3: editor can publish");

  // ── Test 4: Viewer cannot publish ─────────────────────────────────────────
  // P0007 — viewer role not in allowed list
  expectError(publish(viewer, "snapshots/home-v4.json"), "P0007");
  assert.equal(activeKey(), "snapshots/home-v3.json", "T4: active snapshot unchanged after viewer rejection");
  console.log("PASS T4: viewer cannot publish (P0007), active snapshot unchanged");

  // ── Test 5: Inactive admin cannot publish ─────────────────────────────────
  // P0006 — is_active = false
  expectError(publish(inactive, "snapshots/home-v4.json"), "P0006");
  console.log("PASS T5: inactive admin cannot publish (P0006)");

  // ── Test 6: NULL actor_id rejected ───────────────────────────────────────
  // P0005 — explicit NULL check before any query
  expectError(
    "SELECT cms.publish_snapshot(NULL,'snapshots/null-actor.json','h',1,1,'test',NULL);",
    "P0005"
  );
  console.log("PASS T6: NULL actor_id rejected (P0005)");

  // ── Test 7: Duplicate snapshot_key rejected ───────────────────────────────
  // The UNIQUE constraint on snapshot_key (23505) prevents inserting a row with
  // the same key even when the previous row was superseded.
  expectError(publish(a, "snapshots/home-v1.json"), "23505");
  console.log("PASS T7: duplicate snapshot_key rejected (23505 unique constraint)");

  // ── Test 8: Rollback to superseded snapshot — no UNIQUE violation ─────────
  // This is the Phase 1.3 Issue A test: rollback uses UPDATE not INSERT,
  // so the existing snapshot_key does not trigger the unique constraint.
  // After rollback: v3 → rolled_back, v2 → active (via UPDATE), count still 1.
  const idV2 = sql(
    "SELECT id FROM public.snapshot_versions WHERE snapshot_key='snapshots/home-v2.json';"
  );
  sql(rollback(a, idV2, "Rollback to v2"));
  assert.equal(countActive(), "1", "T8: expected 1 active snapshot after rollback");
  assert.equal(activeKey(), "snapshots/home-v2.json", "T8: v2 should be active after rollback");
  assert.equal(statusOf(idV2), "active", "T8: v2 row status should be active");
  {
    const prevActive = sql(
      "SELECT id FROM public.snapshot_versions WHERE snapshot_key='snapshots/home-v3.json';"
    );
    assert.equal(statusOf(prevActive), "rolled_back", "T8: v3 should become rolled_back");
  }
  console.log("PASS T8: rollback to superseded — UPDATE path, no 23505, 1 active row");

  // ── Test 9: Rollback to non-existent snapshot ─────────────────────────────
  // P0008 — target UUID not found
  const ghostId = "ffffffff-ffff-4fff-bfff-ffffffffffff";
  expectError(rollback(a, ghostId), "P0008");
  console.log("PASS T9: rollback to non-existent snapshot (P0008)");

  // ── Test 10: Rollback to already-active snapshot ──────────────────────────
  // P0009 — status is 'active', not 'superseded' or 'rolled_back'
  const currentActiveId = sql(
    "SELECT id FROM public.snapshot_versions WHERE status='active';"
  );
  expectError(rollback(a, currentActiveId), "P0009");
  console.log("PASS T10: rollback to active snapshot rejected (P0009)");

  // ── Test 11: Viewer cannot rollback ──────────────────────────────────────
  // P0007 — viewer not in allowed role list
  const rollbackTargetId = sql(
    "SELECT id FROM public.snapshot_versions WHERE status='superseded' LIMIT 1;"
  );
  if (rollbackTargetId) {
    expectError(rollback(viewer, rollbackTargetId), "P0007");
  } else {
    // Publish another and supersede it so we have a rollback target
    sql(publish(a, "snapshots/home-v5.json"));
    const v5id = sql(
      "SELECT id FROM public.snapshot_versions WHERE snapshot_key='snapshots/home-v5.json';"
    );
    // v2 is now rolled_back; find any superseded or rolled_back row
    const target = sql(
      "SELECT id FROM public.snapshot_versions WHERE status IN ('superseded','rolled_back') LIMIT 1;"
    );
    expectError(rollback(viewer, target), "P0007");
  }
  console.log("PASS T11: viewer cannot rollback (P0007)");

  // ── Test 12: Concurrency — simultaneous publish gets P0001 ──────────────
  // pg_try_advisory_xact_lock() is NON-BLOCKING: it immediately returns false
  // when another transaction in the same session or a concurrent session already
  // holds the same lock key within an active transaction.
  //
  // Strategy: use a single connection to hold an open transaction that has
  // already acquired the advisory lock via pg_try_advisory_xact_lock(42), then
  // issue a second connection that calls publish_snapshot() within its own
  // transaction. Because the first transaction still holds the lock, the second
  // call gets false from pg_try_advisory_xact_lock() immediately and raises P0001.
  //
  // We hold the lock open in the first session using pg_sleep so the second
  // session definitely runs while the lock is still held.
  {
    const first = session("cms-publish-first");
    let second;
    try {
      // Begin a transaction and acquire ONLY the advisory lock (without calling
      // the full RPC). This keeps the lock held for the duration of the sleep.
      first.child.stdin.write(
        "BEGIN;\n" +
        "SELECT pg_try_advisory_xact_lock(42);\n" +
        "SELECT 'LOCK_HELD';\n"
      );
      for (let i = 0; i < 100 && !first.output.includes("LOCK_HELD"); i++) {
        if (first.child.exitCode !== null) break;
        await wait(20);
      }
      assert.match(first.output, /LOCK_HELD/, "T12: first session did not acquire advisory lock");

      // Now try to publish from a second connection while the first holds the lock.
      // The advisory lock is per-object (key 42) across transactions within the same
      // PostgreSQL instance. Because first holds it, second's pg_try_advisory_xact_lock
      // returns false immediately, triggering P0001.
      second = session("cms-publish-second");
      second.child.stdin.end(publish(a, "snapshots/concurrent-second.json"));

      // Wait for second to finish (it should fail immediately — no blocking)
      const secondResult = await second.done;
      assert.notEqual(secondResult.code, 0, "T12: second session should fail");
      assert.ok(
        sqlError(secondResult.err, "P0001"),
        "T12: second session should fail with P0001 (got: " + secondResult.err.slice(0, 300) + ")"
      );

      // Commit first session cleanly
      first.child.stdin.end("COMMIT;\n");
      const firstResult = await first.done;
      assert.equal(firstResult.code, 0, "T12: first session should commit: " + firstResult.err);
    } finally {
      if (!first.child.stdin.writableEnded && !first.child.stdin.destroyed) {
        first.child.stdin.end("ROLLBACK;\n");
      }
      await first.done;
      if (second) await second.done;
    }
    // State is unchanged (first only held the lock, didn't publish); no cleanup needed.
  }
  console.log("PASS T12: simultaneous publish — second fails with P0001 (advisory lock non-blocking)");

  // ── Test 13: Failed mid-transaction preserves previous active snapshot ────
  // Add a NOT VALID CHECK constraint to cms_publish_audit so existing rows pass
  // but any new INSERT fails (PostgreSQL enforces NOT VALID constraints on new
  // rows; existing rows are skipped). Verify the previous active snapshot
  // survives and no partial state leaks.
  {
    const activeBefore = activeKey();
    sql("ALTER TABLE public.cms_publish_audit ADD CONSTRAINT t13_force_fail CHECK (false) NOT VALID;");
    expectError(publish(a, "snapshots/atomic-fail.json"), "23514");
    sql("ALTER TABLE public.cms_publish_audit DROP CONSTRAINT t13_force_fail;");
    assert.equal(countActive(), "1", "T13: active count must still be 1 after failed publish");
    assert.equal(activeKey(), activeBefore, "T13: active snapshot must be unchanged after failed publish");
    assert.equal(
      sql("SELECT count(*) FROM public.snapshot_versions WHERE snapshot_key='snapshots/atomic-fail.json';"),
      "0",
      "T13: failed snapshot_key must not exist"
    );
  }
  console.log("PASS T13: failed mid-transaction preserves previous active snapshot (atomicity)");

  // ── Test 14: Direct INSERT of active row blocked ──────────────────────────
  // The partial unique index ensures at most one active row. A direct INSERT
  // that would create a second active row is rejected with 23P01 (exclusion
  // violation) or more precisely 23505 (unique index violation).
  // Also verify authenticated role cannot INSERT at all (no INSERT privilege).
  {
    // Verify table privilege: authenticated has only SELECT on snapshot_versions
    assert.equal(
      sql("SELECT has_table_privilege('authenticated','public.snapshot_versions','INSERT');"),
      "f",
      "T14: authenticated must not have INSERT on snapshot_versions"
    );
    // Verify anon also has no INSERT
    assert.equal(
      sql("SELECT has_table_privilege('anon','public.snapshot_versions','INSERT');"),
      "f",
      "T14: anon must not have INSERT on snapshot_versions"
    );
    // Direct INSERT as postgres (bypasses RLS) would hit unique index on second active row
    expectError(
      "INSERT INTO public.snapshot_versions (snapshot_key, snapshot_hash, schema_version, status) " +
      "VALUES ('snapshots/direct-insert.json', 'h', 1, 'active');",
      "23505"
    );
  }
  console.log("PASS T14: direct INSERT of second active row blocked (23505 unique index)");

  // ── Test 15: snapshot_key immutability ───────────────────────────────────
  // snapshot_key has a UNIQUE constraint. After insertion, any UPDATE that tries
  // to change the key to one that already exists will fail with 23505.
  // We verify authenticated has no UPDATE privilege (immutability via ACL),
  // and that a key-change to an existing key fails.
  {
    assert.equal(
      sql("SELECT has_table_privilege('authenticated','public.snapshot_versions','UPDATE');"),
      "f",
      "T15: authenticated must not have UPDATE on snapshot_versions"
    );
    // Attempt to update snapshot_key to a duplicate (as postgres, would hit UNIQUE)
    const existingKey = "snapshots/home-v1.json";
    const secondId = sql(
      "SELECT id FROM public.snapshot_versions WHERE snapshot_key='snapshots/home-v2.json';"
    );
    expectError(
      `UPDATE public.snapshot_versions SET snapshot_key='${existingKey}' WHERE id='${secondId}';`,
      "23505"
    );
  }
  console.log("PASS T15: snapshot_key immutability — authenticated has no UPDATE, duplicate key rejected");

  // ── Test 16: FOR SHARE on actor profile ──────────────────────────────────
  // Open a transaction that holds a share lock on the super_admin profile row
  // (simulating what publish_snapshot does). Then attempt to deactivate that
  // profile from a second session. The UPDATE (which needs an exclusive lock)
  // must block until the first session commits.
  //
  // We can't call publish_snapshot directly in a long open transaction from
  // the Node side easily, so we simulate the FOR SHARE directly:
  //   Session 1: BEGIN; SELECT ... FROM admin_profiles FOR SHARE; [hold open]
  //   Session 2: UPDATE admin_profiles SET is_active=false WHERE id=a [should block]
  {
    const first = session("cms-forshare-first");
    let second;
    try {
      first.child.stdin.write(
        `BEGIN; SELECT role FROM public.admin_profiles WHERE id='${a}' FOR SHARE; SELECT 'SHARE_HELD';\n`
      );
      for (let i = 0; i < 100 && !first.output.includes("SHARE_HELD"); i++) {
        if (first.child.exitCode !== null) break;
        await wait(20);
      }
      assert.match(first.output, /SHARE_HELD/, "T16: first session did not acquire share lock");

      second = session("cms-forshare-second");
      second.child.stdin.end(
        `UPDATE public.admin_profiles SET is_active=false WHERE id='${a}';`
      );
      let blocked = false;
      for (let i = 0; i < 50 && !blocked; i++) {
        blocked = sql(
          "SELECT count(*) FROM pg_stat_activity " +
          "WHERE application_name = 'cms-forshare-second' AND wait_event_type = 'Lock';"
        ) === "1";
        if (!blocked) await wait(20);
      }
      assert.ok(blocked, "T16: deactivation UPDATE should block while publish holds FOR SHARE");
      first.child.stdin.end("COMMIT;\n");
      const [committed, secondResult] = await Promise.all([first.done, second.done]);
      assert.equal(committed.code, 0, "T16: first (share lock) session should commit cleanly");
      // Second either succeeded or failed; what matters is it was blocked.
    } finally {
      if (!first.child.stdin.writableEnded && !first.child.stdin.destroyed) {
        first.child.stdin.end("ROLLBACK;\n");
      }
      await first.done;
      if (second) await second.done;
      // Restore is_active on user a in case the deactivation went through
      sql(`UPDATE public.admin_profiles SET is_active=true WHERE id='${a}';`);
    }
  }
  console.log("PASS T16: FOR SHARE on actor profile blocks concurrent deactivation");

  // ── Test 17: Rollback correctly records actor audit trail ─────────────────
  // After a rollback, the audit log entry must record the actual actor_id and
  // actor_role, not a fabricated value.
  {
    // Ensure we have a superseded or rolled_back snapshot to roll back to
    const rollbackTarget = sql(
      "SELECT id FROM public.snapshot_versions " +
      "WHERE status IN ('superseded','rolled_back') ORDER BY created_at LIMIT 1;"
    );
    assert.ok(rollbackTarget, "T17: need a superseded/rolled_back snapshot for the test");
    sql(rollback(b, rollbackTarget, "T17 rollback audit test"));
    const auditRow = sql(
      "SELECT actor_id, action, actor_role FROM public.cms_publish_audit ORDER BY id DESC LIMIT 1;"
    );
    assert.equal(auditRow, `${b}|rollback|super_admin`, "T17: rollback audit must record actual actor and role");
  }
  console.log("PASS T17: rollback audit trail records correct actor_id and actor_role");

} finally {
  if (started) {
    run("pg_ctl", ["-D", data, "-w", "-m", "fast", "stop"], { stdio: "ignore", timeout: 70000 });
  }
  assert.equal(resolve(directory, ".."), root);
  rmSync(directory, { recursive: true, force: true });
}

console.log("All publish-postgres tests passed.");
