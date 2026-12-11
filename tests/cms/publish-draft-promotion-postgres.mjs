import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

const bin = process.env.CMS_TEST_PG_BIN;
assert.ok(bin, "Set CMS_TEST_PG_BIN to a PostgreSQL 17 bin directory");
const exe = (name) => join(bin, process.platform === "win32" ? name + ".exe" : name);
const root = realpathSync(tmpdir());
const directory = mkdtempSync(join(root, "rc-p0-pg-"));
const data = join(directory, "data");
const passwordFile = join(directory, "password");
const password = randomBytes(24).toString("hex");
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^PG/i.test(key))),
  PGHOST: "127.0.0.1",
  PGHOSTADDR: "127.0.0.1",
  PGDATABASE: "postgres",
  PGUSER: "postgres",
  PGPASSWORD: password,
  PGOPTIONS: "",
};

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

const editorId = "10000000-0000-4000-8000-000000000002";
const expectedId = (id) => id === null ? "NULL::uuid" : `${literal(id)}::uuid`;
const publish = (expected, key, summary, drafts) => `SELECT cms.publish_snapshot(
  ${literal(editorId)}::uuid, ${expectedId(expected)}, ${literal(key)}, 'hash', 512, 1,
  ${literal(summary)}, '{}'::jsonb${drafts ? `, ${literal(JSON.stringify(drafts))}::jsonb` : ""}
);`;
const rollback = (expected, target, summary) => `SELECT cms.rollback_snapshot(
  ${literal(editorId)}::uuid, ${expectedId(expected)}, ${literal(target)}::uuid, ${literal(summary)}
);`;
const unpublish = (expected, summary) => `SELECT cms.unpublish_snapshot(
  ${literal(editorId)}::uuid, ${expectedId(expected)}, ${literal(summary)}
);`;
const activeId = () => sql("SELECT id FROM public.snapshot_versions WHERE status = 'active';");
const state = () => sql(`
  SELECT jsonb_agg(to_jsonb(s) ORDER BY id) FROM public.snapshot_versions s;
  SELECT jsonb_agg(to_jsonb(a) ORDER BY id) FROM public.cms_publish_audit a;
`);

function session() {
  const child = spawn(exe("psql"), psqlArgs, { env, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
  let out = "";
  let err = "";
  child.stdout.setEncoding("utf8").on("data", (chunk) => { out += chunk; });
  child.stderr.setEncoding("utf8").on("data", (chunk) => { err += chunk; });
  const done = new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, out, err }));
  });
  return {
    child,
    done,
    async waitFor(marker) {
      for (let i = 0; i < 250 && !out.includes(marker) && child.exitCode === null; i++) await wait(20);
      assert.ok(out.includes(marker), `Expected marker ${marker}: ${err}`);
      return out;
    },
  };
}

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
    INSERT INTO auth.users VALUES (${literal(editorId)}, 'editor@example.test');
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
    "20261208090000_cms_publish_reliability.sql",
    "20261208100000_cms_publish_expected_active.sql",
  ]) {
    sql(readFileSync(resolve("supabase/migrations", file), "utf8"));
  }

  sql(`INSERT INTO public.admin_profiles (id, display_name, role, is_active) VALUES (${literal(editorId)}, 'Editor', 'editor', true);`);

  // Seed multi-area drafts + 1 unselected draft
  const mediaId = randomUUID();
  const destSelectedId = randomUUID();
  const destUnselectedId = randomUUID();
  const catId = randomUUID();
  const artId = randomUUID();
  const blockId = randomUUID();
  const settingsId = randomUUID();

  sql(`
    INSERT INTO cms_private.content_media (id, state, asset_key, url, alt, width, height)
    VALUES (${literal(mediaId)}, 'draft', 'zermatt-draft', 'https://res.cloudinary.com/demo/image/upload/v1/royal-castellane/zermatt.webp', 'Zermatt winter', 1200, 800);

    INSERT INTO cms_private.content_settings (id, state, singleton, name, whatsapp_number, whatsapp_greeting)
    VALUES (${literal(settingsId)}, 'draft', true, 'Royal Castellane CMS', '919998887776', 'Hello CMS!');

    INSERT INTO cms_private.content_destinations (id, state, slug, name, description, media_id, href, region, featured)
    VALUES
      (${literal(destSelectedId)}, 'draft', 'zermatt', 'Zermatt', 'Alpine escape', ${literal(mediaId)}, '/contact#send-enquiry', 'Europe', true),
      (${literal(destUnselectedId)}, 'draft', 'unselected-dest', 'Unselected', 'Stay draft', ${literal(mediaId)}, '/contact#send-enquiry', 'Asia', false);

    INSERT INTO cms_private.content_categories (id, state, slug, label)
    VALUES (${literal(catId)}, 'draft', 'alpine', 'Alpine');

    INSERT INTO cms_private.content_articles (id, state, slug, title, excerpt, category_id, featured_media_id, featured, published_on)
    VALUES (${literal(artId)}, 'draft', 'zermatt-guide', 'Zermatt Guide', 'Winter rail travel', ${literal(catId)}, ${literal(mediaId)}, true, '2026-12-08');

    INSERT INTO cms_private.content_article_blocks (id, state, position, article_id, kind, body)
    VALUES (${literal(blockId)}, 'draft', 0, ${literal(artId)}, 'paragraph', 'Glacier Express details.');
  `);

  // 1. Atomic failure test: stale revision on one entry rolls back ALL promotions and snapshot activation
  const badDrafts = [
    { resource: "media", id: mediaId, expected_revision: 0 },
    { resource: "destinations", id: destSelectedId, expected_revision: 99 }, // stale!
  ];
  expectError(
    "SET ROLE service_role; " + publish(null, "snap-fail.json", "Should rollback", badDrafts),
    "40001",
  );
  assert.equal(sql(`SELECT count(*) FROM public.snapshot_versions;`), "0");
  assert.equal(sql(`SELECT state FROM cms_private.content_media WHERE id = ${literal(mediaId)};`), "draft");

  // 2. Successful atomic multi-area promotion + snapshot activation
  const goodDrafts = [
    { resource: "media", id: mediaId, expected_revision: 0 },
    { resource: "settings", id: settingsId, expected_revision: 0 },
    { resource: "destinations", id: destSelectedId, expected_revision: 0 },
    { resource: "categories", id: catId, expected_revision: 0 },
    { resource: "articles", id: artId, expected_revision: 0 },
    { resource: "article_blocks", id: blockId, expected_revision: 0 },
  ];
  const pubRes = JSON.parse(
    sql(
      "SET ROLE service_role; " + publish(null, "snap-v1.json", "Publish V1", goodDrafts),
    ),
  );
  assert.equal(pubRes.promoted, 6);
  assert.equal(sql(`SELECT count(*) FROM public.snapshot_versions WHERE status = 'active';`), "1");
  assert.equal(sql(`SELECT state FROM cms_private.content_media WHERE id = ${literal(mediaId)};`), "published");
  assert.equal(sql(`SELECT count(*) FROM cms_private.content_destinations WHERE slug = 'zermatt' AND state = 'published';`), "1");
  assert.equal(sql(`SELECT count(*) FROM cms_private.content_articles WHERE slug = 'zermatt-guide' AND state = 'published';`), "1");
  assert.equal(sql(`SELECT count(*) FROM cms_private.content_article_blocks WHERE state = 'published' AND body = 'Glacier Express details.';`), "1");
  // Unselected draft remains in draft!
  assert.equal(sql(`SELECT state FROM cms_private.content_destinations WHERE id = ${literal(destUnselectedId)};`), "draft");

  // 3. Publish V2 without the optional draft list and rollback to V1.
  const pubRes2 = JSON.parse(
    sql(
      "SET ROLE service_role; " + publish(pubRes.new_snapshot_id, "snap-v2.json", "Publish V2"),
    ),
  );
  assert.ok(pubRes2.new_snapshot_id);
  const rbRes = JSON.parse(
    sql(
      "SET ROLE service_role; " + rollback(pubRes2.new_snapshot_id, pubRes.new_snapshot_id, "Restore V1"),
    ),
  );
  assert.equal(rbRes.restored_snapshot_id, pubRes.new_snapshot_id);
  assert.equal(sql(`SELECT snapshot_key FROM public.snapshot_versions WHERE status = 'active';`), "snap-v1.json");

  console.log("PASS P0 PostgreSQL: atomic multi-area draft promotion, rollback on stale failure, unselected draft isolation & snapshot rollback verified");

  // Stale UUID and stale NULL must both reject without changing rows, promoting drafts, or writing audits.
  const beforeStale = state();
  const staleDrafts = [{ resource: "destinations", id: destUnselectedId, expected_revision: 0 }];
  for (const statement of [
    publish(pubRes2.new_snapshot_id, "snap-stale.json", "Stale publish", staleDrafts),
    publish(null, "snap-stale-null.json", "Stale initial publish"),
    rollback(pubRes2.new_snapshot_id, pubRes2.new_snapshot_id, "Stale rollback"),
    unpublish(pubRes2.new_snapshot_id, "Stale unpublish"),
  ]) {
    assert.throws(() => sql("SET ROLE service_role; " + statement),
      (error) => /ERROR:\s+P0001: PUBLISH_CONFLICT: active snapshot changed/.test(error.stderr));
    assert.equal(state(), beforeStale);
  }
  assert.equal(sql(`SELECT state FROM cms_private.content_destinations WHERE id = ${literal(destUnselectedId)};`), "draft");
  console.log("PASS PostgreSQL: stale publish, rollback, unpublish and NULL expectation preserve snapshots, drafts and audits");

  // Both connections observe V1. The loser enters the RPC only after the winner
  // commits and releases lock 42, reproducing the gap after the application preflight.
  const beforeRace = activeId();
  const auditCountBefore = Number(sql("SELECT count(*) FROM public.cms_publish_audit;"));
  const first = session();
  const second = session();
  try {
    first.child.stdin.write("BEGIN; SET ROLE service_role; " +
      publish(beforeRace, "snap-winner.json", "Winning publish") + "\nSELECT 'WINNER_UNCOMMITTED';\n");
    await first.waitFor("WINNER_UNCOMMITTED");
    second.child.stdin.write("BEGIN ISOLATION LEVEL READ COMMITTED; SET ROLE service_role; " +
      "SELECT id FROM public.snapshot_versions WHERE status = 'active';\nSELECT 'PREFLIGHT_DONE';\n");
    assert.match(await second.waitFor("PREFLIGHT_DONE"), new RegExp(beforeRace));
    first.child.stdin.end("COMMIT;\n");
    assert.equal((await first.done).code, 0);
    const afterWinner = state();
    second.child.stdin.end(unpublish(beforeRace, "Losing unpublish") + "\nCOMMIT;\n");
    const loser = await second.done;
    assert.notEqual(loser.code, 0);
    assert.match(loser.err, /ERROR:\s+P0001: PUBLISH_CONFLICT: active snapshot changed/);
    assert.equal(state(), afterWinner);
    assert.equal(Number(sql("SELECT count(*) FROM public.cms_publish_audit;")), auditCountBefore + 1);
  } finally {
    for (const connection of [first, second]) {
      if (!connection.child.stdin.destroyed && !connection.child.stdin.writableEnded) {
        connection.child.stdin.end("ROLLBACK;\n");
      }
    }
    await Promise.all([first.done, second.done]);
  }
  const winnerId = activeId();
  assert.notEqual(winnerId, beforeRace);
  assert.equal(sql("SELECT snapshot_key FROM public.snapshot_versions WHERE status = 'active';"), "snap-winner.json");
  assert.equal(sql(`SELECT action, snapshot_id, previous_snapshot_id, actor_id FROM public.cms_publish_audit ORDER BY id DESC LIMIT 1;`),
    `publish|${winnerId}|${beforeRace}|${editorId}`);
  console.log("PASS PostgreSQL: overlapping requests see the same preflight UUID, only the winner commits and writes a success audit");

  const unpub = JSON.parse(sql("SET ROLE service_role; " + unpublish(winnerId, "Take offline")));
  assert.equal(unpub.unpublished_snapshot_id, winnerId);
  assert.equal(activeId(), "");
  assert.equal(sql(`SELECT status FROM public.snapshot_versions WHERE id = ${literal(winnerId)};`), "unpublished");
  assert.equal(sql("SELECT action, snapshot_id, previous_snapshot_id, actor_id FROM public.cms_publish_audit ORDER BY id DESC LIMIT 1;"),
    `unpublish|${winnerId}|${winnerId}|${editorId}`);
  const afterUnpublish = state();
  expectError("SET ROLE service_role; " + unpublish(null, "Already offline"), "P0008");
  assert.equal(state(), afterUnpublish);
  const restored = JSON.parse(sql("SET ROLE service_role; " + rollback(null, winnerId, "Restore unpublished")));
  assert.equal(restored.restored_snapshot_id, winnerId);
  assert.equal(restored.replaced_snapshot_id, null);
  assert.equal(activeId(), winnerId);
  assert.equal(sql("SELECT action, snapshot_id, previous_snapshot_id, actor_id FROM public.cms_publish_audit ORDER BY id DESC LIMIT 1;"),
    `rollback|${winnerId}||${editorId}`);
  console.log("PASS PostgreSQL: unpublish and rollback from no active snapshot preserve expected status and audit semantics");

  const signaturePairs = [
    ["publish_snapshot(uuid,text,text,bigint,integer,text,jsonb,jsonb)", "publish_snapshot(uuid,uuid,text,text,bigint,integer,text,jsonb,jsonb)"],
    ["rollback_snapshot(uuid,uuid,text)", "rollback_snapshot(uuid,uuid,uuid,text)"],
    ["unpublish_snapshot(uuid,text)", "unpublish_snapshot(uuid,uuid,text)"],
  ];
  for (const [oldSignature, newSignature] of signaturePairs) {
    assert.equal(sql(`SELECT to_regprocedure('cms.${oldSignature}') IS NULL;`), "t");
    const args = `'cms.${newSignature}'::regprocedure, 'EXECUTE'`;
    assert.equal(sql(`SELECT has_function_privilege('service_role', ${args}),
      has_function_privilege('anon', ${args}), has_function_privilege('authenticated', ${args}),
      EXISTS (SELECT 1 FROM aclexplode(proacl) WHERE grantee = 0 AND privilege_type = 'EXECUTE')
      FROM pg_proc WHERE oid = 'cms.${newSignature}'::regprocedure;`), "t|f|f|f");
  }
  console.log("PASS PostgreSQL: old RPC signatures removed and replacement ACLs remain service-role only for API callers");
} finally {
  if (started) run("pg_ctl", ["-D", data, "-m", "immediate", "stop"], { stdio: "ignore" });
  rmSync(directory, { recursive: true, force: true });
}
