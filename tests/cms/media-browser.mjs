import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseWrite } from "../../lib/cms/content-validation.ts";
import { setTimeout as sleep } from "node:timers/promises";

const root = resolve(process.argv[2] ?? ".");
const safeEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(CMS_|SUPABASE|CLOUDINARY_|NEXT_PUBLIC_|VERCEL|NODE_OPTIONS|PORT$)/i.test(key)));
const profiles = ["editor", "super_admin", "viewer"].map((role) => ({
  id: randomUUID(), role, is_active: true, display_name: "Fixture " + role, revision: 0,
}));
const sessions = new Map();
const rateLimitBuckets = new Map();
const tables = new Map();
const rows = (resource) => {
  if (!tables.has(resource)) tables.set(resource, []);
  return tables.get(resource);
};
const mediaId = randomUUID();
const categoryId = randomUUID();
const articleId = randomUUID();
const imageURL = "/assets/images/royal-castellane/logo-640.webp";
const date = "2026-12-05T00:00:00Z";
function seed(resource, fields, id, state) {
  const values = parseWrite(resource, { position: 0, visible: true, ...fields });
  assert.ok(values, resource);
  rows(resource).push({ ...values, id, state, revision: 0, created_at: date, updated_at: date });
}
seed("media", { asset_key: "fixture-cover", url: imageURL, alt: "Fixture cover image", width: 640, height: 253 }, mediaId, "published");
seed("categories", { slug: "fixture", label: "Fixture category" }, categoryId, "published");
seed("articles", { slug: "fixture-article", title: "Fixture Blog", excerpt: "Fixture excerpt",
  category_id: categoryId, featured: false, featured_media_id: mediaId }, articleId, "draft");
const mediaItem = { id: mediaId, state: "published", revision: 0, url: imageURL, alt: "Fixture cover image",
  width: 640, height: 253, created_at: date, filename: "logo-640.webp", format: "webp", byte_size: null, deleting: false, used: true };
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const password = "temporary-local-fixture";
const upstream = createServer(async (req, res) => {
  const path = new URL(req.url, "http://127.0.0.1").pathname;
  const reply = (status, data) => {
    res.writeHead(status, { "Content-Type": "application/json", "X-Supabase-Api-Version": "2024-01-01" });
    res.end(data === undefined ? undefined : JSON.stringify(data));
  };
  try {
    if (path === "/auth/v1/token") {
      const data = await new Response(req).json();
      const profile = profiles.find(({ role }) => data.email === role + "@example.test");
      if (!profile || data.password !== password) return reply(400, { code: "invalid_credentials" });
      const user = { id: profile.id, email: data.email, role: "authenticated", aud: "authenticated", app_metadata: { provider: "email" }, user_metadata: {} };
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const text = encode({ alg: "HS256", typ: "JWT" }) + "." + encode({
        sub: profile.id, exp, role: "authenticated", aud: "authenticated", aal: "aal2", amr: [{ method: "password" }],
      });
      const access = text + "." + createHmac("sha256", "loopback-only-editor-fixture").update(text).digest("base64url");
      sessions.set(access, { profile, user });
      return reply(200, { user, access_token: access, refresh_token: randomUUID(), expires_at: exp, expires_in: 3600, token_type: "bearer" });
    }
    if (req.method === "POST" && path === "/rest/v1/rpc/cms_rate_limit_check") {
      const args = await new Response(req).json();
      const bucketKey = `${args.p_scope}:${args.p_key_hash}`;
      const hits = (rateLimitBuckets.get(bucketKey) ?? 0) + 1;
      rateLimitBuckets.set(bucketKey, hits);
      return reply(200, {
        allowed: hits <= Number(args.p_max_hits ?? 1),
        hits,
        retry_after_seconds: Number(args.p_window_seconds ?? 60),
      });
    }
    if (req.method === "POST" && path === "/rest/v1/rpc/cms_security_audit_event") {
      return reply(204);
    }
    const session = sessions.get(req.headers.authorization?.replace(/^Bearer /, ""));
    if (!session) return reply(401, { code: "bad_jwt" });
    if (path === "/auth/v1/user") return reply(200, session.user);
    if (path === "/rest/v1/admin_profiles") return reply(200, [session.profile]);
    if (path.endsWith("/cms_enquiry_unread_count")) return reply(200, { unread_enquiries: 0, unread_notifications: 0 });
    if (path.endsWith("/cms_enquiry_list")) return reply(200, []);
    if (path.endsWith("/cms_media")) {
      const data = await new Response(req).json();
      if (data.p_action === "usage") return reply(200, [{ record_id: articleId, resource: "articles",
        state: "published", slot: "featured_media_id", label: "Fixture article using image" }]);
      const filters = data.p_values ?? {};
      const matches = !filters.q || /fixture|logo/.test(filters.q);
      return reply(200, matches ? [mediaItem] : []);
    }
    if (path.endsWith("/cms_content_list")) {
      const data = await new Response(req).json();
      if (data.p_state === "draft" && session.profile.role === "viewer") return reply(403, { code: "42501" });
      return reply(200, rows(data.p_resource).filter((row) => row.state === data.p_state && (!data.p_id || row.id === data.p_id))
        .sort((a, b) => a.position - b.position).slice(data.p_offset, data.p_offset + data.p_limit));
    }
    if (path.endsWith("/cms_content_save")) {
      if (session.profile.role === "viewer") return reply(403, { code: "42501" });
      const data = await new Response(req).json();
      const current = rows(data.p_resource).find(({ id }) => id === data.p_id);
      if (data.p_id) {
        if (current?.revision !== data.p_expected_revision) return reply(409, { code: "40001" });
        Object.assign(current, data.p_values, { revision: current.revision + 1, updated_at: new Date().toISOString() });
        return reply(200, current);
      }
      const row = { ...data.p_values, id: randomUUID(), state: "draft", revision: 0,
        created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
      rows(data.p_resource).push(row);
      return reply(200, row);
    }
    return reply(404, { code: "fixture_missing" });
  } catch {
    return reply(500, { code: "fixture_error" });
  }
});
const bind = (server) => new Promise((ok, fail) => server.once("error", fail).listen(0, "127.0.0.1", ok));
const close = (server) => new Promise((ok) => server.close(ok));
await bind(upstream);
const reserve = createServer();
await bind(reserve);
const origin = "http://127.0.0.1:" + reserve.address().port;
await close(reserve);
const next = spawn(process.execPath, [join(root, "node_modules", "next", "dist", "bin", "next"),
  "start", "--hostname", "127.0.0.1", "--port", new URL(origin).port], {
  cwd: root, windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
  env: { ...safeEnv, NEXT_TELEMETRY_DISABLED: "1", CMS_ORIGIN: origin,
    CMS_SUPABASE_URL: "http://127.0.0.1:" + upstream.address().port, CMS_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_editor_fixture",
    CMS_ADMIN_SERVICE_KEY: "sb_secret_media_browser_fixture_key",
    CMS_RATE_LIMIT_HMAC_SECRET: "media-browser-rate-limit-hmac-secret-fixture",
    CLOUDINARY_CLOUD_NAME: "",
    CLOUDINARY_API_KEY: "",
    CLOUDINARY_API_SECRET: "",
    CLOUDINARY_URL: "" },
});
let output = "";
next.stdout.on("data", (value) => { output += value; });
next.stderr.on("data", (value) => { output += value; });
let chrome;
let client;
let send;
const browserProfile = mkdtempSync(join(tmpdir(), "rc-media-chrome-"));
async function until(fn, label, timeout = 15000) {
  const stop = Date.now() + timeout;
  while (Date.now() < stop) {
    const value = await fn().catch(() => null);
    if (value) return value;
    await sleep(70);
  }
  throw new Error(label);
}

try {
  await until(async () => (await fetch(origin + "/admin/login")).ok, "Next.js did not start");
  chrome = spawn(process.env.CMS_CHROMIUM_EXECUTABLE ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", [
    "--headless", "--disable-gpu", "--disable-software-rasterizer", "--no-first-run", "--no-default-browser-check", "--disable-background-networking",
    ...(process.env.CMS_CHROMIUM_NO_SANDBOX === "1" ? ["--no-sandbox"] : []), "--disable-component-update", "--disable-sync", "--remote-debugging-port=0", "--user-data-dir=" + browserProfile, "about:blank",
  ], { windowsHide: true, stdio: "ignore" });
  const portFile = join(browserProfile, "DevToolsActivePort");
  const devToolsPort = await until(async () => existsSync(portFile) && +readFileSync(portFile, "utf8").split(/\r?\n/)[0], "Chromium did not start");
  const tab = await until(async () => (await (await fetch("http://127.0.0.1:" + devToolsPort + "/json/list")).json())
    .find(({ type }) => type === "page"), "No Chromium page");
  client = new WebSocket(tab.webSocketDebuggerUrl);
  await Promise.race([sleep(8000, null, { ref: false }).then(() => { throw new Error("Chromium debug connection timed out"); }), new Promise((ok, fail) => {
    client.addEventListener("open", ok, { once: true });
    client.addEventListener("error", fail, { once: true });
  })]);
  let seq = 0;
  const pending = new Map();
  client.addEventListener("message", ({ data }) => {
    const event = JSON.parse(data);
    const call = pending.get(event.id);
    if (!call) return;
    pending.delete(event.id);
    clearTimeout(call.timeout);
    if (event.error) call.reject(new Error(event.error.message));
    else call.resolve(event.result);
  });
  send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    const timeout = setTimeout(() => {
      pending.delete(id);
      reject(new Error("Chromium did not complete " + method));
    }, 7000);
    timeout.unref();
    pending.set(id, { resolve, reject, timeout });
    client.send(JSON.stringify({ id: seq, method, params }));
  });
  await send("Page.enable");
  await send("Network.enable");
  const evalPage = async (expression) => {
    const res = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) throw new Error("Browser evaluation failed: " + expression.slice(0, 50));
    return res.result.value;
  };
  const body = () => evalPage("document.body?.innerText || ''");
  const checkText = async (word) => {
    try {
      await until(async () => (await body()).includes(word), "Expected UI text: " + word);
    } catch (err) {
      const urlNow = await evalPage("location.pathname").catch(() => "?");
      const snippet = await body().then((t) => t.slice(0, 200).replace(/\s+/g, " ")).catch(() => "");
      throw new Error(`${err.message} (at ${urlNow}: ${snippet})`);
    }
  };
  const visit = async (path, word) => { await send("Page.navigate", { url: origin + path }); await checkText(word); };
  const fill = async (selector, value) => {
    await evalPage("(function(){ const element = document.querySelector(" + JSON.stringify(selector) + "); element.focus(); element.select(); })()");
    await send("Input.insertText", { text: value });
  };
  const click = (selector) => evalPage("document.querySelector(" + JSON.stringify(selector) + ").click()");
  const select = (selector, value) => evalPage("(function(){ const e=document.querySelector(" + JSON.stringify(selector) + "); e.value=" +
    JSON.stringify(value) + "; e.dispatchEvent(new Event('change', {bubbles:true})); })()");
  const signIn = async (role) => {
    await send("Network.clearBrowserCookies");
    const response = await fetch(origin + "/api/admin/auth/login", {
      method: "POST", redirect: "manual", headers: { Origin: origin },
      body: new URLSearchParams({ email: role + "@example.test", password, next: "/admin/content/home" }),
    });
    assert.equal(response.status, 303);
    for (const cookie of response.headers.getSetCookie()) {
      const head = cookie.split(";")[0];
      const at = head.indexOf("=");
      await send("Network.setCookie", { name: head.slice(0, at), value: head.slice(at + 1), url: origin, httpOnly: true });
    }
  };
  const screenshot = async (name, width, height) => {
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    await evalPage("document.fonts.ready.then(() => true)");
    await sleep(130);
    const bounds = await evalPage("({ width: innerWidth, available: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight })");
    assert.equal(bounds.width, width);
    assert.equal(bounds.scroll, bounds.available, "Horizontal overflow at " + width);
    const result = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true,
      clip: { x: 0, y: 0, width, height: Math.max(height, bounds.height), scale: 1 } });
    writeFileSync(join(root, name + ".png"), Buffer.from(result.data, "base64"));
  };

  await signIn("editor");
  await visit("/admin/media", "Image storage is not configured");
  await checkText("logo-640.webp");
  await screenshot("media-desktop", 1440, 980);
  await visit("/admin/media?q=missing", "No images match these filters");
  await visit("/admin/media?asset=" + mediaId, "Fixture article using image");
  assert.equal(await evalPage("document.querySelector('#media-details img').getAttribute('src')"), imageURL);
  await screenshot("media-details-mobile", 390, 844);

  const pick = async (name) => {
    const trigger = 'button[data-media-picker-trigger="' + name + '"]';
    await until(async () => evalPage("!!document.querySelector(" + JSON.stringify(trigger) + ")"), "No picker: " + name);
    await click(trigger);
    const choice = 'button[data-media-choice="' + mediaId + '"]';
    await until(async () => evalPage("!!document.querySelector(" + JSON.stringify(choice) + ")"), "No modal choice: " + mediaId);
    await click(choice);
    await evalPage("[...document.querySelectorAll('div[role=\"dialog\"] button')].find(b => b.textContent.trim() === 'Confirm selection')?.click()");
    await until(async () => {
      return evalPage("document.querySelector('input[type=\"hidden\"][name=' + " + JSON.stringify(name) + " + ']')?.value === " + JSON.stringify(mediaId));
    }, "No selection confirmed: " + name);
  };

  await visit("/admin/content/home", "Create draft");
  await pick("hero_media_id");
  await pick("social_media_id");
  await fill("input[name=title]", "Fixture Homepage");
  await click('form[action="/api/admin/content/home"] button[type=submit]');
  await checkText("Save page details");
  assert.equal(rows("pages")[0].hero_media_id, mediaId);
  assert.equal(rows("pages")[0].social_media_id, mediaId);

  // Existing record: Clear optional social_media_id marks field edited and persists null
  await until(async () => evalPage(`(() => {
    const trigger = document.querySelector('button[data-media-picker-trigger="social_media_id"]');
    const clearBtn = trigger ? [...trigger.parentElement.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Clear' && !b.disabled) : null;
    if (!clearBtn) return false;
    clearBtn.click();
    return document.querySelector('input[type="hidden"][name="social_media_id"]')?.value === '';
  })()`), "Could not click Clear on social_media_id");
  await click('form[action="/api/admin/content/home"] button[type=submit]');
  await until(async () => rows("pages")[0].social_media_id === null, "Clearing social_media_id on existing page did not persist");

  // Existing record: Selecting social_media_id marks field edited and persists mediaId
  await pick("social_media_id");
  await click('form[action="/api/admin/content/home"] button[type=submit]');
  await until(async () => rows("pages")[0].social_media_id === mediaId, "Selecting social_media_id on existing page did not persist");

  // Existing record: Editing another field without touching MediaPicker preserves existing media values
  await fill("input[name=title]", "Fixture Homepage Updated");
  await click('form[action="/api/admin/content/home"] button[type=submit]');
  await until(async () => rows("pages")[0].title === "Fixture Homepage Updated", "Updating title on existing page did not persist");
  assert.equal(rows("pages")[0].hero_media_id, mediaId);
  assert.equal(rows("pages")[0].social_media_id, mediaId);
  await select("select[name=section_key]", "hero");
  await fill("input[name=heading]", "Fixture section");
  await evalPage("document.querySelector('select[name=section_key]').form.querySelector('button[type=submit]').click()");
  await until(async () => rows("sections").length === 1 && await evalPage("!!document.querySelector('button[data-media-picker-trigger=\"media_id\"]')"), "Section item picker did not render");
  await evalPage("const field = document.querySelector('button[data-media-picker-trigger=\"media_id\"]'); field.closest('details').open = true; field.closest('details').parentElement.closest('details').open = true;");
  await pick("media_id");

  await visit("/admin/content/settings", "Create settings draft");
  await pick("social_media_id");
  await visit("/admin/destinations", "Destinations");
  await pick("media_id");
  await visit("/admin/leadership", "Leadership");
  await pick("image_id");
  await visit("/admin/blog/articles/" + articleId, "Fixture Blog");
  await pick("featured_media_id");
  await evalPage("document.querySelector('button[data-media-picker-trigger=\"media_id\"]').closest('details').open = true");
  await pick("media_id");
  await screenshot("media-picker-mobile", 390, 844);

  await signIn("super_admin");
  await visit("/admin/media?asset=" + mediaId, "protected from deletion");
  assert.equal(await evalPage("!!document.querySelector('input[name=kind][value=delete]')"), false);

  await signIn("viewer");
  await visit("/admin/media?asset=" + mediaId, "Published usage");
  assert.equal(await evalPage("!!document.querySelector('form[action=\"/api/admin/media\"]')"), false);
  console.log("PASS Chromium media library, responsive desktop/mobile, existing image preview, all editor pickers, usage, and viewer access");
} catch (error) {
  console.error(error.message);
  console.error(output.trim().split(/\r?\n/).slice(-8).join("\n"));
  process.exitCode = 1;
} finally {
  if (send && client?.readyState === WebSocket.OPEN) {
    await Promise.race([send("Browser.close"), sleep(1200)]).catch(() => {});
    client.close();
  }
  if (chrome && chrome.exitCode === null) chrome.kill();
  if (next.exitCode === null) next.kill();
  upstream.closeAllConnections();
  await close(upstream);
  try {
    rmSync(browserProfile, { recursive: true, force: true });
  } catch {
    // Windows Chrome may hold lock briefly after kill
  }
}
