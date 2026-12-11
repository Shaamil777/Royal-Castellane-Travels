import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";
import { actorId, targetId, testAuth } from "./test-auth.mjs";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && context.parentURL) {
      const source = new URL(specifier + ".ts", context.parentURL);
      if (existsSync(source)) return nextResolve(source.href, context);
    }
    return nextResolve(specifier, context);
  },
});
const { createEnquiryLimiter, receiveEnquiry } = await import("../../lib/cms/enquiry-intake.ts");
const { submitEnquiryToDatabase } = await import("../../lib/cms/enquiry-submit.ts");
const { createEnquiryRepository, parseEnquiryFilters } = await import("../../lib/cms/enquiries.ts");
const { searchEnquiries, manageEnquiry } = await import("../../lib/cms/enquiry-admin-http.ts");
const { safeAdminPath } = await import("../../lib/cms/request-security.ts");

const origin = "http://127.0.0.1:3000";
const submission = {
  requestId: actorId, name: "  Fixture   Traveler  ", phone: "+91 (1234) 567890", email: "test@example.test",
  destination: " Kerala ", travelDate: "2030-01-02", travellers: "2",
  message: " Example\r\nmessage ", source: "homepage-booking", website: "",
};
const contact = (value, { from = origin, type = "application/json", ...headers } = {}) =>
  new Request(origin + "/api/enquiry", {
    method: "POST", headers: { Origin: from, "Content-Type": type, ...headers },
    body: typeof value === "string" ? value : JSON.stringify(value),
  });
function intake(submit, options = {}) {
  return { origin, submit, allow: () => true, ...options };
}

test("intake normalizes every field and acknowledges only a persisted or deduplicated write", async () => {
  const seen = [];
  const response = await receiveEnquiry(contact(submission), intake(async (input) => {
    seen.push(input);
    return "accepted";
  }));
  assert.equal(response.status, 201);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await response.json(), { ok: true });
  assert.deepEqual(seen, [{
    requestId: actorId, name: "Fixture Traveler", phone: "+911234567890", email: "test@example.test",
    destination: "Kerala", travelDate: "2030-01-02", travellers: 2, message: "Example\nmessage", source: "homepage-booking",
  }]);
  for (const [result, status] of [["limited", 429], ["conflict", 409], ["invalid", 400], ["unavailable", 503]]) {
    const failed = await receiveEnquiry(contact(submission), intake(async () => result));
    assert.equal(failed.status, status);
    assert.equal(Object.hasOwn(await failed.json(), "ok"), false);
  }
  const failed = await receiveEnquiry(contact(submission), intake(async () => { throw new Error("private details"); }));
  assert.deepEqual(await failed.json(), { error: "Service unavailable" });
});

test("intake rejects bad origins, unsupported media types, oversize bodies, bots, and invalid fields before the database", async () => {
  const deps = intake(() => assert.fail("Rejected request reached database"));
  assert.equal((await receiveEnquiry(contact(submission, { from: "null" }), deps)).status, 403);
  assert.equal((await receiveEnquiry(contact(submission, { from: "https://other.example" }), deps)).status, 403);
  assert.equal((await receiveEnquiry(contact(submission, { type: "application/x-www-form-urlencoded" }), deps)).status, 415);
  assert.equal((await receiveEnquiry(contact("x".repeat(8200)), deps)).status, 413);
  assert.equal((await receiveEnquiry(contact(submission, { "Content-Length": "9000" }), deps)).status, 413);
  assert.equal((await receiveEnquiry(contact("{bad"), deps)).status, 400);
  for (const patch of [
    { website: "automated" }, { name: "" }, { name: "x".repeat(101) }, { phone: "broken" }, { email: "x@example" },
    { source: "/arbitrary" }, { destination: "x".repeat(121) }, { travelDate: "1999-12-31" }, { travelDate: "2027-02-29" },
    { travellers: "1e1" }, { travellers: "51" }, { message: "x".repeat(1001) },
    { message: "bad\0" }, { status: "archived" }, { requestId: "invalid" },
  ]) {
    assert.equal((await receiveEnquiry(contact({ ...submission, ...patch }), deps)).status, 400);
  }
});

test("request limiter enforces both budgets and ignores user-supplied IPs off Vercel", async () => {
  let time = 0;
  const allow = createEnquiryLimiter(() => time);
  for (let count = 0; count < 12; count++) assert.equal(allow("192.0.2.2"), true);
  assert.equal(allow("192.0.2.2"), false);
  for (let count = 0; count < 168; count++) assert.equal(allow(null), true);
  assert.equal(allow(null), false);
  time += 60000;
  assert.equal(allow("192.0.2.2"), true);
  const addresses = [];
  const options = { allow: (address) => { addresses.push(address); return false; } };
  const request = () => contact(submission, { "x-vercel-forwarded-for": "192.0.2.5" });
  await receiveEnquiry(request(), intake(async () => "accepted", options));
  await receiveEnquiry(request(), intake(async () => "accepted", { ...options, trustVercel: true }));
  assert.deepEqual(addresses, [null, "192.0.2.5"]);
});

const testEncKey = Buffer.alloc(32, 0x11).toString("base64");
const testHmacKey = Buffer.alloc(32, 0x22).toString("base64");
const testCryptoEnv = {
  CMS_ENQUIRY_ENCRYPTION_KEYS: JSON.stringify({ k1: testEncKey }),
  CMS_ENQUIRY_ACTIVE_KEY_ID: "k1",
  CMS_ENQUIRY_HMAC_KEYS: JSON.stringify({ h1: testHmacKey }),
  CMS_ENQUIRY_ACTIVE_HMAC_KEY_ID: "h1",
};

test("enquiry transport sends encrypted payload and keyed HMACs with secret API key and rejects redirects", async (t) => {
  const developmentOrigin = "https://ppiamjxkzgqrwjppuktt.supabase.co";
  const fixture = {
    CMS_ORIGIN: origin,
    CMS_SUPABASE_URL: developmentOrigin,
    CMS_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture_only",
    CMS_ENQUIRY_SERVICE_KEY: "sb_secret_fixture_only",
    ...testCryptoEnv,
  };
  const previous = Object.fromEntries(Object.keys(fixture).map((name) => [name, process.env[name]]));
  t.after(() => {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  Object.assign(process.env, fixture);

  const input = {
    requestId: actorId, name: "Fixture Traveler", phone: "+911234567890", email: null,
    destination: null, travelDate: null, travellers: null, message: null, source: "contact",
  };
  let response = Response.json("accepted");
  let expectedRequestId = input.requestId;
  const mock = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url.href, developmentOrigin + "/rest/v1/rpc/cms_enquiry_submit_v2");
    assert.equal(init.method, "POST");
    assert.equal(init.redirect, "error");
    assert.equal(init.cache, "no-store");
    const headers = new Headers(init.headers);
    assert.equal(headers.get("apikey"), fixture.CMS_ENQUIRY_SERVICE_KEY);
    assert.equal(headers.has("authorization"), false);
    const parsed = JSON.parse(init.body);
    assert.equal(parsed.p_request_id, expectedRequestId);
    assert.equal(parsed.p_name, undefined);
    assert.equal(parsed.p_phone, undefined);
    assert.equal(parsed.p_pii_key_id, "k1");
    assert.equal(parsed.p_hmac_key_id, "h1");
    assert.match(parsed.p_fingerprint_hmac, /^[a-f0-9]{64}$/);
    assert.match(parsed.p_phone_hmac, /^[a-f0-9]{64}$/);
    return response;
  });

  assert.equal(await submitEnquiryToDatabase(input), "accepted");
  process.env.CMS_SUPABASE_URL = developmentOrigin + "/";
  response = Response.redirect("https://other-project.supabase.co/rpc", 307);
  assert.equal(await submitEnquiryToDatabase(input), "unavailable");
  assert.equal(mock.mock.callCount(), 2);

  for (const url of [
    "https://169.254.169.254",
    "https://10.0.0.1",
    "https://ppiamjxkzgqrwjppuktt.supabase.co@other-project.supabase.co",
    developmentOrigin.replace("https:", "http:"),
    developmentOrigin + ":444",
    developmentOrigin + "/rest/v1",
    developmentOrigin + "?unexpected=1",
    "not a URL",
  ]) {
    process.env.CMS_SUPABASE_URL = url;
    assert.equal(await submitEnquiryToDatabase(input), "unavailable", url);
  }
  delete process.env.CMS_SUPABASE_URL;
  assert.equal(await submitEnquiryToDatabase(input), "unavailable");

  process.env.CMS_SUPABASE_URL = developmentOrigin;
  const legacyJwt = "header." + Buffer.from('{"role":"service_role"}').toString("base64url") + ".signature";
  for (const key of ["sb_secret_", "sb_secret_fixture\n", "sb_secret_fixture.bad", fixture.CMS_SUPABASE_PUBLISHABLE_KEY, legacyJwt]) {
    process.env.CMS_ENQUIRY_SERVICE_KEY = key;
    assert.equal(await submitEnquiryToDatabase(input), "unavailable");
  }
  delete process.env.CMS_ENQUIRY_SERVICE_KEY;
  assert.equal(await submitEnquiryToDatabase(input), "unavailable");
  process.env.CMS_ENQUIRY_SERVICE_KEY = fixture.CMS_ENQUIRY_SERVICE_KEY;
  delete process.env.CMS_ORIGIN;
  assert.equal(await submitEnquiryToDatabase(input), "unavailable");
  assert.equal(mock.mock.callCount(), 2);

  process.env.CMS_ORIGIN = origin;
  const past = { ...submission, travelDate: "2026-01-02" };
  response = Response.json("accepted");
  const replay = await receiveEnquiry(contact(past), intake(submitEnquiryToDatabase));
  assert.equal(replay.status, 201);
  assert.equal(JSON.parse(mock.mock.calls.at(-1).arguments[1].body).p_pii_ciphertext.v, 1);
  assert.deepEqual(await replay.json(), { ok: true });

  expectedRequestId = targetId;
  response = Response.json({ code: "22023", message: "Invalid travel date" }, { status: 400 });
  const rejected = await receiveEnquiry(contact({ ...past, requestId: targetId }), intake(submitEnquiryToDatabase));
  assert.equal(rejected.status, 400);
  assert.deepEqual(await rejected.json(), { error: "Invalid enquiry" });

  expectedRequestId = input.requestId;
  response = Response.json({ code: "23505", message: "Enquiry request changed" }, { status: 409 });
  const conflict = await receiveEnquiry(contact({ ...past, message: "Changed payload" }), intake(submitEnquiryToDatabase));
  assert.equal(conflict.status, 409);
  assert.deepEqual(await conflict.json(), { error: "Enquiry changed. Please resubmit." });
});

const admin = (body, from = origin) => new Request(origin + "/api/admin/enquiries", {
  method: "POST", headers: { Origin: from }, body: new URLSearchParams(body),
});
const profile = (role, is_active = true) => testAuth({ profile: { id: actorId, display_name: "Fixture", role, is_active } });
const summary = {
  id: targetId, name: "Fixture Traveler", phone: "+911234567890", destination: null,
  status: "new", source: "contact", received_at: "2026-12-05T10:00:00Z",
};

test("admin route denies viewers, inactive sessions and foreign origins without touching the enquiry RPC", async () => {
  const rpc = () => assert.fail("Unauthorized request reached the enquiry RPC");
  for (const access of [profile("viewer"), profile("editor", false), testAuth({ token: null })]) {
    const enquiries = createEnquiryRepository(access, rpc);
    const response = await searchEnquiries(admin({ search: "Fixture" }), { origin, enquiries });
    assert.ok([401, 403].includes(response.status));
    const mutation = await manageEnquiry(admin({ operation: "status", status: "read", revision: "0" }), targetId, { origin, enquiries });
    assert.ok(mutation.headers.get("location")?.includes("/admin/"));
  }
  const enquiries = createEnquiryRepository(profile("editor"), rpc);
  assert.equal((await searchEnquiries(admin({}, "null"), { origin, enquiries })).status, 403);
  assert.equal((await manageEnquiry(admin({}, "https://foreign.example"), targetId, { origin, enquiries })).status, 403);
});

test("admin filters, pagination, redaction and mutation attribution use a verified session", async (t) => {
  const prevCrypto = Object.fromEntries(Object.keys(testCryptoEnv).map((k) => [k, process.env[k]]));
  t.after(() => {
    for (const [k, v] of Object.entries(prevCrypto)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });
  Object.assign(process.env, testCryptoEnv);

  const calls = [];
  const rows = Array.from({ length: 21 }, () => ({ ...summary, unexpected: "private" }));
  const enquiries = createEnquiryRepository(profile("editor"), async (name, args) => {
    calls.push({ name, args });
    return { data: name === "cms_enquiry_list_v2" ? rows : "saved", error: null };
  });
  assert.equal(parseEnquiryFilters(new URLSearchParams("from=2026-12-10&to=2026-12-03")), null);
  assert.equal(parseEnquiryFilters(new URLSearchParams("page=2&page=4")), null);
  const response = await searchEnquiries(admin({ search: " Fixture ", page: "1", status: "new" }), { origin, enquiries });
  const results = await response.json();
  assert.ok(results.more);
  assert.equal(results.entries.length, 20);
  assert.equal(Object.hasOwn(results.entries[0], "unexpected"), false);
  assert.match(results.entries[0].phone, /^\+91 \*+7890$/);
  assert.deepEqual(calls[0], {
    name: "cms_enquiry_list_v2",
    args: { p_status: "new", p_from: null, p_to: null, p_phone_hmacs: null, p_email_hmacs: null, p_page: 1, p_limit: 100 },
  });
  const onSave = await manageEnquiry(admin({ operation: "status", revision: "0", status: "archived" }), targetId, { origin, enquiries });
  assert.equal(onSave.status, 303);
  assert.match(onSave.headers.get("location"), /saved=status$/);
  const note = await manageEnquiry(admin({ operation: "note", requestId: actorId, body: " Supplied note " }), targetId, { origin, enquiries });
  assert.match(note.headers.get("location"), /saved=note$/);
  assert.equal(calls[2].name, "cms_enquiry_note_v2");
  assert.equal(calls[2].args.p_body_key_id, "k1");
  assert.equal(calls[2].args.p_body, undefined);
  const forged = await manageEnquiry(admin({ operation: "note", body: "Test", requestId: actorId, actor: actorId }), targetId, { origin, enquiries });
  assert.match(forged.headers.get("location"), /error=invalid$/);
  assert.equal(calls.length, 3);
  const unicode = "\u0915".repeat(2000);
  const hindi = await manageEnquiry(admin({ operation: "note", requestId: targetId, body: unicode }), targetId, { origin, enquiries });
  assert.match(hindi.headers.get("location"), /saved=note$/);
  assert.equal(calls[3].args.p_body_ciphertext.v, 1);
  assert.equal(safeAdminPath("/admin/enquiries/" + targetId), "/admin/enquiries/" + targetId);
  assert.equal(safeAdminPath("/admin/enquiries/../anything"), "/admin");
});
