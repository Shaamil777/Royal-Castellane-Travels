import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const bin = process.env.CMS_TEST_PG_BIN;
assert.ok(bin, "Set CMS_TEST_PG_BIN to a PostgreSQL 17 bin directory");
const exe = (name) => join(bin, process.platform === "win32" ? name + ".exe" : name);
const root = realpathSync(tmpdir());
const directory = mkdtempSync(join(root, "rc-s4-pg-"));
const data = join(directory, "data");
const passwordFile = join(directory, "password");
const password = randomBytes(24).toString("hex");
const env = {
  ...process.env,
  PGHOST: "127.0.0.1",
  PGDATABASE: "postgres",
  PGUSER: "postgres",
  PGPASSWORD: password,
  PGOPTIONS: "",
};
delete env.PGSERVICE;

const server = createServer();
await new Promise((ok, reject) => server.once("error", reject).listen(0, "127.0.0.1", ok));
env.PGPORT = String(server.address().port);
await new Promise((ok) => server.close(ok));

const run = (file, args, options = {}) =>
  execFileSync(exe(file), args, { env, encoding: "utf8", windowsHide: true, ...options });
const psqlArgs = ["-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose"];
const sql = (input) => run("psql", psqlArgs, { input }).trim();
const sqlAsync = async (input) => {
  const proc = execFileAsync(exe("psql"), psqlArgs, { env, encoding: "utf8", windowsHide: true });
  proc.child.stdin.end(input);
  const { stdout } = await proc;
  return stdout.trim();
};
const literal = (value) => "'" + String(value).replace(/'/g, "''") + "'";
const expectError = (input, code) =>
  assert.throws(() => sql(input), (error) => new RegExp("ERROR:\\s+" + code).test(error.stderr));

const ids = {
  superAdmin: "10000000-0000-4000-8000-000000000001",
  editor: "10000000-0000-4000-8000-000000000002",
  viewer: "10000000-0000-4000-8000-000000000003",
};
const asService = "SET ROLE service_role;";
const asAuthenticated = (actor) =>
  "SET ROLE authenticated; SET request.jwt.claims = " +
  literal(JSON.stringify({ sub: ids[actor], role: "authenticated", aal: "aal2", amr: [{ method: "totp" }] })) +
  ";";

let started = false;
try {
  writeFileSync(passwordFile, password, { mode: 0o600 });
  run("initdb", ["-D", data, "--username=postgres", "--auth=scram-sha-256", "--pwfile", passwordFile, "--no-locale"]);
  run(
    "pg_ctl",
    ["-D", data, "-l", join(directory, "server.log"), "-o", "-h 127.0.0.1 -p " + env.PGPORT, "-w", "start"],
    { stdio: "ignore", timeout: 70000 },
  );
  started = true;

  sql(`
    CREATE ROLE anon NOLOGIN;
    CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE service_role NOLOGIN BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, email text NOT NULL);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE SQL STABLE
      AS $$ SELECT nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'sub', '')::uuid $$;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE SQL STABLE
      AS $$ SELECT nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
    INSERT INTO auth.users VALUES
      (${literal(ids.superAdmin)}, 'super@example.test'),
      (${literal(ids.editor)}, 'editor@example.test'),
      (${literal(ids.viewer)}, 'viewer@example.test');
  `);

  for (const file of [
    "20261204000000_cms_admin_profiles.sql",
    "20261204010000_cms_admin_security_hardening.sql",
    "20261205000000_cms_content_foundation.sql",
    "20261205010000_cms_blog_baseline.sql",
    "20261205020000_cms_enquiries.sql",
    "20261205030000_cms_catalogue_fields.sql",
    "20261205040000_cms_blog_drafts.sql",
    "20261205050000_cms_media_library.sql",
    "20261205060000_cms_media_rpc_hardening.sql",
    "20261205070000_cms_enquiry_replay_protection.sql",
    "20261208000000_cms_mfa_security.sql",
    "20261208010000_cms_mfa_recovery_operations.sql",
    "20261208020000_cms_enquiry_encryption.sql",
    "20261208030000_cms_durable_security.sql",
    "20261208040000_cms_r1_security_remediation.sql",
    "20261208045000_cms_publish_snapshots.sql",
  ]) {
    sql(readFileSync(resolve("supabase/migrations", file), "utf8"));
  }

  // 1. Concurrent atomic rate limiting: 20 parallel calls, max_hits = 5 -> exactly 5 allowed
  const keyHash = createHash("sha256").update("concurrent-key").digest("hex");
  const concurrentResults = await Promise.all(
    Array.from({ length: 20 }, () =>
      sqlAsync(`${asService} SELECT public.cms_rate_limit_check('login_account', ${literal(keyHash)}, 300, 5)::text;`).then(
        (out) => JSON.parse(out),
      ),
    ),
  );
  const allowedCount = concurrentResults.filter((r) => r.allowed === true).length;
  const deniedCount = concurrentResults.filter((r) => r.allowed === false).length;
  assert.equal(allowedCount, 5, "Exactly 5 concurrent requests should be allowed");
  assert.equal(deniedCount, 15, "Remaining 15 concurrent requests should be denied");

  // 2. Window expiration & bounded cleanup
  const staleHash = createHash("sha256").update("stale-key").digest("hex");
  sql(`
    INSERT INTO cms_private.rate_limits (scope, key_hash, hits, window_started_at, expires_at)
    VALUES ('enquiry_ip', ${literal(staleHash)}, 12, now() - interval '10 minutes', now() - interval '5 minutes');
  `);
  const freshAfterExpiry = JSON.parse(
    sql(`${asService} SELECT public.cms_rate_limit_check('enquiry_ip', ${literal(staleHash)}, 60, 12)::text;`),
  );
  assert.equal(freshAfterExpiry.allowed, true);
  assert.equal(freshAfterExpiry.hits, 1);

  // 3. PKCE durable recovery lifecycle + replay/concurrency/expiry/cancel
  const flowId = randomUUID();
  const verifierDigest = createHash("sha256").update("verifier-secret").digest("hex");
  const emailHmac = createHash("sha256").update("email-hmac").digest("hex");
  const grantHash = createHash("sha256").update("grant-handle").digest("hex");
  const wrongDigest = createHash("sha256").update("wrong").digest("hex");

  const created = JSON.parse(
    sql(
      `${asService} SELECT public.cms_pkce_create_flow(${literal(flowId)}::uuid, ${literal(verifierDigest)}, ${literal(emailHmac)}, 900)::text;`,
    ),
  );
  assert.equal(created.ok, true);

  // Wrong verifier rejected
  const wrongClaim = JSON.parse(
    sql(`${asService} SELECT public.cms_pkce_claim_callback(${literal(flowId)}::uuid, ${literal(wrongDigest)})::text;`),
  );
  assert.equal(wrongClaim.ok, false);

  // Valid verifier claimed once; second concurrent claim rejected as busy
  const validClaim = JSON.parse(
    sql(`${asService} SELECT public.cms_pkce_claim_callback(${literal(flowId)}::uuid, ${literal(verifierDigest)})::text;`),
  );
  assert.equal(validClaim.ok, true);
  const busyClaim = JSON.parse(
    sql(`${asService} SELECT public.cms_pkce_claim_callback(${literal(flowId)}::uuid, ${literal(verifierDigest)})::text;`),
  );
  assert.equal(busyClaim.ok, false);
  assert.equal(busyClaim.reason, "busy");

  // Issue grant and verify check + claim + release + consume
  const sealed = { v: 1, iv: "a", tag: "b", ct: "c" };
  const issued = JSON.parse(
    sql(
      `${asService} SELECT public.cms_pkce_issue_grant(${literal(flowId)}::uuid, ${literal(grantHash)}, ${literal(JSON.stringify(sealed))}::jsonb, 600)::text;`,
    ),
  );
  assert.equal(issued.ok, true);
  assert.equal(
    sql(`${asService} SELECT public.cms_pkce_check_grant(${literal(flowId)}::uuid, ${literal(grantHash)})::text;`),
    "true",
  );
  assert.equal(
    sql(`${asService} SELECT public.cms_pkce_check_grant(${literal(flowId)}::uuid, ${literal(wrongDigest)})::text;`),
    "false",
  );

  const claimedGrant = JSON.parse(
    sql(`${asService} SELECT public.cms_pkce_claim_grant(${literal(flowId)}::uuid, ${literal(grantHash)})::text;`),
  );
  assert.equal(claimedGrant.ok, true);
  assert.deepEqual(claimedGrant.session_ciphertext, sealed);

  const concurrentGrant = JSON.parse(
    sql(`${asService} SELECT public.cms_pkce_claim_grant(${literal(flowId)}::uuid, ${literal(grantHash)})::text;`),
  );
  assert.equal(concurrentGrant.ok, false);
  assert.equal(concurrentGrant.reason, "busy");

  // Release without consuming, then re-claim and consume
  sql(`${asService} SELECT public.cms_pkce_finish_grant(${literal(flowId)}::uuid, false);`);
  const reclaimedGrant = JSON.parse(
    sql(`${asService} SELECT public.cms_pkce_claim_grant(${literal(flowId)}::uuid, ${literal(grantHash)})::text;`),
  );
  assert.equal(reclaimedGrant.ok, true);
  sql(`${asService} SELECT public.cms_pkce_finish_grant(${literal(flowId)}::uuid, true);`);
  assert.equal(
    sql(`${asService} SELECT public.cms_pkce_check_grant(${literal(flowId)}::uuid, ${literal(grantHash)})::text;`),
    "false",
  );

  // Cancel flow requires matching verifier_digest; wrong digest cannot cancel, matching digest blocks claims
  const cancelFlowId = randomUUID();
  sql(
    `${asService} SELECT public.cms_pkce_create_flow(${literal(cancelFlowId)}::uuid, ${literal(verifierDigest)}, ${literal(emailHmac)}, 900);`,
  );
  sql(`${asService} SELECT public.cms_pkce_cancel_flow(${literal(cancelFlowId)}::uuid, ${literal(wrongDigest)});`);
  sql(`${asService} SELECT public.cms_pkce_cancel_flow(${literal(cancelFlowId)}::uuid, ${literal(verifierDigest)});`);
  const afterCancel = JSON.parse(
    sql(`${asService} SELECT public.cms_pkce_claim_callback(${literal(cancelFlowId)}::uuid, ${literal(verifierDigest)})::text;`),
  );
  assert.equal(afterCancel.ok, false);

  // 4. Structured audit log & append-only tamper prevention
  sql(`
    ${asService}
    SELECT public.cms_security_audit_event(
      ${literal(ids.superAdmin)}::uuid,
      NULL::uuid,
      'snapshot_published',
      'success',
      'cms_snapshots:v1',
      NULL,
      ${literal(flowId)},
      'admin_publish'
    );
  `);
  const auditRow = sql(`
    SELECT event_type || '|' || outcome || '|' || coalesce(target_resource, '') || '|' || coalesce(source_context, '')
    FROM cms_private.security_audit_log
    ORDER BY id DESC LIMIT 1;
  `);
  assert.equal(auditRow, "snapshot_published|success|cms_snapshots:v1|admin_publish");

  expectError(`UPDATE cms_private.security_audit_log SET outcome = 'denied';`, "42501");
  expectError(`DELETE FROM cms_private.security_audit_log;`, "42501");

  // 5. authenticated role is denied on all S4 RPCs (42501)
  for (const call of [
    `SELECT public.cms_rate_limit_check('login_account', ${literal(keyHash)}, 300, 5);`,
    `SELECT public.cms_pkce_create_flow(${literal(randomUUID())}::uuid, ${literal(verifierDigest)}, ${literal(emailHmac)}, 900);`,
    `SELECT public.cms_pkce_claim_callback(${literal(flowId)}::uuid, ${literal(verifierDigest)});`,
    `SELECT public.cms_pkce_issue_grant(${literal(flowId)}::uuid, ${literal(grantHash)}, '{}'::jsonb, 600);`,
    `SELECT public.cms_pkce_check_grant(${literal(flowId)}::uuid, ${literal(grantHash)});`,
    `SELECT public.cms_pkce_claim_grant(${literal(flowId)}::uuid, ${literal(grantHash)});`,
    `SELECT public.cms_pkce_finish_grant(${literal(flowId)}::uuid, true);`,
    `SELECT public.cms_pkce_cancel_flow(${literal(flowId)}::uuid, NULL::text);`,
    `SELECT public.cms_security_audit_event(NULL, NULL, 'test', 'success');`,
  ]) {
    expectError(`${asAuthenticated("superAdmin")} ${call}`, "42501");
  }

  console.log("PostgreSQL S4 durable security verification passed.");
} finally {
  if (started) run("pg_ctl", ["-D", data, "-m", "immediate", "-w", "stop"], { stdio: "ignore" });
  rmSync(directory, { recursive: true, force: true });
}
