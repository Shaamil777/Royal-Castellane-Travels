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

const editorId = randomUUID();
const editorProfile = {
  id: editorId,
  role: "editor",
  is_active: true,
  display_name: "Fixture Editor",
  revision: 0,
};

const publishableKey = "sb_publishable_public_browser_fixture";
const publishServiceKey = "sb_secret_public_browser_service_key";
const storageKey = "sb_secret_public_storage_fixture";
const password = "temporary-local-fixture";
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const ts = "2026-12-07T12:00:00Z";

const mediaId = randomUUID();
const catId = randomUUID();
const articleId = randomUUID();
const draftArticleId = randomUUID();
const aboutPageId = randomUUID();
const contactPageId = randomUUID();

function seedRow(resource, fields, id, state) {
  const values = parseWrite(resource, { position: 0, visible: true, ...fields });
  assert.ok(values, resource);
  return { ...values, id, state, revision: 0, created_at: ts, updated_at: ts };
}

let currentHeadline = "Release V1 Title";
let currentAboutHeading = "Crafted Journeys V1";
let currentPhoneDisplay = "+91 98765 00001";

function buildContentDataset() {
  return {
    media: [
      seedRow(
        "media",
        {
          asset_key: "kerala-v1",
          url: "/assets/images/royal-castellane/blog-lagoon.webp",
          alt: "Kerala lagoon",
          width: 1200,
          height: 800,
        },
        mediaId,
        "published",
      ),
    ],
    categories: [seedRow("categories", { slug: "kerala", label: "Kerala" }, catId, "published")],
    articles: [
      seedRow(
        "articles",
        {
          slug: "winter-kerala-escape",
          title: currentHeadline,
          excerpt: "Winter backwater escape from snapshot.",
          category_id: catId,
          featured_media_id: mediaId,
          featured: true,
          published_on: "2026-12-01",
          seo_title: currentHeadline + " SEO",
        },
        articleId,
        "published",
      ),
      seedRow(
        "articles",
        {
          slug: "secret-draft",
          title: "Secret Draft Title",
          excerpt: "Must never appear on public site.",
          category_id: catId,
          featured: false,
        },
        draftArticleId,
        "draft",
      ),
    ],
    article_blocks: [
      seedRow(
        "article_blocks",
        {
          article_id: articleId,
          kind: "paragraph",
          body: "Snapshot body paragraph for winter Kerala escape.",
        },
        randomUUID(),
        "published",
      ),
    ],
    pages: [
      seedRow("pages", { page_key: "about", title: "About Us" }, aboutPageId, "published"),
      seedRow("pages", { page_key: "contact", title: "Contact Us" }, contactPageId, "published"),
    ],
    sections: [
      seedRow(
        "sections",
        {
          page_id: aboutPageId,
          section_key: "intro",
          eyebrow: "About Royal Castellane",
          heading: currentAboutHeading,
          body: "Snapshot about paragraph.",
        },
        randomUUID(),
        "published",
      ),
    ],
    phones: [
      seedRow(
        "phones",
        {
          phone_key: "main",
          label: "Call us",
          number: "+919876500001",
          display: currentPhoneDisplay,
          is_primary: true,
        },
        randomUUID(),
        "published",
      ),
    ],
  };
}

const sessions = new Map();
const snapshots = new Map();
const storageFiles = new Map();
let snapshotSeq = 0;
let corruptStorage = false;
let storageOutage = false;
const corruptKeys = new Set();
const missingKeys = new Set();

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
      if (serveSnapshotStorage(req, res, path, body, {
        files: storageFiles,
        credential: storageKey,
        beforeRequest: (method) => method !== "GET" || !storageOutage,
        read(key, payload) {
          if (payload === undefined || missingKeys.has(key)) return undefined;
          return corruptStorage || corruptKeys.has(key) ? payload + "corrupt" : payload;
        },
      })) return;
    }

    if (path === "/auth/v1/token") {
      const data = await new Response(req).json();
      if (data.email !== "editor@example.test" || data.password !== password) {
        return reply(400, { code: "invalid_credentials" });
      }
      const user = {
        id: editorId,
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
        encode({ sub: editorId, exp, role: "authenticated", aud: "authenticated", aal: "aal2", amr: [{ method: "password" }] });
      const access =
        text + "." + createHmac("sha256", "loopback-only-public-fixture").update(text).digest("base64url");
      sessions.set(access, { profile: editorProfile, user });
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
      const rawStatus = url.searchParams.get("status");
      const idFilter = url.searchParams.get("id")?.replace(/^eq\./, "");
      let list = [...snapshots.values()];
      if (rawStatus?.startsWith("eq.")) {
        const s = rawStatus.slice(3);
        list = list.filter((r) => r.status === s);
      } else if (rawStatus?.startsWith("in.(") && rawStatus.endsWith(")")) {
        const set = new Set(rawStatus.slice(4, -1).split(","));
        list = list.filter((r) => set.has(r.status));
      }
      if (idFilter) list = list.filter((r) => r.id === idFilter);
      list.sort((a, b) => (b.activated_at ?? b.published_at).localeCompare(a.activated_at ?? a.published_at));
      return reply(200, list.slice(0, Number(url.searchParams.get("limit") ?? 25)));
    }

    if (path === "/rest/v1/rpc/publish_snapshot") {
      const args = await new Response(req).json();
      const current = [...snapshots.values()].find((r) => r.status === "active") ?? null;
      if (current) {
        current.status = "superseded";
        current.deactivated_at = new Date().toISOString();
      }
      const id = randomUUID();
      snapshotSeq += 1;
      const nowIso = new Date(Date.UTC(2026, 11, 7, 12, snapshotSeq, 0)).toISOString();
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
      const args = await new Response(req).json();
      const target = snapshots.get(args.p_target_snapshot_id);
      if (!target) return reply(404, { code: "P0008" });
      if (target.status !== "superseded" && target.status !== "rolled_back") return reply(409, { code: "P0009" });
      const current = [...snapshots.values()].find((r) => r.status === "active") ?? null;
      snapshotSeq += 1;
      const rbIso = new Date(Date.UTC(2026, 11, 7, 12, snapshotSeq, 0)).toISOString();
      if (current) {
        current.status = "rolled_back";
        current.deactivated_at = rbIso;
      }
      target.status = "active";
      target.activated_at = rbIso;
      target.deactivated_at = null;
      return reply(200, { restored_snapshot_id: target.id, replaced_snapshot_id: current?.id ?? null });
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
      const dataset = buildContentDataset();
      const list = (dataset[data.p_resource] ?? []).filter(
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
      CMS_RATE_LIMIT_HMAC_SECRET: "public-browser-rate-limit-secret-1234",
    },
  },
);

let output = "";
next.stdout.on("data", (value) => { output += value; });
next.stderr.on("data", (value) => { output += value; });

let chrome;
let client;
let send;
const browserProfile = mkdtempSync(join(tmpdir(), "rc-public-chrome-"));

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
  await until(async () => (await fetch(origin + "/")).ok, "Next.js did not start");

  // 1. Static fallback before any active snapshot is published
  for (const [path, expected] of [
    ["/", "Royal Castellane"],
    ["/about", "About Us"],
    ["/contact", "Plan your journey"],
    ["/blog", "Life on the Kerala Backwaters"],
    ["/blog/life-on-the-kerala-backwaters", "Alleppey"],
  ]) {
    const res = await fetch(origin + path);
    assert.equal(res.status, 200, path);
    const html = await res.text();
    assert.ok(html.includes(expected), `Fallback missing ${expected} on ${path}`);
    assert.equal(html.includes(publishServiceKey), false);
    assert.equal(html.includes(storageKey), false);
    assert.equal(html.includes("Secret Draft Title"), false);
  }
  // Verify all six static blog slugs resolve with HTTP 200 and SEO metadata in fallback mode
  for (const slug of [
    "life-on-the-kerala-backwaters",
    "planning-your-first-international-journey",
    "mountain-escapes-for-those-who-need-altitude",
    "the-case-for-slow-travel",
    "ten-habits-of-travellers-who-stay-calm",
    "travelling-with-less-impact",
  ]) {
    const res = await fetch(origin + "/blog/" + slug);
    assert.equal(res.status, 200, "Static blog slug failed: " + slug);
    const html = await res.text();
    assert.ok(html.includes("<title>") && html.includes('name="description"'), "SEO metadata missing on /blog/" + slug);
    assert.equal(html.includes(publishServiceKey), false);
    assert.equal(html.includes(storageKey), false);
  }
  assert.equal((await fetch(origin + "/blog/does-not-exist")).status, 404);

  // Sign in as editor via API to publish v1 snapshot
  const loginRes = await fetch(origin + "/api/admin/auth/login", {
    method: "POST",
    redirect: "manual",
    headers: { Origin: origin },
    body: new URLSearchParams({ email: "editor@example.test", password, next: "/admin/publish" }),
  });
  assert.equal(loginRes.status, 303);
  const cookieHeader = loginRes.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");

  const publishV1Res = await fetch(origin + "/api/admin/publish", {
    method: "POST",
    headers: { Origin: origin, Cookie: cookieHeader, "Content-Type": "application/json" },
    body: JSON.stringify({ kind: "publish", changeSummary: "Public V1" }),
  });
  assert.equal(publishV1Res.status, 200);
  const pub1 = await publishV1Res.json();

  // 2. Verify all 5 public routes serve V1 snapshot after production-mode cache revalidation
  for (const [path, expected] of [
    ["/", "Release V1 Title"],
    ["/about", "Crafted Journeys V1"],
    ["/contact", "+91 98765 00001"],
    ["/blog", "Release V1 Title"],
    ["/blog/winter-kerala-escape", "Snapshot body paragraph for winter Kerala escape."],
  ]) {
    const res = await fetch(origin + path);
    assert.equal(res.status, 200, path);
    const html = await res.text();
    assert.ok(html.includes(expected), `Snapshot V1 missing ${expected} on ${path}`);
    assert.equal(html.includes("Secret Draft Title"), false);
    assert.equal(html.includes(publishServiceKey), false);
    assert.equal(html.includes(storageKey), false);
  }
  assert.equal((await fetch(origin + "/blog/secret-draft")).status, 404);

  // 3. Publish V2 snapshot -> verify public routes update; then Rollback to V1 -> verify public routes revert!
  currentHeadline = "Release V2 Title";
  currentAboutHeading = "Crafted Journeys V2";
  const publishV2Res = await fetch(origin + "/api/admin/publish", {
    method: "POST",
    headers: { Origin: origin, Cookie: cookieHeader, "Content-Type": "application/json" },
    body: JSON.stringify({ kind: "publish", changeSummary: "Public V2" }),
  });
  assert.equal(publishV2Res.status, 200);
  for (let i = 0; i < 3; i += 1) {
    const blogV2Html = await (await fetch(origin + "/blog")).text();
    assert.ok(blogV2Html.includes("Release V2 Title"), "Multi-request V2 check failed on /blog");
    assert.equal(blogV2Html.includes("Release V1 Title"), false);
    const aboutV2Html = await (await fetch(origin + "/about")).text();
    assert.ok(aboutV2Html.includes("Crafted Journeys V2"), "Multi-request V2 check failed on /about");
  }

  const rollbackRes = await fetch(origin + "/api/admin/publish/rollback", {
    method: "POST",
    headers: { Origin: origin, Cookie: cookieHeader, "Content-Type": "application/json" },
    body: JSON.stringify({ targetSnapshotId: pub1.snapshotId, changeSummary: "Restore V1" }),
  });
  assert.equal(rollbackRes.status, 200);
  for (let i = 0; i < 3; i += 1) {
    const blogRestoredHtml = await (await fetch(origin + "/blog")).text();
    assert.ok(blogRestoredHtml.includes("Release V1 Title"), "Multi-request rollback check failed on /blog");
    assert.equal(blogRestoredHtml.includes("Release V2 Title"), false);
  }

  // 4. Chromium browser verification across desktop (1440px), tablet (768px), mobile (390px)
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
      }, 15000);
      timeout.unref();
      pending.set(id, { resolve: resolvePromise, reject: rejectPromise, timeout });
      client.send(JSON.stringify({ id, method, params }));
    });

  await send("Page.enable");
  const evalPage = async (expression) => {
    const res = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) throw new Error("Browser evaluation failed: " + expression.slice(0, 60));
    return res.result.value;
  };

  for (const [path, text] of [
    ["/", "Release V1 Title"],
    ["/about", "Crafted Journeys V1"],
    ["/blog", "Release V1 Title"],
    ["/blog/winter-kerala-escape", "Snapshot body paragraph"],
    ["/contact", "Plan your journey"],
  ]) {
    await send("Page.navigate", { url: origin + path });
    await until(
      async () => (await evalPage("document.body?.innerText || ''")).toLowerCase().includes(text.toLowerCase()),
      "Missing text on " + path,
    );
    const html = await evalPage("document.documentElement.outerHTML");
    assert.equal(html.includes(publishServiceKey), false);
    assert.equal(html.includes(storageKey), false);
    assert.equal(html.includes("Secret Draft Title"), false);

    const chromeMeta = await evalPage(
      "({ hasHeader: !!document.querySelector('header, nav'), hasFooter: !!document.querySelector('footer'), hasTitle: document.title.trim().length > 0, hasDesc: !!document.querySelector('meta[name=\"description\"]')?.getAttribute('content') })",
    );
    assert.equal(chromeMeta.hasHeader, true, "Header/nav missing on " + path);
    assert.equal(chromeMeta.hasFooter, true, "Footer missing on " + path);
    assert.equal(chromeMeta.hasTitle, true, "Title missing on " + path);
    assert.equal(chromeMeta.hasDesc, true, "Meta description missing on " + path);

    if (path === "/contact") {
      const hasWhatsApp = await evalPage("!!document.querySelector('a[href*=\"wa.me/\"]')");
      const hasForm = await evalPage("!!document.querySelector('#send-enquiry form')");
      assert.equal(hasWhatsApp, true, "WhatsApp link missing on /contact");
      assert.equal(hasForm, true, "Enquiry form missing on /contact");
    }

    for (const [width, height] of [
      [1440, 900],
      [768, 1024],
      [390, 844],
    ]) {
      await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
      await until(async () => (await evalPage("innerWidth")) === width, "Viewport did not resize to " + width);
      await sleep(80);
      const bounds = await evalPage(
        "({ width: innerWidth, client: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth })",
      );
      assert.equal(bounds.width, width);
      assert.equal(bounds.scroll, bounds.client, `Horizontal overflow at ${width}px on ${path}`);
    }
  }

  // 5. Rollback rejects corrupted target (400), and corrupted storage / outage falls back to static baseline
  const pub2Id = (await publishV2Res.json()).snapshotId;
  corruptStorage = true;
  const badRollback = await fetch(origin + "/api/admin/publish/rollback", {
    method: "POST",
    headers: { Origin: origin, Cookie: cookieHeader, "Content-Type": "application/json" },
    body: JSON.stringify({ targetSnapshotId: pub2Id, changeSummary: "Corrupt target" }),
  });
  assert.equal(badRollback.status, 400, "Rollback must reject corrupted snapshot artifact");

  corruptStorage = false;
  const goodRollback = await fetch(origin + "/api/admin/publish/rollback", {
    method: "POST",
    headers: { Origin: origin, Cookie: cookieHeader, "Content-Type": "application/json" },
    body: JSON.stringify({ targetSnapshotId: pub2Id, changeSummary: "Revalidate" }),
  });
  assert.equal(goodRollback.status, 200);
  corruptStorage = true;
  const degradedBlog = await fetch(origin + "/blog");
  assert.equal(degradedBlog.status, 200);
  const degradedHtml = await degradedBlog.text();
  assert.ok(degradedHtml.includes("Life on the Kerala Backwaters"), "Should fall back to static blog on corrupted snapshot");
  assert.equal(degradedHtml.includes(storageKey), false);

  corruptStorage = false;
  storageOutage = true;
  const outageHome = await fetch(origin + "/");
  assert.equal(outageHome.status, 200);
  assert.equal((await outageHome.text()).includes(storageKey), false);
  storageOutage = false;

  // 5b. Real browser-level Last-Known-Good recovery (A -> B -> corrupt B -> serves A; then C missing + B corrupt -> serves A)
  storageOutage = false;
  corruptStorage = false;
  corruptKeys.clear();
  missingKeys.clear();

  currentHeadline = "Release LKG-A Title";
  const pubLkgA = await (await fetch(origin + "/api/admin/publish", {
    method: "POST",
    headers: { Origin: origin, Cookie: cookieHeader, "Content-Type": "application/json" },
    body: JSON.stringify({ kind: "publish", changeSummary: "LKG A" }),
  })).json();
  assert.ok(pubLkgA.snapshotId);

  currentHeadline = "Release LKG-B Title";
  const pubLkgB = await (await fetch(origin + "/api/admin/publish", {
    method: "POST",
    headers: { Origin: origin, Cookie: cookieHeader, "Content-Type": "application/json" },
    body: JSON.stringify({ kind: "publish", changeSummary: "LKG B" }),
  })).json();
  assert.ok(pubLkgB.snapshotId);

  // Corrupt B's blob without touching A -> public /blog must serve A (not B or static baseline)
  corruptKeys.add(pubLkgB.snapshotKey);
  const lkgAfterCorruptB = await (await fetch(origin + "/blog")).text();
  assert.ok(lkgAfterCorruptB.includes("Release LKG-A Title"), "Expected LKG A when active B is corrupted");
  assert.equal(lkgAfterCorruptB.includes("Release LKG-B Title"), false);
  assert.equal(lkgAfterCorruptB.includes("Life on the Kerala Backwaters"), false);

  // Publish C, then make C missing and keep B corrupt -> public /blog must skip C and B and serve A
  corruptKeys.clear();
  currentHeadline = "Release LKG-C Title";
  const pubLkgC = await (await fetch(origin + "/api/admin/publish", {
    method: "POST",
    headers: { Origin: origin, Cookie: cookieHeader, "Content-Type": "application/json" },
    body: JSON.stringify({ kind: "publish", changeSummary: "LKG C" }),
  })).json();
  assert.ok(pubLkgC.snapshotId);
  missingKeys.add(pubLkgC.snapshotKey);
  corruptKeys.add(pubLkgB.snapshotKey);
  const lkgAfterMissingC = await (await fetch(origin + "/blog")).text();
  assert.ok(lkgAfterMissingC.includes("Release LKG-A Title"), "Expected LKG A when C is missing and B is corrupted");
  assert.equal(lkgAfterMissingC.includes("Release LKG-C Title"), false);
  assert.equal(lkgAfterMissingC.includes("Release LKG-B Title"), false);
  assert.equal(lkgAfterMissingC.includes("Life on the Kerala Backwaters"), false);

  // Restore environment cleanly
  corruptKeys.clear();
  missingKeys.clear();
  currentHeadline = "Release V1 Title";
  await fetch(origin + "/api/admin/publish", {
    method: "POST",
    headers: { Origin: origin, Cookie: cookieHeader, "Content-Type": "application/json" },
    body: JSON.stringify({ kind: "publish", changeSummary: "Restore clean active snapshot" }),
  });

  // 6. Public image resilience: valid images load cleanly, broken images swap to fallback without empty src
  await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: origin + "/blog" });
  await until(async () => evalPage("document.readyState === 'complete' && !!document.querySelector('.rc-blog-featured__image-wrap img, .rc-blog-card__image-wrap img')"), "Missing blog image on /blog");
  const imgAudit = await evalPage(`(() => {
    const imgs = [...document.querySelectorAll('img')];
    return {
      total: imgs.length,
      emptySrc: imgs.filter((i) => !i.getAttribute('src')).length,
      broken: imgs.filter((i) => i.complete && i.naturalWidth === 0).length,
    };
  })()`);
  assert.ok(imgAudit.total > 0, "Expected images on /blog");
  assert.equal(imgAudit.emptySrc, 0, "No image may have an empty src");
  assert.equal(imgAudit.broken, 0, "No valid image on /blog should be broken");

  // Trigger an image load error on a ResilientImage element and verify fallback activation
  await evalPage(`(() => {
    const img = document.querySelector('.rc-blog-featured__image-wrap img, .rc-blog-card__image-wrap img');
    if (img) img.src = '/assets/images/does-not-exist-404.webp';
  })()`);
  const fallbackActivated = await until(
    async () => evalPage(`(() => {
      const img = document.querySelector('.rc-blog-featured__image-wrap img, .rc-blog-card__image-wrap img');
      return !!img && img.getAttribute('data-image-fallback') === 'true' && !!img.getAttribute('src')?.startsWith('data:image/svg+xml');
    })()`),
    "Broken image did not activate deterministic fallback src",
  );
  assert.equal(fallbackActivated, true, "Broken image should activate deterministic fallback src");

  // 7. Live Next.js /api/enquiry regression (origin guard, payload validation, honeypot, zero customer leak)
  const foreignEnquiry = await fetch(origin + "/api/enquiry", {
    method: "POST",
    headers: { Origin: "https://evil.example", "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Synthetic Lead", email: "lead@example.test", message: "Trip inquiry" }),
  });
  assert.equal(foreignEnquiry.status, 403);
  const invalidEnquiry = await fetch(origin + "/api/enquiry", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({ name: "" }),
  });
  assert.equal(invalidEnquiry.status, 400);
  const honeypotEnquiry = await fetch(origin + "/api/enquiry", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({
      requestId: randomUUID(),
      name: "Bot Lead",
      email: "bot@example.test",
      message: "Hello",
      website: "https://spam.example",
    }),
  });
  assert.equal(honeypotEnquiry.status, 400);

  console.log("PASS Chromium & production-mode public routes: all 5 routes, static fallback, snapshot publish, rollback, 404s, corrupted/outage fallback, WhatsApp/contact form, desktop/768px/mobile responsive, and zero leaks");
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
    // Ignore transient Windows profile lock.
  }
}
