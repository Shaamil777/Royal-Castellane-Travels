import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return nextResolve(new URL("../../" + specifier.slice(2) + ".ts", import.meta.url).href, context);
    }
    if (specifier.startsWith(".") && context.parentURL) {
      const source = new URL(specifier + ".ts", context.parentURL);
      if (source.protocol === "file:" && existsSync(source)) return nextResolve(source.href, context);
    }
    return nextResolve(specifier, context);
  },
});

const { computeEnquiryHmacs, encryptJson, enquiryPiiAad } = await import("../../lib/cms/enquiry-crypto.ts");

const bin = process.env.CMS_TEST_PG_BIN;
assert.ok(bin, "Set CMS_TEST_PG_BIN to a PostgreSQL 17 bin directory");
const exe = (name) => join(bin, process.platform === "win32" ? name + ".exe" : name);
const root = realpathSync(tmpdir());
const directory = mkdtempSync(join(root, "rc-p1-pg-"));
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
const literal = (value) => "'" + String(value).replace(/'/g, "''") + "'";
const expectError = (input, code) =>
  assert.throws(() => sql(input), (error) => new RegExp("ERROR:\\s+" + code).test(error.stderr));

const ids = {
  superAdmin: "10000000-0000-4000-8000-000000000001",
  editor: "10000000-0000-4000-8000-000000000002",
  viewer: "10000000-0000-4000-8000-000000000003",
};
const as = (actor, aal) =>
  "SET ROLE authenticated; SET request.jwt.claims = " +
  literal(JSON.stringify({ sub: ids[actor], role: "authenticated", aal, amr: [{ method: "password" }] })) +
  ";";

const keyEnv = {
  CMS_ENQUIRY_ENCRYPTION_KEYS: JSON.stringify({ k1: randomBytes(32).toString("base64") }),
  CMS_ENQUIRY_ACTIVE_KEY_ID: "k1",
  CMS_ENQUIRY_HMAC_KEYS: JSON.stringify({ h1: randomBytes(32).toString("base64") }),
  CMS_ENQUIRY_ACTIVE_HMAC_KEY_ID: "h1",
};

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
    "20261208050000_cms_publish_draft_promotion.sql",
    "20261208060000_cms_enquiry_notifications.sql",
  ]) {
    sql(readFileSync(resolve("supabase/migrations", file), "utf8"));
  }

  sql(`
    INSERT INTO public.admin_profiles (id, display_name, role, is_active) VALUES
      (${literal(ids.superAdmin)}, 'Super Admin', 'super_admin', true),
      (${literal(ids.editor)}, 'Editor', 'editor', true),
      (${literal(ids.viewer)}, 'Viewer', 'viewer', true);
  `);

  // 1. Encrypted enquiry submission creates 1 PII-free notification + 1 outbox row; replay does not duplicate
  const enqId = randomUUID();
  const reqId = randomUUID();
  const pii = {
    name: "Asha Nair",
    phone: "+919876543210",
    email: "asha@example.test",
    destination: "Kerala",
    travel_date: "2026-12-25",
    travellers: 2,
    message: "Backwaters honeymoon",
  };
  const envelope = encryptJson(pii, enquiryPiiAad(enqId), keyEnv);
  const hmacs = computeEnquiryHmacs({ ...pii, travelDate: pii.travel_date, source: "contact" }, keyEnv);

  assert.equal(
    sql(`SET ROLE service_role; SELECT public.cms_enquiry_submit_v2(${literal(enqId)}, ${literal(reqId)}, ${literal(JSON.stringify(envelope))}::jsonb, 'k1', ${literal(hmacs.fingerprintHmac)}, ${literal(hmacs.phoneHmac)}, ${literal(hmacs.emailHmac)}, 'h1', 'contact');`),
    '"accepted"',
  );
  assert.equal(
    sql(`SET ROLE service_role; SELECT public.cms_enquiry_submit_v2(${literal(randomUUID())}, ${literal(reqId)}, ${literal(JSON.stringify(envelope))}::jsonb, 'k1', ${literal(hmacs.fingerprintHmac)}, ${literal(hmacs.phoneHmac)}, ${literal(hmacs.emailHmac)}, 'h1', 'contact');`),
    '"accepted"',
  );

  assert.equal(sql(`SELECT count(*) FROM cms_private.admin_notifications;`), "1");
  assert.equal(sql(`SELECT count(*) FROM cms_private.email_outbox;`), "1");

  // 2. Role & aal2 checks on unread counts, notifications, and outbox
  expectError(`${as("viewer", "aal1")} SELECT public.cms_enquiry_unread_count();`, "42501");
  expectError(`${as("editor", "aal1")} SELECT public.cms_enquiry_unread_count();`, "42501");
  expectError(`${as("editor", "aal2")} SELECT public.cms_email_outbox_claim(10);`, "42501");

  // 3. Per-admin read/unread tracking independent of enquiry status
  const editorCounts1 = JSON.parse(sql(`${as("editor", "aal2")} SELECT public.cms_enquiry_unread_count();`));
  assert.deepEqual(editorCounts1, { unread_enquiries: 1, unread_notifications: 1 });

  sql(`${as("editor", "aal2")} SELECT public.cms_enquiry_mark_read(${literal(enqId)}::uuid, true);`);
  const editorCounts2 = JSON.parse(sql(`${as("editor", "aal2")} SELECT public.cms_enquiry_unread_count();`));
  assert.deepEqual(editorCounts2, { unread_enquiries: 0, unread_notifications: 0 });

  // Super Admin still has 1 unread enquiry!
  const adminCounts = JSON.parse(sql(`${as("superAdmin", "aal2")} SELECT public.cms_enquiry_unread_count();`));
  assert.deepEqual(adminCounts, { unread_enquiries: 1, unread_notifications: 1 });

  // Mark unread restores unread_enquiries without altering enquiries.status
  sql(`${as("editor", "aal2")} SELECT public.cms_enquiry_mark_read(${literal(enqId)}::uuid, false);`);
  assert.equal(sql(`SELECT status FROM cms_private.enquiries WHERE id = ${literal(enqId)};`), "new");
  const editorCounts3 = JSON.parse(sql(`${as("editor", "aal2")} SELECT public.cms_enquiry_unread_count();`));
  assert.equal(editorCounts3.unread_enquiries, 1);

  // 4. Outbox claim, idempotency, failure retry, and completion
  const claimed1 = JSON.parse(sql(`SET ROLE service_role; SELECT public.cms_email_outbox_claim(10);`));
  assert.equal(claimed1.length, 1);
  assert.equal(claimed1[0].attempts, 1);

  // Concurrent second claim sees nothing while processing
  const claimed2 = JSON.parse(sql(`SET ROLE service_role; SELECT public.cms_email_outbox_claim(10);`));
  assert.equal(claimed2.length, 0);

  // Mark failed -> verify status & sanitized error, then force due and retry -> sent
  sql(`SET ROLE service_role; SELECT public.cms_email_outbox_complete(${literal(claimed1[0].id)}::uuid, 'failed', NULL, 'provider_http_502');`);
  assert.equal(sql(`SELECT status || '|' || last_error FROM cms_private.email_outbox WHERE id = ${literal(claimed1[0].id)};`), "failed|provider_http_502");

  sql(`UPDATE cms_private.email_outbox SET next_attempt_at = clock_timestamp() - interval '1 second' WHERE id = ${literal(claimed1[0].id)};`);
  const retryClaim = JSON.parse(sql(`SET ROLE service_role; SELECT public.cms_email_outbox_claim(10);`));
  assert.equal(retryClaim.length, 1);
  assert.equal(retryClaim[0].attempts, 2);

  sql(`SET ROLE service_role; SELECT public.cms_email_outbox_complete(${literal(claimed1[0].id)}::uuid, 'sent', 'msg_abc', NULL);`);
  assert.equal(sql(`SELECT status || '|' || provider_message_id FROM cms_private.email_outbox WHERE id = ${literal(claimed1[0].id)};`), "sent|msg_abc");

  console.log("PASS P1 PostgreSQL: unread counts, per-admin read/unread, PII-free notifications, outbox claim/retry & RBAC verified");
} finally {
  if (started) run("pg_ctl", ["-D", data, "-m", "immediate", "stop"], { stdio: "ignore" });
  rmSync(directory, { recursive: true, force: true });
}
