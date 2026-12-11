import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

const migration = readFileSync(new URL(
  "../../supabase/migrations/20261204010000_cms_admin_security_hardening.sql", import.meta.url,
), "utf8");
const base = readFileSync(new URL(
  "../../supabase/migrations/20261204000000_cms_admin_profiles.sql", import.meta.url,
), "utf8");

function signature(source, schema, name) {
  const pattern = new RegExp("CREATE (?:OR REPLACE )?FUNCTION " + schema + "\\." + name +
    "\\(([\\s\\S]*?)\\)\\s+RETURNS\\s+(TABLE\\s*\\([^)]*\\)|void)", "i");
  const match = source.match(pattern);
  assert.ok(match, "Missing RPC signature " + schema + "." + name);
  return match.slice(1).map((part) => part.replace(/\s+/g, " ").trim());
}
for (const name of ["cms_list_admin_profiles", "cms_update_admin_profile"]) {
  assert.deepEqual(signature(migration, "public", name), signature(base, "public", name));
  assert.deepEqual(signature(migration, "cms_rpc_private", name), signature(base, "public", name));
}
// Ignore PL/pgSQL block delimiters inside dollar-quoted bodies.
const migrationStatements = migration.replace(/\$\$[\s\S]*?\$\$/g, "").replace(/^[ \t]*--[^\r\n]*/gm, "");
assert.doesNotMatch(migrationStatements,
  /(?:^|;)\s*(?:BEGIN\b|START\s+TRANSACTION\b|COMMIT\b|END\b|ROLLBACK\b|ABORT\b|PREPARE\s+TRANSACTION\b)/i,
  "The migration runner must own the transaction");
assert.doesNotMatch(migration, /publish_snapshot|rollback_snapshot|enquir/i);
console.log("PASS static SQL review: public and private signatures, runner-managed transaction, milestone scope");

const bin = process.env.CMS_TEST_PG_BIN;
assert.ok(bin, "Set CMS_TEST_PG_BIN to a PostgreSQL 17 bin directory");

const fixture = {
  public: "cms_test_api",
  cms_private: "cms_test_data",
  cms_rpc_private: "cms_test_rpc",
  auth: "cms_test_identity",
};

// Exercise selected definitions in renamed fixture schemas. Neither migration is applied.
const mapped = (source) => source.replace(/\bauth\.users\b/g, "auth.identities")
  .replace(/\b(public|cms_private|cms_rpc_private|auth)\b/g, (schema) => fixture[schema]);
const definitions = [...migration.matchAll(/^CREATE (?:OR REPLACE )?FUNCTION [\s\S]*?^\$\$;$/gm)]
  .map(([definition]) => definition);
assert.equal(definitions.length, 5);
const bootstrapTable = migration.match(/^CREATE TABLE cms_private\.admin_bootstrap \([\s\S]*?^\);$/m)?.[0];
const acl = migration.match(/^REVOKE ALL ON SCHEMA cms_private, cms_rpc_private[\s\S]*$/m)?.[0];
const listMove = migration.match(/^ALTER FUNCTION public\.cms_list_admin_profiles\(\) SET SCHEMA cms_rpc_private;$/m)?.[0];
const listWrapper = definitions.find((sql) => sql.startsWith("CREATE FUNCTION public.cms_list_admin_profiles"));
assert.ok(bootstrapTable && acl && listMove && listWrapper);

const exe = (name) => join(bin, process.platform === "win32" ? name + ".exe" : name);
const root = realpathSync(tmpdir());
const directory = mkdtempSync(join(root, "rc-cms-hardening-"));
const data = join(directory, "data");
const passwordFile = join(directory, "password");
const password = randomBytes(24).toString("hex");
// Keep OS settings needed by the executables and discard all inherited libpq settings.
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^PG/i.test(name))),
  PGHOST: "127.0.0.1",
  PGHOSTADDR: "127.0.0.1",
  PGDATABASE: "postgres",
  PGUSER: "postgres",
  PGPASSWORD: password,
  PGCONNECT_TIMEOUT: "5",
};
const portProbe = createServer();
await new Promise((ok, fail) => portProbe.once("error", fail).listen(0, "127.0.0.1", ok));
env.PGPORT = String(portProbe.address().port);
await new Promise((ok) => portProbe.close(ok));

const run = (name, args, options = {}) => execFileSync(exe(name), args, {
  env, encoding: "utf8", windowsHide: true, ...options,
});
const args = ["-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose"];
const sql = (source) => run("psql", args, { input: mapped(source), stdio: ["pipe", "pipe", "pipe"] }).trim();
const sqlError = (stderr, code) => new RegExp("ERROR:\\s+" + code + "\\b").test(stderr);
const expectError = (source, code) => assert.throws(() => sql(source), (error) => sqlError(error.stderr, code));

const a = "10000000-0000-4000-8000-000000000001";
const b = "10000000-0000-4000-8000-000000000002";
const editor = "10000000-0000-4000-8000-000000000003";
const viewer = "10000000-0000-4000-8000-000000000004";
const inactive = "10000000-0000-4000-8000-000000000005";
const noProfile = "10000000-0000-4000-8000-000000000006";
const absent = "10000000-0000-4000-8000-000000000099";
const as = (id, role = "authenticated") => "SET ROLE authenticated; SET request.jwt.claims = '" +
  JSON.stringify({ sub: id, role, user_metadata: { role: "super_admin" } }) + "';";
const update = (id, role, active, revision, schema = "public") =>
  "SELECT " + schema + ".cms_update_admin_profile('" + id + "', '" + role + "', " + active + ", " + revision + ");";
const bootstrap = (id, approval = "TEST-APPROVAL") =>
  "SELECT cms_private.cms_bootstrap_super_admin('" + id + "', 'Fixture administrator', '" + approval + "');";
const activeSuperAdmins = () => sql("SELECT id FROM public.admin_profiles WHERE role = 'super_admin' AND is_active ORDER BY id;");

function session(name) {
  const child = spawn(exe("psql"), args, {
    env: { ...env, PGAPPNAME: name }, windowsHide: true, stdio: ["pipe", "pipe", "pipe"],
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

async function contend(firstStatement, secondStatement, expectedCode) {
  const first = session("cms-hardening-first");
  let second;
  try {
    first.child.stdin.write(mapped("BEGIN; " + firstStatement + " SELECT 'GUARD_HELD';\n"));
    for (let attempt = 0; attempt < 100 && !first.output.includes("GUARD_HELD"); attempt += 1) {
      if (first.child.exitCode !== null) break;
      await wait(20);
    }
    assert.match(first.output, /GUARD_HELD/);
    second = session("cms-hardening-second");
    second.child.stdin.end(mapped(secondStatement));
    let blocked = false;
    for (let attempt = 0; attempt < 50 && !blocked; attempt += 1) {
      blocked = sql("SELECT count(*) FROM pg_stat_activity " +
        "WHERE application_name = 'cms-hardening-second' AND wait_event_type = 'Lock';") === "1";
      if (!blocked) await wait(20);
    }
    assert.ok(blocked, "The second session must contest the guard");
    first.child.stdin.end("COMMIT;\n");
    const [committed, rejected] = await Promise.all([first.done, second.done]);
    assert.equal(committed.code, 0, committed.err);
    assert.notEqual(rejected.code, 0, rejected.out);
    assert.ok(sqlError(rejected.err, expectedCode), rejected.err);
  } finally {
    if (!first.child.stdin.writableEnded && !first.child.stdin.destroyed) first.child.stdin.end("ROLLBACK;\n");
    await first.done;
    if (second) await second.done;
  }
}

let started = false;
try {
  writeFileSync(passwordFile, password, { mode: 0o600 });
  run("initdb", ["-D", data, "--username=postgres", "--auth=scram-sha-256", "--pwfile", passwordFile, "--no-locale"],
    { stdio: ["ignore", "pipe", "pipe"] });
  run("pg_ctl", ["-D", data, "-l", join(directory, "server.log"), "-o",
    "-h 127.0.0.1 -p " + env.PGPORT, "-w", "start"], { stdio: "ignore", timeout: 70000 });
  started = true;

  // These rows represent identity UUIDs only. No Auth service or accounts exist here.
  sql([
    "CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;",
    "CREATE SCHEMA auth; CREATE SCHEMA public; CREATE SCHEMA cms_private; CREATE SCHEMA cms_rpc_private;",
    "CREATE TABLE auth.identities (id uuid PRIMARY KEY);",
    "CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE SQL STABLE AS $$ SELECT NULLIF(current_setting('request.jwt.claims', true), '')::jsonb $$;",
    "CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE SQL STABLE AS $$ SELECT (auth.jwt()->>'sub')::uuid $$;",
    "GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;",
    "CREATE TABLE public.admin_profiles (id uuid PRIMARY KEY REFERENCES auth.identities(id) ON DELETE RESTRICT, " +
      "display_name text NOT NULL CHECK (length(btrim(display_name)) BETWEEN 1 AND 120), " +
      "role text NOT NULL CHECK (role IN ('super_admin','editor','viewer')), " +
      "is_active boolean NOT NULL DEFAULT false, revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0));",
    "ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;",
    "CREATE POLICY read_own_admin_profile ON public.admin_profiles FOR SELECT TO authenticated USING (id = (SELECT auth.uid()));",
    "CREATE TABLE cms_private.admin_change_guard (singleton boolean PRIMARY KEY CHECK (singleton));",
    "INSERT INTO cms_private.admin_change_guard VALUES (true);",
    "CREATE TABLE cms_private.admin_permission_audit (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, " +
      "actor_id uuid NOT NULL, target_id uuid NOT NULL, previous_role text NOT NULL, new_role text NOT NULL, " +
      "previously_active boolean NOT NULL, currently_active boolean NOT NULL, changed_at timestamptz NOT NULL DEFAULT now());",
    "INSERT INTO auth.identities VALUES " + [a, b, editor, viewer, inactive, noProfile].map((id) => "('" + id + "')").join(",") + ";",
  ].join("\n"));

  // Fail after a real ALTER FUNCTION relocation and replacement in fixture schemas.
  sql("CREATE FUNCTION public.cms_list_admin_profiles() RETURNS TABLE " +
    "(id uuid, display_name text, role text, is_active boolean, revision integer) LANGUAGE SQL SECURITY DEFINER " +
    "AS $$ SELECT NULL::uuid, 'legacy'::text, 'viewer'::text, false, 7 $$;");
  expectError("BEGIN;\n" + listMove + "\n" + listWrapper + "\n" + bootstrapTable +
    "\nCREATE TABLE public.admin_profiles (id integer);\nCOMMIT;", "42P07");
  assert.equal(sql("SELECT revision FROM public.cms_list_admin_profiles();"), "7");
  assert.equal(sql("SELECT to_regprocedure('cms_rpc_private.cms_list_admin_profiles()') IS NULL;"), "t");
  assert.equal(sql("SELECT to_regclass('cms_private.admin_bootstrap') IS NULL;"), "t");
  console.log("PASS fixture DDL transaction rolls back function relocation, replacement, and bootstrap table creation on failure");

  sql("DROP FUNCTION public.cms_list_admin_profiles();\n" + bootstrapTable + "\n" + definitions.join("\n"));
  // Simulate permissive object grants so denials prove revocation and not only absent defaults.
  sql("GRANT ALL ON SCHEMA cms_private, cms_rpc_private TO anon, authenticated, service_role;" +
    "GRANT ALL ON public.admin_profiles, cms_private.admin_permission_audit, cms_private.admin_bootstrap, " +
    "cms_private.admin_change_guard TO PUBLIC, anon, authenticated, service_role;" +
    "GRANT ALL ON ALL SEQUENCES IN SCHEMA cms_private TO PUBLIC, anon, authenticated, service_role;" +
    "GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public, cms_private, cms_rpc_private TO anon, service_role;\n" + acl);

  for (const role of ["anon", "authenticated", "service_role"]) {
    const setRole = "SET ROLE " + role + ";";
    for (const table of ["public.admin_profiles", "cms_private.admin_permission_audit"]) {
      const profile = table === "public.admin_profiles";
      const column = profile ? "role" : "new_role";
      for (const operation of [
        "INSERT INTO " + table + " (" + column + ") VALUES ('viewer');",
        "UPDATE " + table + " SET " + column + " = 'viewer';",
        "DELETE FROM " + table + ";",
        "TRUNCATE " + table + ";",
      ]) expectError(setRole + operation, "42501");
      assert.equal(sql("SELECT has_table_privilege('" + role + "', '" + table +
        "', 'INSERT, UPDATE, DELETE, TRUNCATE');"), "f");
      assert.equal(sql("SELECT has_any_column_privilege('" + role + "', '" + table + "', 'INSERT, UPDATE');"), "f");
    }
    expectError(setRole + bootstrap(a), "42501");
    assert.equal(sql("SELECT has_function_privilege('" + role +
      "', 'cms_private.cms_bootstrap_super_admin(uuid,text,text)', 'EXECUTE');"), "f");
    assert.equal(sql("SELECT has_sequence_privilege('" + role +
      "', 'cms_private.admin_permission_audit_id_seq', 'USAGE, SELECT, UPDATE');"), "f");
  }
  console.log("PASS effective ACLs and direct profile/audit INSERT, UPDATE, DELETE and TRUNCATE denials");

  expectError(bootstrap(absent), "P0002");
  expectError(bootstrap(a, ""), "22023");
  sql("DELETE FROM cms_private.admin_change_guard;");
  expectError(bootstrap(a), "55000");
  sql("INSERT INTO cms_private.admin_change_guard VALUES (true);");
  // Fail marker insertion after profile insertion and confirm atomicity.
  sql("ALTER TABLE cms_private.admin_bootstrap ADD CONSTRAINT fixture_marker_failure CHECK (false);");
  expectError(bootstrap(a), "23514");
  assert.equal(sql("SELECT count(*) FROM public.admin_profiles;"), "0");
  assert.equal(sql("SELECT count(*) FROM cms_private.admin_bootstrap;"), "0");
  sql("ALTER TABLE cms_private.admin_bootstrap DROP CONSTRAINT fixture_marker_failure;");
  await contend(bootstrap(a), bootstrap(b), "23514");
  assert.equal(activeSuperAdmins(), a);
  assert.equal(sql("SELECT admin_id, approval_reference FROM cms_private.admin_bootstrap;"), a + "|TEST-APPROVAL");
  // Simulate owner recovery state to verify the marker independently blocks replay.
  expectError("BEGIN; UPDATE public.admin_profiles SET is_active = false;" + bootstrap(b), "23514");
  assert.equal(activeSuperAdmins(), a);
  console.log("PASS operator bootstrap, invalid identity/input, missing guard, atomic failure, concurrent and repeated invocation");

  sql("INSERT INTO public.admin_profiles (id, display_name, role, is_active) VALUES " +
    [["b", b, "super_admin", true], ["editor", editor, "editor", true],
      ["viewer", viewer, "viewer", true], ["inactive", inactive, "super_admin", false]]
      .map(([name, id, role, active]) => "('" + id + "','" + name + "','" + role + "'," + active + ")").join(",") + ";");
  assert.equal(sql(as(viewer) + "SELECT role FROM public.admin_profiles;"), "viewer");
  expectError(as(viewer) + "SELECT revision FROM public.admin_profiles;", "42501");
  for (const schema of ["public", "cms_rpc_private"]) {
    for (const identity of ["SET ROLE anon;", "SET ROLE authenticated;", as(a, "service_role"),
      as(editor), as(viewer), as(inactive), as(noProfile), "SET ROLE service_role;"]) {
      expectError(identity + "SELECT * FROM " + schema + ".cms_list_admin_profiles();", "42501");
      expectError(identity + update(editor, "viewer", true, 0, schema), "42501");
    }
    assert.equal(sql(as(a) + "SELECT count(*) FROM " + schema + ".cms_list_admin_profiles();"), "5");
  }
  sql("DELETE FROM cms_private.admin_change_guard;");
  expectError(as(a) + update(editor, "viewer", true, 0), "55000");
  sql("INSERT INTO cms_private.admin_change_guard VALUES (true);");
  assert.equal(sql("SELECT count(*) FROM cms_private.admin_permission_audit;"), "0");
  console.log("PASS own-profile scope and independent public/private authorization, including missing and wrong-role claims");

  sql(as(a) + update(editor, "viewer", true, 0));
  sql(as(a) + update(editor, "viewer", true, 1));
  expectError(as(a) + update(editor, "editor", true, 0), "40001");
  expectError(as(a) + update(absent, "viewer", true, 0), "P0002");
  expectError(as(a) + update(editor, "owner", true, 1), "22023");
  assert.equal(sql("SELECT actor_id, target_id, previous_role, new_role, previously_active, currently_active " +
    "FROM cms_private.admin_permission_audit;"), [a, editor, "editor", "viewer", "t", "t"].join("|"));
  sql("ALTER TABLE cms_private.admin_permission_audit ADD CONSTRAINT fixture_audit_failure CHECK (false) NOT VALID;");
  expectError(as(a) + update(editor, "editor", true, 1), "23514");
  assert.equal(sql("SELECT role, revision FROM public.admin_profiles WHERE id = '" + editor + "';"), "viewer|1");
  assert.equal(sql("SELECT count(*) FROM cms_private.admin_permission_audit;"), "1");
  sql("ALTER TABLE cms_private.admin_permission_audit DROP CONSTRAINT fixture_audit_failure;");
  console.log("PASS unchanged RPC error contracts, attributed append-only audit, no-op and failed-write atomicity");

  await contend(as(a) + update(a, "editor", true, 0), as(b) + update(b, "super_admin", false, 0), "23514");
  assert.equal(activeSuperAdmins(), b);
  sql(as(b) + update(a, "super_admin", true, 1));
  await contend(as(a) + update(b, "editor", true, 0), as(b) + update(editor, "editor", true, 1), "42501");
  assert.equal(activeSuperAdmins(), a);
  sql(as(a) + update(b, "super_admin", true, 1));
  await contend(as(a) + update(editor, "editor", true, 1), as(b) + update(editor, "super_admin", true, 1), "40001");
  assert.equal(sql("SELECT role, revision FROM public.admin_profiles WHERE id = '" + editor + "';"), "editor|2");
  console.log("PASS contended last-super-admin, actor deactivation, and simultaneous stale revisions");
} finally {
  if (started) run("pg_ctl", ["-D", data, "-w", "-m", "fast", "stop"], { stdio: "ignore", timeout: 70000 });
  assert.equal(resolve(directory, ".."), root);
  rmSync(directory, { recursive: true, force: true });
}
