import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseWrite } from "../../lib/cms/content-validation.ts";
import { serveSnapshotStorage, snapshotBucket } from "./snapshot-storage-fixture.mjs";

const root = resolve(process.argv[2] ?? ".");
const safeEnv = Object.fromEntries(
  Object.entries(process.env).filter(
    ([key]) => !/^(CMS_|SUPABASE|CLOUDINARY_|NEXT_PUBLIC_|VERCEL|NODE_OPTIONS|PORT$)/i.test(key),
  ),
);

const profiles = ["editor", "super_admin", "viewer"].map((role) => ({
  id: randomUUID(),
  role,
  is_active: true,
  display_name: "Fixture " + role,
  revision: 0,
}));

const publishableKey = "sb_publishable_browser_fixture";
const publishServiceKey = "sb_secret_browser_publish_fixture_key";
const storageKey = "sb_secret_browser_storage_fixture";
const password = "temporary-local-fixture";
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

const categoryId = randomUUID();
const pubArticleId = randomUUID();
const draftArticleId = randomUUID();
const ts = "2026-12-07T09:00:00Z";

function seedRow(resource, fields, id, state) {
  const values = parseWrite(resource, { position: 0, visible: true, ...fields });
  assert.ok(values, resource);
  return { ...values, id, state, revision: 0, created_at: ts, updated_at: ts };
}

const contentByResource = {
  categories: [seedRow("categories", { slug: "kerala", label: "Kerala" }, categoryId, "published")],
  articles: [
    seedRow(
      "articles",
      {
        slug: "published-kerala",
        title: "Published Kerala Guide",
        excerpt: "Public article.",
        category_id: categoryId,
        featured: true,
        published_on: "2026-12-01",
      },
      pubArticleId,
      "published",
    ),
    seedRow(
      "articles",
      {
        slug: "secret-draft",
        title: "Secret Draft Article",
        excerpt: "Unpublished draft.",
        category_id: categoryId,
        featured: false,
      },
      draftArticleId,
      "draft",
    ),
  ],
};

const sessions = new Map();
const snapshots = new Map();
const storageFiles = new Map();
let snapshotSeq = 0;
let publishPostCount = 0;
let rollbackPostCount = 0;
let publishDelayMs = 0;
let forcePublishConflict = false;
let forceServerOutage = false;

const upstream = createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  const path = url.pathname;
  const reply = (status, data) => {
    res.writeHead(status, { "Content-Type": "application/json", "X-Supabase-Api-Version": "2024-01-01" });
    res.end(data === undefined ? undefined : JSON.stringify(data));
  };

  try {
    if (path.startsWith("/storage/v1/")) {
      const body = await new Response(req).text();
      if (serveSnapshotStorage(req, res, path, body, { files: storageFiles, credential: storageKey })) return;
    }

    if (path === "/auth/v1/token") {
      const data = await new Response(req).json();
      const profile = profiles.find(({ role }) => data.email === role + "@example.test");
      if (!profile || data.password !== password) return reply(400, { code: "invalid_credentials" });
      const user = {
        id: profile.id,
        email: data.email,
        role: "authenticated",
        aud: "authenticated",
        app_metadata: { provider: "email" },
        user_metadata: {},
      };
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const text =
        encode({ alg: "HS256", typ: "JWT" }) +
        "." +
        encode({ sub: profile.id, exp, role: "authenticated", aud: "authenticated", aal: "aal2", amr: [{ method: "password" }] });
      const access =
        text + "." + createHmac("sha256", "loopback-only-publish-fixture").update(text).digest("base64url");
      sessions.set(access, { profile, user });
      return reply(200, {
        user,
        access_token: access,
        refresh_token: randomUUID(),
        expires_at: exp,
        expires_in: 3600,
        token_type: "bearer",
      });
    }

    if (path === "/rest/v1/snapshot_versions") {
      if (forceServerOutage) return reply(500, { code: "XX000", message: publishServiceKey });
      const statusFilter = url.searchParams.get("status")?.replace(/^eq\./, "");
      const idFilter = url.searchParams.get("id")?.replace(/^eq\./, "");
      let list = [...snapshots.values()];
      if (statusFilter) list = list.filter((r) => r.status === statusFilter);
      if (idFilter) list = list.filter((r) => r.id === idFilter);
      list.sort((a, b) => b.published_at.localeCompare(a.published_at));
      return reply(200, list.slice(0, Number(url.searchParams.get("limit") ?? 25)));
    }

    if (path === "/rest/v1/rpc/publish_snapshot") {
      publishPostCount += 1;
      if (publishDelayMs > 0) await sleep(publishDelayMs);
      if (forcePublishConflict) return reply(409, { code: "P0001", message: "conflict " + publishServiceKey });
      const args = await new Response(req).json();
      const current = [...snapshots.values()].find((r) => r.status === "active") ?? null;
      if (current) {
        current.status = "superseded";
        current.deactivated_at = new Date().toISOString();
      }
      const id = randomUUID();
      snapshotSeq += 1;
      const nowIso = new Date(Date.UTC(2026, 11, 7, 10, snapshotSeq, 0)).toISOString();
      snapshots.set(id, {
        id,
        snapshot_key: args.p_snapshot_key,
        snapshot_hash: args.p_snapshot_hash,
        schema_version: args.p_schema_version,
        status: "active",
        published_by: args.p_actor_id,
        change_summary: args.p_change_summary,
        published_at: nowIso,
        activated_at: nowIso,
        deactivated_at: null,
        cache_artifact_written: true,
        created_at: nowIso,
      });
      return reply(200, { new_snapshot_id: id, superseded_id: current?.id ?? null });
    }

    if (path === "/rest/v1/rpc/rollback_snapshot") {
      rollbackPostCount += 1;
      if (forceServerOutage) return reply(500, { code: "XX000", message: publishServiceKey });
      const args = await new Response(req).json();
      const target = snapshots.get(args.p_target_snapshot_id);
      if (!target) return reply(404, { code: "P0008" });
      if (target.status !== "superseded" && target.status !== "rolled_back" && target.status !== "unpublished") return reply(409, { code: "P0009" });
      const current = [...snapshots.values()].find((r) => r.status === "active") ?? null;
      if (current) {
        current.status = "rolled_back";
        current.deactivated_at = new Date().toISOString();
      }
      target.status = "active";
      target.activated_at = new Date().toISOString();
      target.deactivated_at = null;
      return reply(200, { restored_snapshot_id: target.id, replaced_snapshot_id: current?.id ?? null });
    }

    if (path === "/rest/v1/rpc/unpublish_snapshot") {
      if (forceServerOutage) return reply(500, { code: "XX000", message: publishServiceKey });
      const current = [...snapshots.values()].find((r) => r.status === "active") ?? null;
      if (!current) return reply(404, { code: "P0008" });
      current.status = "unpublished";
      current.deactivated_at = new Date().toISOString();
      current.cache_artifact_written = false;
      return reply(200, { unpublished_snapshot_id: current.id, snapshot_key: current.snapshot_key });
    }

    if (req.method === "PATCH" && path === "/rest/v1/snapshot_versions") {
      const idParam = url.searchParams.get("id")?.replace(/^eq\./, "");
      const body = await new Response(req).json();
      const row = idParam ? snapshots.get(idParam) : null;
      if (row && typeof body.cache_artifact_written === "boolean") {
        row.cache_artifact_written = body.cache_artifact_written;
      }
      return new Response(null, { status: 204 });
    }

    if (req.method === "POST" && url.pathname === "/rest/v1/rpc/cms_rate_limit_check") {
      return reply(200, { allowed: true, hits: 1, retry_after_seconds: 60 });
    }

    if (req.method === "POST" && url.pathname === "/rest/v1/rpc/cms_security_audit_event") {
      return reply(200, null);
    }

    const session = sessions.get(req.headers.authorization?.replace(/^Bearer /, ""));
    if (!session) return reply(401, { code: "bad_jwt" });
    if (path === "/auth/v1/user") return reply(200, session.user);
    if (path === "/rest/v1/admin_profiles") return reply(200, [session.profile]);
    if (path.endsWith("/cms_content_list")) {
      const data = await new Response(req).json();
      const list = (contentByResource[data.p_resource] ?? []).filter(
        (row) => row.state === data.p_state && (!data.p_id || row.id === data.p_id),
      );
      return reply(200, list.slice(data.p_offset, data.p_offset + data.p_limit));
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
const upstreamOrigin = "http://127.0.0.1:" + upstream.address().port;

const next = spawn(
  process.execPath,
  [join(root, "node_modules", "next", "dist", "bin", "next"), "start", "--hostname", "127.0.0.1", "--port", new URL(origin).port],
  {
    cwd: root,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...safeEnv,
      NEXT_TELEMETRY_DISABLED: "1",
      CMS_ORIGIN: origin,
      CMS_SUPABASE_URL: upstreamOrigin,
      CMS_SUPABASE_PUBLISHABLE_KEY: publishableKey,
      CMS_PUBLISH_SERVICE_KEY: publishServiceKey,
      CMS_SNAPSHOT_STORAGE_BUCKET: snapshotBucket,
      CMS_SNAPSHOT_STORAGE_KEY: storageKey,
      CMS_RATE_LIMIT_HMAC_SECRET: "publish-browser-rate-limit-secret-123",
    },
  },
);

let output = "";
next.stdout.on("data", (value) => { output += value; });
next.stderr.on("data", (value) => { output += value; });

let chrome;
let client;
let send;
const browserProfile = mkdtempSync(join(tmpdir(), "rc-publish-chrome-"));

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
  chrome = spawn(
    process.env.CMS_CHROMIUM_EXECUTABLE ?? "C:/Program Files/Google/Chrome/Application/chrome.exe",
    [
      "--headless",
      "--disable-gpu",
      "--disable-software-rasterizer",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-background-networking",
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost",
      ...(process.env.CMS_CHROMIUM_NO_SANDBOX === "1" ? ["--no-sandbox"] : []),
      "--disable-component-update",
      "--disable-sync",
      "--remote-debugging-port=0",
      "--user-data-dir=" + browserProfile,
      "about:blank",
    ],
    { windowsHide: true, stdio: "ignore" },
  );

  const portFile = join(browserProfile, "DevToolsActivePort");
  const devToolsPort = await until(
    async () => existsSync(portFile) && +readFileSync(portFile, "utf8").split(/\r?\n/)[0],
    "Chromium did not start",
  );
  const tab = await until(
    async () => (await (await fetch("http://127.0.0.1:" + devToolsPort + "/json/list")).json()).find(({ type }) => type === "page"),
    "No Chromium page",
  );
  client = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((ok, fail) => {
    client.addEventListener("open", ok, { once: true });
    client.addEventListener("error", fail, { once: true });
  });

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

  send = (method, params = {}) =>
    new Promise((resolvePromise, rejectPromise) => {
      const id = ++seq;
      const timeout = setTimeout(() => {
        pending.delete(id);
        rejectPromise(new Error("Chromium did not complete " + method));
      }, 7000);
      timeout.unref();
      pending.set(id, { resolve: resolvePromise, reject: rejectPromise, timeout });
      client.send(JSON.stringify({ id, method, params }));
    });

  await send("Page.enable");
  await send("Network.enable");

  const evalPage = async (expression) => {
    const res = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) throw new Error("Browser evaluation failed: " + expression.slice(0, 60));
    return res.result.value;
  };
  const body = () => evalPage("document.body?.innerText || ''");
  const checkText = async (text) => until(async () => (await body()).includes(text), "Expected UI text: " + text);
  const visit = async (path, text) => {
    await send("Page.navigate", { url: origin + path });
    await checkText(text);
  };
  const setInput = async (selector, value) => {
    await evalPage(
      `(function(){ const el = document.querySelector(${JSON.stringify(selector)}); const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; setter.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event('input', {bubbles:true})); })()`,
    );
  };
  const clickButtonByText = async (label) => {
    await until(
      () =>
        evalPage(
          `(function(){ const btn = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(label)} && !b.disabled); if (!btn) return false; btn.click(); return true; })()`,
        ),
      "Button not found: " + label,
    );
  };
  const openPublishConfirm = async () => {
    await until(async () => {
      if ((await body()).includes("Confirm publish")) return true;
      await evalPage(
        "(function(){ const btn = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Publish snapshot' && !b.disabled); btn?.click(); })()",
      );
      return (await body()).includes("Confirm publish");
    }, "Expected UI text: Confirm publish");
  };
  const assertNoSecretsOrDrafts = async (allowPublisherDraftList = false) => {
    const html = await evalPage("document.documentElement.outerHTML");
    assert.equal(html.includes(publishServiceKey), false, "Service key leaked to DOM");
    assert.equal(html.includes(storageKey), false, "Storage key leaked to DOM");
    if (!allowPublisherDraftList) {
      assert.equal(html.includes("Secret Draft Article"), false, "Draft content leaked to DOM");
    }
  };
  const assertResponsive = async (width, height) => {
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    await sleep(100);
    const bounds = await evalPage(
      "({ width: innerWidth, client: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth })",
    );
    assert.equal(bounds.width, width);
    assert.equal(bounds.scroll, bounds.client, "Horizontal overflow at " + width);
  };

  const signIn = async (role) => {
    await send("Network.clearBrowserCookies");
    const response = await fetch(origin + "/api/admin/auth/login", {
      method: "POST",
      redirect: "manual",
      headers: { Origin: origin },
      body: new URLSearchParams({ email: role + "@example.test", password, next: "/admin/publish" }),
    });
    assert.equal(response.status, 303);
    for (const cookie of response.headers.getSetCookie()) {
      const head = cookie.split(";")[0];
      const at = head.indexOf("=");
      await send("Network.setCookie", { name: head.slice(0, at), value: head.slice(at + 1), url: origin, httpOnly: true });
    }
  };

  // 1. Viewer: read-only active snapshot, no publish/rollback controls
  await signIn("viewer");
  await visit("/admin/publish", "Read-only access");
  assert.equal(await evalPage("document.body.innerText.includes('Publish New Snapshot')"), false);
  assert.equal(await evalPage("document.body.innerText.includes('Revision History')"), false);
  await assertNoSecretsOrDrafts();

  // 2. Editor: confirmation cancel + duplicate-submit prevention + publish
  await signIn("editor");
  await visit("/admin/publish", "Publish New Snapshot");
  await assertResponsive(1440, 900);
  await assertResponsive(390, 844);

  await setInput("input[name=changeSummary]", "Cancelled publish");
  await openPublishConfirm();
  await clickButtonByText("Cancel");
  assert.equal(publishPostCount, 0);

  await setInput("input[name=changeSummary]", "First browser release");
  await openPublishConfirm();
  publishDelayMs = 250;
  await evalPage(
    "(function(){ const btn = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Confirm publish'); btn.click(); btn.click(); })()",
  );
  await checkText("Snapshot published and public cache refreshed.");
  publishDelayMs = 0;
  assert.equal(publishPostCount, 1, "Duplicate submit was not prevented");
  await checkText("First browser release");
  await assertNoSecretsOrDrafts(true);

  // 3. Super Admin: publish second snapshot, cancel rollback, then confirm rollback & reload persistence
  await signIn("super_admin");
  await visit("/admin/publish", "First browser release");
  // Ensure client hydration is active before filling controlled React inputs.
  await openPublishConfirm();
  await clickButtonByText("Cancel");
  await setInput("input[name=changeSummary]", "Second browser release");
  await openPublishConfirm();
  await clickButtonByText("Confirm publish");
  await checkText("Snapshot published and public cache refreshed.");
  await checkText("Second browser release");
  await checkText("Superseded");

  await clickButtonByText("Restore snapshot");
  await checkText("Confirm rollback");
  await clickButtonByText("Cancel");
  assert.equal(rollbackPostCount, 0);

  await clickButtonByText("Restore snapshot");
  await setInput("input[name=rollbackSummary]", "Reverting to first release");
  await clickButtonByText("Confirm rollback");
  await checkText("Snapshot restored and public cache refreshed.");
  assert.equal(rollbackPostCount, 1);

  await send("Page.reload", {});
  await checkText("First browser release");
  await checkText("Rolled back");
  await assertNoSecretsOrDrafts(true);

  // 4. Conflict (409) & server error (503) handling
  forcePublishConflict = true;
  await openPublishConfirm();
  await clickButtonByText("Confirm publish");
  await checkText("Another publish or rollback completed first");
  forcePublishConflict = false;
  await clickButtonByText("Cancel");

  forceServerOutage = true;
  await clickButtonByText("Refresh status");
  await checkText("temporarily unavailable");
  forceServerOutage = false;
  await assertNoSecretsOrDrafts(true);

  // 5. Phase 2: Explicit unpublish -> Unpublished state -> Restore from Unpublished -> Rolled-back notice
  await clickButtonByText("Unpublish live content");
  await checkText("Confirm unpublish");
  await setInput("input[name=unpublishSummary]", "Temporarily taking offline");
  await clickButtonByText("Confirm unpublish");
  await checkText("Live snapshot unpublished");
  await checkText("Unpublished");

  await clickButtonByText("Restore snapshot");
  await checkText("Confirm rollback");
  await clickButtonByText("Confirm rollback");
  await checkText("Snapshot restored and public cache refreshed.");

  console.log("PASS Chromium publish UI: roles, confirmation cancel, duplicate-submit guard, publish, rollback, unpublish, refresh persistence, conflict/error handling, responsive, and no leaks");
} finally {
  if (send && client?.readyState === WebSocket.OPEN) {
    await Promise.race([send("Browser.close"), sleep(1200)]).catch(() => {});
    client.close();
  }
  if (chrome && chrome.exitCode === null) {
    chrome.kill();
    await sleep(300);
  }
  if (next.exitCode === null) next.kill();
  upstream.closeAllConnections();
  await close(upstream);
  try {
    rmSync(browserProfile, { recursive: true, force: true, maxRetries: 10, retryDelay: 150 });
  } catch {
    // Windows Chrome processes can hold temporary profile locks briefly after exit.
  }
}
