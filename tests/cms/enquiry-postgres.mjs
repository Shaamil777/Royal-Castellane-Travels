import assert from "node:assert/strict";

export async function testEnquiryDatabase({ sql, as, expectError, sqlProcess, ids }) {
  const quote = (text) => "'" + text.replaceAll("'", "''") + "'";
  const key = (n) => "e0000000-0000-4000-8000-" + String(n).padStart(12, "0");
  const service = "SET ROLE service_role;";
  const countEnquiries = () => sql("SELECT count(*) FROM cms_private.enquiries WHERE request_id <> " + quote(key(0)) + ";");
  const submit = (n, name = "Fixture Traveler", phone = "+919123456789", message = "Travel planning") =>
    "SELECT public.cms_enquiry_submit(" + [key(n), name, phone, "fixture@example.test", "Kerala"].map(quote).join(",") +
    ", NULL, 3, " + quote(message) + ", 'homepage-booking');";
  const list = (search = null, status = null, from = null, to = null, page = 1) =>
    "SELECT public.cms_enquiry_list(" +
    [status, from, to, search].map((value) => value === null ? "NULL" : quote(value)).concat(page).join(",") + ");";
  const detail = (id) => "SELECT public.cms_enquiry_detail(" + quote(id) + ",1);";
  const setStatus = (id, revision, status) =>
    "SELECT public.cms_enquiry_status(" + [quote(id), revision, quote(status)].join(",") + ");";
  const note = (id, message, request = 40) =>
    "SELECT public.cms_enquiry_note(" + [id, message, key(request)].map(quote).join(",") + ");";

  assert.equal(sql("SELECT count(*) FROM pg_tables WHERE schemaname = 'cms_private' AND tablename IN " +
    "('enquiries','enquiry_notes','enquiry_status_history','enquiry_requests') AND rowsecurity;"), "4");
  for (const dbRole of ["anon", "authenticated", "service_role"]) {
    assert.equal(sql("SELECT count(*) FROM pg_class AS c JOIN pg_namespace AS n ON n.oid = c.relnamespace " +
      "WHERE n.nspname = 'cms_private' AND c.relname IN ('enquiries','enquiry_notes','enquiry_status_history','enquiry_requests') " +
      "AND has_table_privilege(" + quote(dbRole) + ", c.oid, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER');"), "0");
  }
  expectError("SET ROLE anon;" + submit(1), "42501");
  expectError(as("super") + submit(1), "42501");
  expectError("SET ROLE anon;" + list(), "42501");
  expectError(service + list(), "42501");
  for (const actor of ["viewer", "inactive", "unassigned"]) expectError(as(actor) + list(), "42501");
  expectError(as("editor", "otp") + list(), "42501");
  expectError(as("super") + "SELECT * FROM cms_private.enquiries;", "42501");
  expectError(as("viewer") + "SELECT cms_rpc_private.cms_enquiry_list(NULL,NULL,NULL,NULL,1);", "42501");

  assert.equal(sql("SELECT count(*) FROM cms_private.enquiry_requests AS r " +
    "JOIN cms_private.enquiries AS e ON e.id = r.enquiry_id AND e.request_id = r.request_id " +
    "WHERE r.request_id = " + quote(key(0)) + ";"), "1");
  expectError(service + submit(0, "Changed pre-upgrade fixture"), "23505");

  const duplicate = await Promise.all([
    sqlProcess(service + submit(1)), sqlProcess(service + submit(2)), sqlProcess(service + submit(1)),
  ]);
  for (const result of duplicate) {
    assert.equal(result.code, 0, result.err);
    assert.equal(JSON.parse(result.out), "accepted");
  }
  assert.equal(countEnquiries(), "1");
  const entries = JSON.parse(sql(as("editor") + list("fixture@example.test")));
  assert.equal(entries.length, 1);
  const entry = entries[0];
  assert.equal(sql("SELECT count(*) FROM cms_private.enquiry_requests WHERE enquiry_id = " + quote(entry.id) + ";"), "2");
  assert.equal(entry.status, "new");
  assert.equal(entry.source, "homepage-booking");
  assert.equal(Object.hasOwn(entry, "message"), false);
  assert.equal(Object.hasOwn(entry, "email"), false);
  assert.equal(JSON.parse(sql(as("super") + detail(entry.id))).enquiry.email, "fixture@example.test");
  assert.equal(JSON.parse(sql(as("editor") + list("%"))).length, 0);
  assert.equal(JSON.parse(sql(as("editor") + list("0912-345"))).length, 0);
  assert.equal(JSON.parse(sql(as("editor") + list("9123-456"))).length, 1);
  const today = sql("SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date;");
  assert.equal(JSON.parse(sql(as("editor") + list("Fixture Traveler", "new", today, today))).length, 1);
  assert.equal(JSON.parse(sql(as("editor") + list(null, "archived", today, today))).length, 0);
  assert.equal(JSON.parse(sql(as("editor") + list(null, null, null, "2001-01-01"))).length, 0);
  assert.equal(JSON.parse(sql(as("editor") + list(null, null, null, null, 2))).length, 0);

  const originalKey = sql("SELECT request_id FROM cms_private.enquiries WHERE id = " + quote(entry.id) + ";");
  expectError(service + submit(originalKey === key(1) ? 1 : 2, "Changed name"), "23505");
  expectError(service + submit(3, "Bad phone", "not a phone"), "23514");
  for (let index = 4; index <= 7; index++) {
    assert.equal(JSON.parse(sql(service + submit(index, "Different traveler " + index))), "accepted");
  }
  assert.equal(JSON.parse(sql(service + submit(8, "Limited traveler", "919123456789"))), "limited");
  assert.equal(countEnquiries(), "5");
  assert.equal(sql("SELECT count(*) FROM cms_private.enquiry_requests WHERE request_id IN (" +
    [key(3), key(8)].map(quote).join(",") + ");"), "0");

  expectError(as("viewer") + setStatus(entry.id, 0, "read"), "42501");
  expectError(as("viewer") + note(entry.id, "Forbidden"), "42501");
  expectError(as("editor") + setStatus(entry.id, 0, "invalid"), "22023");
  expectError("UPDATE cms_private.enquiries SET name = 'Not permitted' WHERE id = " + quote(entry.id) + ";", "23514");
  const updates = await Promise.all([
    sqlProcess(as("editor") + setStatus(entry.id, 0, "read")),
    sqlProcess(as("super") + setStatus(entry.id, 0, "handled")),
  ]);
  assert.equal(updates.filter((result) => result.code === 0).length, 1);
  assert.match(updates.find((result) => result.code !== 0).err, /ERROR:\s+40001/);
  sql(as("super") + setStatus(entry.id, 1, "archived"));
  const notes = await Promise.all([
    sqlProcess(as("editor") + note(entry.id, "Called the traveler")),
    sqlProcess(as("editor") + note(entry.id, "Called the traveler")),
  ]);
  for (const result of notes) {
    assert.equal(result.code, 0, result.err);
    assert.equal(JSON.parse(result.out), "saved");
  }
  expectError(as("editor") + note(entry.id, "Different message"), "23505");
  const archived = JSON.parse(sql(as("editor") + detail(entry.id)));
  assert.equal(archived.enquiry.status, "archived");
  assert.equal(archived.enquiry.name, "Fixture Traveler");
  assert.equal(Object.hasOwn(archived.enquiry, "fingerprint"), false);
  assert.equal(archived.history.length, 2);
  assert.equal(archived.history[0].actor_name, "super");
  assert.equal(archived.notes.length, 1);
  assert.equal(archived.notes[0].actor_name, "editor");
  assert.equal(sql("SELECT actor_id FROM cms_private.enquiry_notes;"), ids.editor);

  // Advance the fixture past the window without waiting or leaving its trigger disabled.
  sql("BEGIN; ALTER TABLE cms_private.enquiries DISABLE TRIGGER enquiry_immutable_submission;" +
    "UPDATE cms_private.enquiries SET received_at = clock_timestamp() - interval '61 minutes' WHERE id = " + quote(entry.id) + ";" +
    "ALTER TABLE cms_private.enquiries ENABLE TRIGGER enquiry_immutable_submission; COMMIT;");
  for (const request of [1, 2]) assert.equal(JSON.parse(sql(service + submit(request))), "accepted");
  expectError(service + submit(originalKey === key(1) ? 1 : 2, "Changed name"), "23505");
  assert.equal(countEnquiries(), "5");

  // A fresh request ID can still start a new enquiry after the fingerprint window.
  assert.equal(JSON.parse(sql(service + submit(9))), "accepted");
  assert.equal(sql("SELECT count(DISTINCT enquiry_id) FROM cms_private.enquiry_requests WHERE request_id IN (" +
    [key(1), key(2), key(9)].map(quote).join(",") + ");"), "2");

  const rolledBack = submit(12, "Rollback fixture", "+12025550103");
  sql("BEGIN;" + service + rolledBack + "ROLLBACK;");
  assert.equal(sql("SELECT count(*) FROM cms_private.enquiry_requests WHERE request_id = " + quote(key(12)) + ";"), "0");
  assert.equal(sql("SELECT count(*) FROM cms_private.enquiries WHERE request_id = " + quote(key(12)) + ";"), "0");
  for (let attempt = 0; attempt < 2; attempt++) assert.equal(JSON.parse(sql(service + rolledBack)), "accepted");
  assert.equal(sql("SELECT count(*) FROM cms_private.enquiries WHERE request_id = " + quote(key(12)) + ";"), "1");

  // Represent an accepted request from before its travel date without changing the database clock.
  const pastDate = quote(sql("SELECT (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date - 1;")) + "::date";
  const pastPayload = "'Date replay fixture', '+12025550101', NULL, NULL, " + pastDate + ", NULL, NULL, 'contact'";
  sql("WITH original AS (INSERT INTO cms_private.enquiries " +
    "(request_id, fingerprint, name, phone, email, destination, travel_date, travellers, message, source) VALUES (" +
    quote(key(13)) + ", sha256(convert_to(jsonb_build_array(" + pastPayload + ")::text, 'UTF8')), " + pastPayload +
    ") RETURNING request_id, id) INSERT INTO cms_private.enquiry_requests (request_id, enquiry_id) SELECT request_id, id FROM original;");
  const submitPast = (n, payload = pastPayload) => service + "SELECT public.cms_enquiry_submit(" + quote(key(n)) + ", " + payload + ");";
  assert.equal(JSON.parse(sql(submitPast(13))), "accepted");
  expectError(submitPast(14), "22023");
  expectError(submitPast(13, pastPayload.replace("Date replay fixture", "Changed date replay fixture")), "23505");
  assert.equal(sql("SELECT count(*) FROM cms_private.enquiry_requests WHERE request_id IN (" +
    [key(13), key(14)].map(quote).join(",") + ");"), "1");
  console.log("PASS enquiry intake, migration backfill, durable replay, rate limits, role ACLs, immutable data, search, archive, and audit attribution");
}
