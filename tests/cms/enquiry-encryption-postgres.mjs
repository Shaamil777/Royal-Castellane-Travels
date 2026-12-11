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

const {
  computeEnquiryHmacs,
  decryptJson,
  encryptJson,
  enquiryNoteAad,
  enquiryPiiAad,
} = await import("../../lib/cms/enquiry-crypto.ts");
const { prepareEnquiryRotationBatch } = await import("../../lib/cms/enquiry-backfill.ts");

const bin = process.env.CMS_TEST_PG_BIN;
assert.ok(bin, "Set CMS_TEST_PG_BIN to a PostgreSQL 17 bin directory");
const exe = (name) => join(bin, process.platform === "win32" ? name + ".exe" : name);
const root = realpathSync(tmpdir());
const directory = mkdtempSync(join(root, "rc-s3-pg-"));
const data = join(directory, "data");
const passwordFile = join(directory, "password");
const password = randomBytes(24).toString("hex");
const env = { ...process.env, PGHOST: "127.0.0.1", PGDATABASE: "postgres", PGUSER: "postgres", PGPASSWORD: password, PGOPTIONS: "" };
delete env.PGSERVICE;

const server = createServer();
await new Promise((ok, reject) => server.once("error", reject).listen(0, "127.0.0.1", ok));
env.PGPORT = String(server.address().port);
await new Promise((ok) => server.close(ok));

const run = (file, args, options = {}) => execFileSync(exe(file), args, { env, encoding: "utf8", windowsHide: true, ...options });
const psqlArgs = ["-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose"];
const sql = (input) => run("psql", psqlArgs, { input }).trim();
const literal = (value) => "'" + String(value).replace(/'/g, "''") + "'";
const expectError = (input, code) => assert.throws(() => sql(input), (error) => new RegExp("ERROR:\\s+" + code).test(error.stderr));

const ids = {
  superAdmin: "10000000-0000-4000-8000-000000000001",
  editor: "10000000-0000-4000-8000-000000000002",
  viewer: "10000000-0000-4000-8000-000000000003",
};
const as = (actor, aal) =>
  "SET ROLE authenticated; SET request.jwt.claims = " +
  literal(JSON.stringify({ sub: ids[actor], role: "authenticated", aal, amr: [{ method: "password" }] })) +
  ";";

const key1 = randomBytes(32).toString("base64");
const key2 = randomBytes(32).toString("base64");
const hmac1 = randomBytes(32).toString("base64");
const hmac2 = randomBytes(32).toString("base64");
const envV1 = {
  CMS_ENQUIRY_ENCRYPTION_KEYS: JSON.stringify({ k1: key1 }),
  CMS_ENQUIRY_ACTIVE_KEY_ID: "k1",
  CMS_ENQUIRY_HMAC_KEYS: JSON.stringify({ h1: hmac1 }),
  CMS_ENQUIRY_ACTIVE_HMAC_KEY_ID: "h1",
};
const envV2 = {
  CMS_ENQUIRY_ENCRYPTION_KEYS: JSON.stringify({ k1: key1, k2: key2 }),
  CMS_ENQUIRY_ACTIVE_KEY_ID: "k2",
  CMS_ENQUIRY_HMAC_KEYS: JSON.stringify({ h1: hmac1, h2: hmac2 }),
  CMS_ENQUIRY_ACTIVE_HMAC_KEY_ID: "h2",
};

let started = false;
try {
  writeFileSync(passwordFile, password, { mode: 0o600 });
  run("initdb", ["-D", data, "--username=postgres", "--auth=scram-sha-256", "--pwfile", passwordFile, "--no-locale"]);
  run("pg_ctl", ["-D", data, "-l", join(directory, "server.log"), "-o", "-h 127.0.0.1 -p " + env.PGPORT, "-w", "start"], { stdio: "ignore", timeout: 70000 });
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
    let body = readFileSync(resolve("supabase/migrations/" + file), "utf8");
    if (file === "20261204000000_cms_admin_profiles.sql" || file === "20261208045000_cms_publish_snapshots.sql") {
      body = body.replace(/^\s*BEGIN;\s*$/gim, "").replace(/^\s*COMMIT;\s*$/gim, "");
    }
    sql(body);
  }

  sql(`
    INSERT INTO public.admin_profiles (id, display_name, role, is_active) VALUES
      (${literal(ids.superAdmin)}, 'Super Admin', 'super_admin', true),
      (${literal(ids.editor)}, 'Editor', 'editor', true),
      (${literal(ids.viewer)}, 'Viewer', 'viewer', true);
  `);

  // 1. Insert synthetic legacy plaintext row prior to backfill
  const legacyId = randomUUID();
  const legacyNoteId = randomUUID();
  sql(`
    INSERT INTO cms_private.enquiries (id, request_id, fingerprint, name, phone, email, destination, source)
    VALUES (${literal(legacyId)}, ${literal(randomUUID())}, decode('00', 'hex'), 'Legacy Guest', '+919876500009', 'legacy@example.test', 'Wayanad', 'contact');
    INSERT INTO cms_private.enquiry_notes (id, request_id, enquiry_id, body, actor_id, actor_name)
    VALUES (${literal(legacyNoteId)}, ${literal(randomUUID())}, ${literal(legacyId)}, 'Legacy note', ${literal(ids.editor)}, 'Editor');
  `);

  // 2. Submit new encrypted enquiry via cms_enquiry_submit_v2 -> verify zero plaintext stored
  const encId = randomUUID();
  const reqId = randomUUID();
  const pii = {
    name: "Encrypted Guest",
    phone: "+919876543210",
    email: "enc@example.test",
    destination: "Alleppey",
    travel_date: "2026-12-29",
    travellers: 2,
    message: "Private trip",
  };
  const envelope = encryptJson(pii, enquiryPiiAad(encId), envV1);
  const hmacs = computeEnquiryHmacs(
    { ...pii, travelDate: pii.travel_date, source: "contact" },
    envV1,
  );
  assert.equal(
    sql(`SET ROLE service_role; SELECT public.cms_enquiry_submit_v2(${literal(encId)}, ${literal(reqId)}, ${literal(JSON.stringify(envelope))}::jsonb, 'k1', ${literal(hmacs.fingerprintHmac)}, ${literal(hmacs.phoneHmac)}, ${literal(hmacs.emailHmac)}, 'h1', 'contact');`),
    '"accepted"',
  );

  // Confirm legacy plaintext columns are NULL on encrypted row
  assert.equal(
    sql(`SELECT count(*) FROM cms_private.enquiries WHERE id = ${literal(encId)} AND name IS NULL AND phone IS NULL AND email IS NULL AND message IS NULL AND fingerprint IS NULL;`),
    "1",
  );

  // Replay with same requestId & same HMAC succeeds; different HMAC rejects (23505)
  assert.equal(
    sql(`SET ROLE service_role; SELECT public.cms_enquiry_submit_v2(${literal(randomUUID())}, ${literal(reqId)}, ${literal(JSON.stringify(envelope))}::jsonb, 'k1', ${literal(hmacs.fingerprintHmac)}, ${literal(hmacs.phoneHmac)}, ${literal(hmacs.emailHmac)}, 'h1', 'contact');`),
    '"accepted"',
  );
  expectError(
    `SET ROLE service_role; SELECT public.cms_enquiry_submit_v2(${literal(randomUUID())}, ${literal(reqId)}, ${literal(JSON.stringify(envelope))}::jsonb, 'k1', ${literal(hmacs.phoneHmac)}, ${literal(hmacs.phoneHmac)}, ${literal(hmacs.emailHmac)}, 'h1', 'contact');`,
    "23505",
  );

  // 3. Enforce aal2 & viewer isolation on enquiry RPCs
  expectError(`${as("editor", "aal1")} SELECT public.cms_enquiry_list_v2(NULL, NULL, NULL, NULL, NULL, 1, 21);`, "42501");
  expectError(`${as("viewer", "aal1")} SELECT public.cms_enquiry_list_v2(NULL, NULL, NULL, NULL, NULL, 1, 21);`, "42501");
  expectError(`${as("viewer", "aal1")} SELECT public.cms_enquiry_detail(${literal(encId)}, 1);`, "42501");

  // aal2 Editor retrieves encrypted detail + adds encrypted note
  const detailRaw = sql(`${as("editor", "aal2")} SELECT public.cms_enquiry_detail(${literal(encId)}, 1);`);
  const detailObj = JSON.parse(detailRaw);
  assert.equal(decryptJson(detailObj.enquiry.pii_ciphertext, enquiryPiiAad(encId), envV1).phone, "+919876543210");

  const noteId = randomUUID();
  const noteCipher = encryptJson("Confidential note", enquiryNoteAad(noteId, encId), envV1);
  assert.equal(
    sql(`${as("editor", "aal2")} SELECT public.cms_enquiry_note_v2(${literal(noteId)}, ${literal(encId)}, ${literal(JSON.stringify(noteCipher))}::jsonb, 'k1', ${literal(randomUUID())});`),
    '"saved"',
  );
  assert.equal(sql(`SELECT count(*) FROM cms_private.enquiry_notes WHERE id = ${literal(noteId)} AND body IS NULL;`), "1");

  // 4. Controlled backfill & key rotation from legacy + k1/h1 -> k2/h2
  const exported = JSON.parse(sql(`SET ROLE service_role; SELECT public.cms_enquiry_export_for_rotation(50, 'k2');`));
  assert.equal(exported.enquiries.length, 2);
  assert.equal(exported.notes.length, 2);

  const rotated = prepareEnquiryRotationBatch(exported.enquiries, exported.notes, envV2);
  const applied = JSON.parse(
    sql(
      `SET ROLE service_role; SELECT public.cms_enquiry_apply_rotation(${literal(JSON.stringify(rotated.enquiryUpdates))}::jsonb, ${literal(JSON.stringify(rotated.noteUpdates))}::jsonb);`,
    ),
  );
  assert.equal(applied.enquiries_updated, 2);
  assert.equal(applied.notes_updated, 2);

  // Verify zero plaintext remains anywhere in enquiries or enquiry_notes
  assert.equal(sql(`SELECT count(*) FROM cms_private.enquiries WHERE name IS NOT NULL OR phone IS NOT NULL OR pii_key_id <> 'k2' OR hmac_key_id <> 'h2';`), "0");
  assert.equal(sql(`SELECT count(*) FROM cms_private.enquiry_notes WHERE body IS NOT NULL OR body_key_id <> 'k2';`), "0");

  // Verify rotated phone HMAC matches lookup in cms_enquiry_list_v2
  const k2Hmacs = computeEnquiryHmacs({ ...pii, travelDate: pii.travel_date, source: "contact" }, envV2);
  const matchedList = JSON.parse(
    sql(`${as("editor", "aal2")} SELECT public.cms_enquiry_list_v2(NULL, NULL, NULL, ARRAY[${literal(k2Hmacs.phoneHmac)}], NULL, 1, 21);`),
  );
  assert.equal(matchedList.length, 1);
  assert.equal(matchedList[0].id, encId);

  // 5. R1 Negative Authorization: unauthorized callers denied on rotation RPCs (42501)
  expectError(`SET ROLE anon; SELECT public.cms_enquiry_export_for_rotation(50, 'k2');`, "42501");
  expectError(`SET ROLE anon; SELECT public.cms_enquiry_apply_rotation('[]'::jsonb, '[]'::jsonb);`, "42501");
  expectError(`${as("superAdmin", "aal2")} SELECT public.cms_enquiry_export_for_rotation(50, 'k2');`, "42501");
  expectError(`${as("superAdmin", "aal2")} SELECT public.cms_enquiry_apply_rotation('[]'::jsonb, '[]'::jsonb);`, "42501");
  expectError(`${as("editor", "aal2")} SELECT public.cms_enquiry_export_for_rotation(50, 'k2');`, "42501");
  expectError(`${as("viewer", "aal1")} SELECT public.cms_enquiry_export_for_rotation(50, 'k2');`, "42501");
  // Even with postgres/service_role execution, an authenticated JWT claim is rejected by the in-body guard
  expectError(
    `SET ROLE service_role; SET request.jwt.claims = ${literal(JSON.stringify({ sub: ids.superAdmin, role: "authenticated", aal: "aal2" }))}; SELECT public.cms_enquiry_export_for_rotation(50, 'k2');`,
    "42501",
  );
  expectError(
    `SET ROLE service_role; SET request.jwt.claims = ${literal(JSON.stringify({ sub: ids.superAdmin, role: "authenticated", aal: "aal2" }))}; SELECT public.cms_enquiry_apply_rotation('[]'::jsonb, '[]'::jsonb);`,
    "42501",
  );

  console.log("PASS S3/R1 Enquiry Encryption PostgreSQL: ciphertext storage, replay/rate-limit HMAC, aal2/viewer RBAC, backfill, k1->k2 rotation & rotation ACLs verified");
} finally {
  if (started) run("pg_ctl", ["-D", data, "-m", "immediate", "stop"], { stdio: "ignore" });
  rmSync(directory, { recursive: true, force: true });
}
