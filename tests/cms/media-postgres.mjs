import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";

const quote = (value) => "'" + value.replaceAll("'", "''") + "'";
const media = (action, id = null, revision = null, values = null) =>
  "SELECT public.cms_media(" + [quote(action), id ? quote(id) : "NULL", revision ?? "NULL", values ? quote(JSON.stringify(values)) : "NULL"].join(", ") + ");";
const trusted = "SET ROLE service_role; SET request.jwt.claims = " + quote(JSON.stringify({ role: "service_role" })) + ";";
const server = (action, actor, id = null, revision = null, values = null, permit = null) =>
  "SELECT public.cms_media_server(" + [quote(action), quote(actor), id ? quote(id) : "NULL", revision ?? "NULL",
    values ? quote(JSON.stringify(values)) : "NULL", permit ? quote(permit) : "NULL"].join(", ") + ");";
const uuid = (n) => "e1000000-0000-4000-8000-" + String(n).padStart(12, "0");
const provider = (n) => ({
  cloud_name: "synthetic",
  public_id: "royal-castellane/" + uuid(n),
  url: "https://res.cloudinary.com/synthetic/image/upload/v23/royal-castellane/" + uuid(n) + ".png",
  asset_id: n.toString(16).padStart(32, "0"),
  alt: "Synthetic mangrove",
  filename: "cloud-fixture-" + n + ".png",
  format: "png", width: 20, height: 30, byte_size: 123,
});
const destination = (n, id) => ({
  position: 2, visible: true, slug: "media-lock-fixture-" + n, name: "Media lock fixture " + n, href: "/contact", featured: false, media_id: id,
});

export async function testMediaDatabase({ sql, as, expectError, sqlProcess, query, write, ids }) {
  const json = (source) => JSON.parse(sql(source));
  const initial = json(as("viewer") + media("list", null, null, { usage: "used" }));
  assert.ok(initial.length && initial.every((item) => item.state === "published" && item.used));
  for (const row of initial) {
    assert.equal(row.url, json(as("viewer") + query("media", "published", row.id))[0].url);
    assert.equal(row.byte_size, null);
  }
  for (const dbRole of ["anon", "service_role"]) expectError("SET ROLE " + dbRole + ";" + media("list"), "42501");
  expectError(as("super") + "SELECT * FROM cms_private.content_media_usage;", "42501");
  const run = (action, actor, ...args) => trusted + server(action, ids[actor], ...args);
  for (const actor of ["viewer", "editor", "super"]) {
    for (const action of ["budget", "register", "reserve", "finish"]) {
      expectError(as(actor) + media(action), "42501");
      expectError(as(actor, "password", "service_role") + server(action, ids[actor]), "42501");
    }
  }
  expectError(as("editor") + media("register", null, null, provider(1)).replace("public.", "cms_rpc_private."), "42501");
  expectError("SET ROLE anon;" + server("budget", ids.editor), "42501");
  expectError("SET ROLE service_role;" + server("budget", ids.editor), "42501");
  expectError(run("budget", "inactive"), "42501");
  expectError(run("budget", "viewer"), "42501");
  expectError(run("reserve", "editor"), "42501");
  expectError(run("register", "editor", null, null, provider(1)), "42501");
  const budgets = await Promise.all(Array.from({ length: 10 }, () => sqlProcess(run("budget", "editor"))));
  const permits = budgets.filter(({ code, out }) => code === 0 && typeof JSON.parse(out) === "string").map(({ out }) => JSON.parse(out));
  assert.equal(permits.length, 8);
  assert.equal(budgets.filter(({ code, out }) => code === 0 && JSON.parse(out) === false).length, 2);
  const superPermit = json(run("budget", "super"));
  expectError(run("register", "editor", null, null, provider(1), superPermit), "42501");
  expectError(run("register", "editor", null, null, { ...provider(1), url: "https://example.test/file.png" }, permits[0]), "22023");
  expectError(run("register", "editor", null, null, { ...provider(1), filename: "../foo" }, permits[0]), "23514");
  expectError(run("register", "editor", null, null, { ...provider(1), cloud_name: "s_nthetic" }, permits[0]), "22023");
  const { id } = json(run("register", "editor", null, null, provider(1), permits[0]));
  expectError(run("register", "editor", null, null, provider(2), permits[0]), "42501");
  sql("UPDATE cms_private.media_upload_permits SET expires_at = now() - interval '1 minute' WHERE id = " + quote(permits[2]));
  expectError(run("register", "editor", null, null, provider(2), permits[2]), "42501");
  assert.deepEqual(json(as("viewer") + media("list", id)), []);
  assert.deepEqual(json(as("viewer") + media("usage", id)), []);
  assert.equal(json(as("editor") + media("list", null, null, { q: "CLOUD-fixture-1", format: "png", usage: "unused" }))[0].id, id);
  assert.equal(json(as("editor") + media("list", null, null, { q: "mangrove", format: "png" }))[0].filename, "cloud-fixture-1.png");
  assert.deepEqual(json(as("editor") + media("list", id, null, { format: "jpg" })), []);
  assert.deepEqual(json(as("editor") + media("list", id, null, { offset: 1 })), []);
  expectError(as("viewer") + media("edit", id, 0, { alt: "New alt" }), "42501");
  expectError(as("editor") + media("reserve", id, 0), "42501");
  assert.equal(json(as("editor") + media("edit", id, 0, { alt: "Updated mangrove" })).revision, 1);
  assert.equal(json(as("editor") + media("list", id, null, { state: "draft" }))[0].id, id);
  assert.deepEqual(json(as("editor") + media("list", id, null, { state: "published" })), []);
  expectError(as("editor") + media("edit", id, 1, { focal_x: 30 }), "22023");
  expectError(as("editor") + media("edit", id, 1, { focal_x: 101, focal_y: 50 }), "22023");
  assert.equal(json(as("editor") + media("edit", id, 1, { focal_x: 35, focal_y: 65 })).revision, 2);
  const focalRow = json(as("editor") + media("list", id))[0];
  assert.equal(focalRow.focal_x, 35);
  assert.equal(focalRow.focal_y, 65);
  assert.equal(json(as("editor") + media("edit", id, 2, { focal_x: null, focal_y: null })).revision, 3);
  const clearedRow = json(as("editor") + media("list", id))[0];
  assert.equal(clearedRow.focal_x, null);
  assert.equal(clearedRow.focal_y, null);
  expectError(run("reserve", "super", id, 0), "40001");
  expectError(run("finish", "super", id, 3), "40001");
  expectError(run("reserve", "super", initial[0].id, 0), "40001");
  expectError(as("super") + "SELECT public.cms_content_delete('media'," + quote(id) + ",1);", "42501");
  const original = json(as("editor") + query("media", "draft", id))[0];
  expectError(as("editor") + write("media", {
    asset_key: original.asset_key, url: "/assets/images/substitute.png", alt: original.alt,
    width: 20, height: 30, visible: true, position: 0,
  }, id, 1), "42501");

  const writer = sqlProcess("BEGIN;" + as("editor") + write("destinations", destination(1, id)) + "SELECT pg_sleep(1.3); COMMIT;");
  const stopped = await Promise.race([writer.then(() => true), delay(300, false)]);
  if (stopped) assert.fail("Reference transaction exited early: " + (await writer).err);
  const rejected = await sqlProcess(run("reserve", "super", id, 3));
  assert.match(rejected.err, /ERROR:\s+23503/);
  assert.equal((await writer).code, 0);
  const usage = json(as("editor") + media("usage", id));
  assert.equal(usage[0].label, "Media lock fixture 1");
  assert.equal(json(as("editor") + media("list", id, null, { usage: "used" }))[0].used, true);

  expectError(as("editor") + write("media", { asset_key: "forged" }), "42501");
  const unused = json(run("register", "editor", null, null, provider(2), permits[1])).id;
  const reserve = sqlProcess("BEGIN;" + run("reserve", "super", unused, 0) + "SELECT pg_sleep(1.3); COMMIT;");
  if (await Promise.race([reserve.then(() => true), delay(300, false)])) {
    assert.fail("Reservation transaction exited early: " + (await reserve).err);
  }
  const blocked = await sqlProcess(as("editor") + write("destinations", destination(2, unused)));
  assert.match(blocked.err, /ERROR:\s+23503/);
  assert.equal((await reserve).code, 0);
  assert.deepEqual(json(as("editor") + query("media", "draft", unused)), []);
  assert.equal(json(as("super") + media("list", unused))[0].deleting, true);
  assert.equal(json(run("reserve", "super", unused, 1)).revision, 1);
  expectError(as("super") + media("finish", unused, 1), "42501");
  expectError(run("finish", "editor", unused, 1), "42501");
  assert.equal(json(run("finish", "super", unused, 1)).deleted, true);
  assert.deepEqual(json(as("super") + media("list", unused)), []);
  console.log("PASS media baseline, ACLs, search and filters, revision checks, usage, and concurrent reference/deletion in both orders");
}
