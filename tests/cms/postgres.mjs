import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync, realpathSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const bin = process.env.CMS_TEST_PG_BIN;
assert.ok(bin, "Set CMS_TEST_PG_BIN to a PostgreSQL 17 bin directory");
const exe = (name) => join(bin, process.platform === "win32" ? name + ".exe" : name);
const root = realpathSync(tmpdir());
const directory = mkdtempSync(join(root, "rc-cms-pg-"));
const data = join(directory, "data");
const passwordFile = join(directory, "password");
const password = randomBytes(24).toString("hex");
const env = {
  ...process.env, PGHOST: "127.0.0.1", PGDATABASE: "postgres", PGUSER: "postgres", PGPASSWORD: password,
  PGOPTIONS: "",
};
delete env.PGSERVICE;
const server = createServer();
await new Promise((ok, reject) => server.once("error", reject).listen(0, "127.0.0.1", ok));
env.PGPORT = String(server.address().port);
await new Promise((ok) => server.close(ok));
const run = (file, args, options = {}) => execFileSync(exe(file), args, {
  env, encoding: "utf8", windowsHide: true, ...options,
});
const psqlArgs = ["-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose"];
const sql = (input) => run("psql", psqlArgs, { input }).trim();
const expectError = (input, code) => assert.throws(() => sql(input), (error) => new RegExp("ERROR:\\s+" + code).test(error.stderr));
const a = "10000000-0000-4000-8000-000000000001";
const b = "10000000-0000-4000-8000-000000000002";
const editor = "10000000-0000-4000-8000-000000000003";
const viewer = "10000000-0000-4000-8000-000000000004";
const inactive = "10000000-0000-4000-8000-000000000005";
const missing = "10000000-0000-4000-8000-000000000006";
const as = (id) => "SET ROLE authenticated; SET request.jwt.claim.sub = '" + id + "';";
const update = (id, role = "viewer", active = true, revision = 0) =>
  "SELECT public.cms_update_admin_profile('" + id + "', '" + role + "', " + active + ", " + revision + ");";

function sqlProcess(input, applicationName) {
  const child = spawn(exe("psql"), psqlArgs, { env: { ...env, PGAPPNAME: applicationName }, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
  let stdout = "";
  let stderr = "";
  child.stdout.setEncoding("utf8").on("data", (chunk) => { stdout += chunk; });
  child.stderr.setEncoding("utf8").on("data", (chunk) => { stderr += chunk; });
  const done = new Promise((ok, reject) => {
    child.on("error", reject);
    child.on("close", (code) => ok({ code, stdout, stderr }));
  });
  child.stdin.end(input);
  return { child, done };
}

async function concurrent(firstSql, secondSql, secondError) {
  const first = sqlProcess(firstSql + " SELECT 'FIRST_WRITE'; SELECT pg_sleep(4); COMMIT;", "cms-first");
  const written = await Promise.race([
    new Promise((ok) => first.child.stdout.on("data", (chunk) => {
      if (chunk.includes("FIRST_WRITE")) ok(true);
    })),
    first.done.then(() => false),
  ]);
  assert.equal(written, true, "First transaction did not acquire the guard");
  const second = sqlProcess(secondSql, "cms-second");
  let contended = false;
  for (let attempt = 0; attempt < 30 && !contended; attempt += 1) {
    contended = sql("SELECT count(*) FROM pg_stat_activity WHERE application_name = 'cms-second' AND wait_event_type = 'Lock';") === "1";
    if (!contended) await new Promise((ok) => setTimeout(ok, 30));
  }
  const [committed, rejected] = await Promise.all([first.done, second.done]);
  assert.equal(committed.code, 0, committed.stderr);
  assert.equal(contended, true, "Second session did not wait on the permission write");
  assert.notEqual(rejected.code, 0);
  assert.match(rejected.stderr, new RegExp("ERROR:\\s+" + secondError));
}

let started = false;
try {
  writeFileSync(passwordFile, password, { mode: 0o600 });
  run("initdb", ["-D", data, "--username=postgres", "--auth=scram-sha-256", "--pwfile", passwordFile, "--no-locale"]);
  run("pg_ctl", ["-D", data, "-l", join(directory, "server.log"), "-o",
    "-h 127.0.0.1 -p " + env.PGPORT, "-w", "start"], { stdio: "ignore", timeout: 70000 });
  started = true;

  sql(`
    CREATE ROLE anon NOLOGIN;
    CREATE ROLE authenticated NOLOGIN;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, email text NOT NULL);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      'SELECT NULLIF(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
    GRANT USAGE ON SCHEMA auth TO authenticated;
    INSERT INTO auth.users VALUES
      ('${a}', 'super.one@example.test'), ('${b}', 'super.two@example.test'),
      ('${editor}', 'editor@example.test'), ('${viewer}', 'viewer@example.test'),
      ('${inactive}', 'inactive@example.test'), ('${missing}', 'no-profile@example.test');
  `);
  run("psql", [...psqlArgs, "-f", resolve("supabase/migrations/20261204000000_cms_admin_profiles.sql")]);
  run("psql", [...psqlArgs, "-f", resolve("supabase/seed-admin-profiles.sql")]);

  assert.equal(sql(as(viewer) + "SELECT role FROM public.admin_profiles;"), "viewer");
  assert.equal(sql(as(missing) + "SELECT role FROM public.admin_profiles;"), "");
  assert.equal(sql(as(a) + "SELECT count(*) FROM public.cms_list_admin_profiles();"), "5");
  expectError("SET ROLE anon; SELECT * FROM public.cms_list_admin_profiles();", "42501");
  expectError("SET ROLE anon;" + update(editor), "42501");
  for (const id of [viewer, editor, inactive, missing]) {
    expectError(as(id) + "SELECT * FROM public.cms_list_admin_profiles();", "42501");
    expectError(as(id) + update(editor), "42501");
  }
  expectError(as(viewer) + "UPDATE public.admin_profiles SET role = 'super_admin';", "42501");
  expectError(as(a) + "SELECT * FROM cms_private.admin_permission_audit;", "42501");
  console.log("PASS PostgreSQL RLS, direct ACLs, scoped profile reads, and RPC role checks");

  sql(as(a) + update(editor, "viewer", true));
  expectError(as(a) + update(editor, "editor", true, 0), "40001");
  assert.equal(sql("SELECT actor_id, target_id, previous_role, new_role FROM cms_private.admin_permission_audit;"),
    [a, editor, "editor", "viewer"].join("|"));
  console.log("PASS PostgreSQL role changes, stale revision rejection, and audit actor integrity");

  await concurrent("BEGIN;" + as(a) + update(a, "editor"), as(b) + update(b, "super_admin", false), "23514");
  assert.equal(sql("SELECT id FROM public.admin_profiles WHERE role = 'super_admin' AND is_active;"), b);
  expectError(as(b) + update(b, "viewer"), "23514");
  console.log("PASS simultaneous self-demotion and deactivation preserve the last active super administrator");

  sql(as(b) + update(a, "super_admin", true, 1));
  await concurrent("BEGIN;" + as(a) + update(b, "editor"), as(b) + update(editor, "editor", true, 1), "42501");
  assert.equal(sql("SELECT role FROM public.admin_profiles WHERE id = '" + editor + "';"), "viewer");
  console.log("PASS a demoted actor waiting for the write guard is rechecked and denied");
} finally {
  if (started) run("pg_ctl", ["-D", data, "-w", "-m", "fast", "stop"]);
  assert.equal(resolve(directory, ".."), root);
  rmSync(directory, { recursive: true, force: true });
}
