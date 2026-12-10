import "server-only";
import { execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const fixtureRunId = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const quote = (value) => "'" + value.replaceAll("'", "''") + "'";
const runMarker = "rc_cms_fixture_run";
const roleMarker = "rc_cms_fixture_role";

class FixtureError extends Error {}

function jwtPayload(token) {
  try {
    return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

function createFixtureClients(env) {
  const origin = env.RC_CMS_FIXTURE_AUTH_URL;
  const port = env.RC_CMS_FIXTURE_DB_PORT;
  if (!origin || !/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(origin) ||
      !port || !/^\d{1,5}$/.test(port) || +port < 1 || +port > 65535 ||
      +origin.split(":").at(-1) < 1 || +origin.split(":").at(-1) > 65535) {
    throw new FixtureError("Explicit loopback Auth and PostgreSQL targets are required. Hosted targets are disabled.");
  }
  const publishableKey = env.RC_CMS_FIXTURE_PUBLISHABLE_KEY;
  const adminKey = env.RC_CMS_FIXTURE_AUTH_ADMIN_KEY;
  if (!publishableKey || !(/^sb_publishable_[\w-]+$/.test(publishableKey) || jwtPayload(publishableKey)?.role === "anon") ||
      !adminKey || !(/^sb_secret_[\w-]+$/.test(adminKey) || jwtPayload(adminKey)?.role === "service_role") ||
      !env.RC_CMS_FIXTURE_DB_PASSWORD || !env.RC_CMS_FIXTURE_OPERATOR_TOKEN) {
    throw new FixtureError("Supply the required operator, Auth Admin, publishable, and database credentials in process memory.");
  }

  const options = {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, redirect: "error", signal: AbortSignal.timeout(10_000) }) },
  };
  const auth = createClient(origin, publishableKey, options).auth;
  const admin = createClient(origin, adminKey, options).auth.admin;

  function database(sql) {
    const childEnv = Object.fromEntries(["PATH", "SystemRoot", "WINDIR", "TEMP", "TMP"]
      .filter((key) => env[key] !== undefined).map((key) => [key, env[key]]));
    try {
      return execFileSync(env.RC_CMS_FIXTURE_PSQL || "psql", [
        "-X", "-qAt", "-w", "-v", "ON_ERROR_STOP=1", "-h", "127.0.0.1", "-p", port, "-U", "postgres", "-d", "postgres",
      ], {
        env: { ...childEnv, PGPASSWORD: env.RC_CMS_FIXTURE_DB_PASSWORD, PGCONNECT_TIMEOUT: "5", PGCLIENTENCODING: "UTF8" },
        input: sql, encoding: "utf8", timeout: 20_000, windowsHide: true, stdio: ["pipe", "pipe", "pipe"],
      }).trim();
    } catch (error) {
      if (error.stderr?.includes("fixture_super_admin_required")) throw new FixtureError("Active CMS Super Admin required.");
      if (error.stderr?.includes("fixture_profile_referenced")) throw new FixtureError("Remove this fixture's test data before cleanup. The profile and Auth user were retained.");
      if (error.stderr?.includes("fixture_ownership_mismatch")) throw new FixtureError("Fixture ownership changed or does not match. No profile change was committed.");
      throw new FixtureError("The trusted fixture database operation failed. Reconcile before retrying.");
    }
  }

  return { auth, admin, database };
}

export async function runTestIdentityCommand(command, role, runId, env = process.env) {
  if (!["provision", "cleanup"].includes(command) || !["editor", "viewer"].includes(role) ||
      typeof runId !== "string" || !fixtureRunId.test(runId)) {
    throw new FixtureError("Usage: node --conditions=react-server scripts/cms-test-identities.mjs <provision|cleanup> <editor|viewer> <run-uuid-v4>");
  }
  const { auth, admin, database } = createFixtureClients(env);
  const email = `rc-cms-${runId}-${role}@example.com`;
  const displayName = `CMS test fixture ${role} ${runId}`;
  const metadata = { [runMarker]: runId, [roleMarker]: role };
  const authMatch = `u.email = ${quote(email)} AND u.raw_app_meta_data->>${quote(runMarker)} = ${quote(runId)} AND u.raw_app_meta_data->>${quote(roleMarker)} = ${quote(role)}`;

  async function verifyOperator() {
    const token = env.RC_CMS_FIXTURE_OPERATOR_TOKEN;
    const claims = jwtPayload(token);
    if (claims?.role !== "authenticated" || typeof claims.sub !== "string" || !uuid.test(claims.sub) ||
        !Array.isArray(claims.amr) || !claims.amr.some((entry) => entry?.method === "password") ||
        claims.amr.some((entry) => entry?.method === "recovery")) {
      throw new FixtureError("A verified password-authenticated Super Admin session is required.");
    }
    const { data, error } = await auth.getUser(token);
    if (error || data.user?.id !== claims.sub) throw new FixtureError("The operator session could not be verified by Supabase Auth.");
    return claims.sub;
  }

  // Use the same guard row as the CMS administrator RPC. Recheck the actor inside every owner transaction.
  function profileTransaction(actor, statements) {
    return database(`BEGIN;
SET LOCAL search_path = pg_catalog, pg_temp;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '8s';
DO $gate$
BEGIN
  IF session_user <> 'postgres' OR current_user <> 'postgres' THEN RAISE EXCEPTION 'fixture_owner_required'; END IF;
  PERFORM singleton FROM cms_private.admin_change_guard WHERE singleton FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'fixture_write_guard_missing'; END IF;
  IF NOT EXISTS (SELECT FROM public.admin_profiles WHERE id = ${quote(actor)} AND is_active AND role = 'super_admin') THEN
    RAISE EXCEPTION 'fixture_super_admin_required';
  END IF;
END $gate$;
${statements}
COMMIT;`);
  }

  const actor = await verifyOperator();
  const rows = profileTransaction(actor, `SELECT coalesce(json_agg(json_build_object('id',u.id,'marked',(${authMatch}) IS TRUE)), '[]')
FROM auth.users u WHERE lower(u.email) = ${quote(email)};`);
  const candidates = JSON.parse(rows);
  if (candidates.length > 1 || candidates.some(({ id, marked }) => !marked || id === actor || !uuid.test(id))) {
    throw new FixtureError("The generated address is already associated with an unverified identity. No changes were made.");
  }

  if (command === "provision") {
    if (candidates.length) throw new FixtureError("A fixture already exists for this run and role. Reconcile or clean it up first.");
    const password = env.RC_CMS_FIXTURE_PASSWORD;
    if (!password || password.length < 20 || Buffer.byteLength(password, "utf8") > 72) {
      throw new FixtureError("Supply a generated fixture password of at least 20 characters and at most 72 UTF-8 bytes.");
    }
    const { data, error } = await admin.createUser({ email, password, email_confirm: true, app_metadata: metadata });
    const id = data?.user?.id;
    if (error || typeof id !== "string" || !uuid.test(id) || id === actor || data.user.email !== email) {
      throw new FixtureError("Auth creation was not confirmed. Use cleanup with the same run UUID and role to reconcile before retrying.");
    }
    profileTransaction(actor, `DO $fixture$
BEGIN
  PERFORM u.id FROM auth.users u WHERE u.id = ${quote(id)} AND ${authMatch} FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'fixture_ownership_mismatch'; END IF;
  INSERT INTO public.admin_profiles (id, display_name, role, is_active)
    VALUES (${quote(id)}, ${quote(displayName)}, ${quote(role)}, true);
END $fixture$;`);
    return { status: "provisioned", id, email, role, runId };
  }

  if (!candidates.length) {
    const stray = profileTransaction(actor, `SELECT EXISTS(SELECT FROM public.admin_profiles WHERE display_name = ${quote(displayName)});`);
    if (stray !== "f") throw new FixtureError("A matching profile remains without a verified fixture identity. Investigate before cleanup.");
    return { status: "already_absent", role, runId };
  }

  const [{ id }] = candidates;
  const { data, error } = await admin.getUserById(id);
  if (error || data.user?.id !== id || data.user.email !== email ||
      data.user.app_metadata?.[runMarker] !== runId || data.user.app_metadata?.[roleMarker] !== role) {
    throw new FixtureError("Auth Admin did not confirm the exact fixture identity. No profile was removed.");
  }
  profileTransaction(actor, `DO $fixture$
DECLARE ref record; used boolean;
BEGIN
  PERFORM u.id FROM auth.users u WHERE u.id = ${quote(id)} AND ${authMatch} FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'fixture_ownership_mismatch'; END IF;
  PERFORM id FROM public.admin_profiles WHERE id = ${quote(id)} FOR UPDATE;
  IF FOUND THEN
    IF NOT EXISTS (SELECT FROM public.admin_profiles WHERE id = ${quote(id)} AND role = ${quote(role)} AND display_name = ${quote(displayName)}) THEN
      RAISE EXCEPTION 'fixture_ownership_mismatch';
    END IF;
    -- Refuse to cascade or null out references, including references from published content.
    FOR ref IN SELECT c.conrelid, a.attname, cardinality(c.conkey) AS key_count
      FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
      WHERE c.contype = 'f' AND c.confrelid = 'public.admin_profiles'::regclass
    LOOP
      IF ref.key_count <> 1 THEN RAISE EXCEPTION 'fixture_profile_referenced'; END IF;
      EXECUTE format('SELECT EXISTS (SELECT FROM %s WHERE %I = $1)', ref.conrelid::regclass, ref.attname) INTO used USING ${quote(id)}::uuid;
      IF used THEN RAISE EXCEPTION 'fixture_profile_referenced'; END IF;
    END LOOP;
    DELETE FROM public.admin_profiles WHERE id = ${quote(id)} AND role = ${quote(role)} AND display_name = ${quote(displayName)};
  END IF;
END $fixture$;`);

  await verifyOperator();
  const retained = profileTransaction(actor, `SELECT EXISTS(SELECT FROM public.admin_profiles WHERE id = ${quote(id)});`);
  if (retained !== "f") throw new FixtureError("The CMS profile remains. Auth deletion was not attempted.");
  const deletion = await admin.deleteUser(id, false);
  if (deletion.error && deletion.error.status !== 404) {
    throw new FixtureError("Auth deletion was not confirmed. Run cleanup again with the same run UUID and role.");
  }
  const authCheck = await admin.getUserById(id);
  const databaseCheck = profileTransaction(actor, `SELECT EXISTS(SELECT FROM auth.users WHERE id = ${quote(id)} OR lower(email) = ${quote(email)})
OR EXISTS(SELECT FROM public.admin_profiles WHERE id = ${quote(id)} OR display_name = ${quote(displayName)});`);
  if (authCheck.error?.status !== 404 || databaseCheck !== "f") {
    throw new FixtureError("Cleanup could not be verified for both Auth and CMS. Reconcile before retrying.");
  }
  return { status: "cleaned", id, role, runId };
}

if (import.meta.main) {
  try {
    if (process.argv.length !== 5) throw new FixtureError("Supply exactly the operation, fixture role, and run UUID.");
    const [, , command, role, runId] = process.argv;
    console.log(JSON.stringify(await runTestIdentityCommand(command, role, runId)));
  } catch (error) {
    console.error(error instanceof FixtureError ? error.message : "Fixture operation failed. Reconcile using the same run UUID and role.");
    process.exitCode = 1;
  }
}
