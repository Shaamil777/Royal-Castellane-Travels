import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return nextResolve(new URL("../../" + specifier.slice(2) + ".ts", import.meta.url).href, context);
    }
    if (specifier.startsWith(".") && context.parentURL) {
      const source = new URL(specifier + ".ts", context.parentURL);
      if (source.protocol === "file:" && existsSync(source)) return nextResolve(source.href, context);
    }
    return nextResolve(specifier, context);
  },
});

const { inspectVideo } = await import("../../lib/cms/media-image.ts");
const { cloudinaryStorage } = await import("../../lib/cms/media-storage.ts");
const { writeMedia } = await import("../../lib/cms/media-http.ts");
const { getPublicHomeView } = await import("../../lib/cms/public-content.ts");

function fakeMp4Bytes(extraSize = 64) {
  const buf = Buffer.alloc(24 + extraSize);
  buf.writeUInt32BE(24, 0);
  buf.write("ftypisom", 4, "ascii");
  return buf;
}

function fakeWebmBytes(extraSize = 64) {
  const buf = Buffer.alloc(32 + extraSize);
  buf[0] = 0x1a;
  buf[1] = 0x45;
  buf[2] = 0xdf;
  buf[3] = 0xa3;
  buf.write("webm", 16, "ascii");
  return buf;
}

test("inspectVideo validates MP4 and WebM headers and rejects spoofed or invalid buffers", () => {
  const mp4 = inspectVideo(fakeMp4Bytes());
  assert.equal(mp4?.format, "mp4");
  const webm = inspectVideo(fakeWebmBytes());
  assert.equal(webm?.format, "webm");
  assert.equal(inspectVideo(Buffer.from("not a video file at all")), null);
  assert.equal(inspectVideo(Buffer.alloc(8)), null);
});

test("cloudinaryStorage uploadVideo posts signed request to /video/upload and validates metadata", async () => {
  let calledUrl = "";
  const storage = cloudinaryStorage(
    {
      CLOUDINARY_CLOUD_NAME: "rc-demo",
      CLOUDINARY_API_KEY: "test_key",
      CLOUDINARY_API_SECRET: "test_secret",
    },
    async (input, init) => {
      calledUrl = String(input);
      const form = init.body;
      const publicId = form.get("public_id");
      return Response.json({
        asset_id: "vid_asset_1234567890abcdef",
        asset_folder: "royal-castellane",
        public_id: publicId,
        resource_type: "video",
        type: "upload",
        version: 1712345678,
        format: "mp4",
        width: 1920,
        height: 1080,
        bytes: 88,
        secure_url: `https://res.cloudinary.com/rc-demo/video/upload/v1712345678/${publicId}.mp4`,
      });
    },
  );
  assert.ok(storage?.uploadVideo);
  const uploaded = await storage.uploadVideo(inspectVideo(fakeMp4Bytes()));
  assert.match(calledUrl, /\/v1_1\/rc-demo\/video\/upload$/);
  assert.equal(uploaded.resource_type, "video");
  assert.equal(uploaded.format, "mp4");
  assert.equal(uploaded.width, 1920);
  assert.equal(uploaded.height, 1080);
});

test("writeMedia accepts valid MP4 video uploads and registers resource_type=video", async () => {
  const origin = "https://cms.example.test";
  let registered = null;
  const permitId = "11111111-1111-4111-8111-111111111111";
  const mediaId = "22222222-2222-4222-8222-222222222222";
  const form = new FormData();
  form.set("file", new File([fakeMp4Bytes(128)], "kerala-aerial.mp4", { type: "video/mp4" }));
  form.set("alt", "Aerial view of Kerala backwaters at sunrise");

  const response = await writeMedia(
    new Request(origin + "/api/admin/media", {
      method: "POST",
      headers: { Origin: origin },
      body: form,
    }),
    {
      origin,
      auth: {
        identify: async () => ({ id: "33333333-3333-4333-8333-333333333333" }),
        findProfile: async () => ({
          id: "33333333-3333-4333-8333-333333333333",
          display_name: "Editor",
          role: "editor",
          is_active: true,
        }),
        signIn: async () => false,
        signOut: async () => {},
        content: {},
      },
      storage: {
        account: "rc-demo",
        upload: async () => {
          throw new Error("Should call uploadVideo, not upload");
        },
        uploadVideo: async () => ({
          asset_id: "vid_asset_1234567890abcdef",
          public_id: "royal-castellane/44444444-4444-4444-8444-444444444444",
          cloud_name: "rc-demo",
          url: "https://res.cloudinary.com/rc-demo/video/upload/v1/royal-castellane/44444444-4444-4444-8444-444444444444.mp4",
          format: "mp4",
          width: 1920,
          height: 1080,
          byte_size: 152,
          resource_type: "video",
        }),
        retrieve: async () => null,
        remove: async () => {},
      },
      server: async (action, _actor, payload) => {
        if (action === "budget") return permitId;
        if (action === "register") {
          registered = payload.values;
          return { id: mediaId, revision: 0 };
        }
        return null;
      },
    },
    () => true,
  );

  assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(body.id, mediaId);
  assert.equal(body.resource_type, "video");
  assert.equal(body.format, "mp4");
  assert.equal(registered.resource_type, "video");
});

test("getPublicHomeView maps published hero video when enabled and falls back to poster when disabled", async () => {
  const posterId = "55555555-5555-4555-8555-555555555555";
  const videoId = "66666666-6666-4666-8666-666666666666";
  const makeSnapshot = (videoEnabled) => ({
    schema_version: 1,
    generated_at: "2026-12-10T00:00:00Z",
    resources: {
      media: [
        {
          id: posterId,
          asset_key: "hero-poster",
          url: "/assets/images/royal-castellane/forest-coast.webp",
          alt: "Forest coastline",
          width: 1920,
          height: 960,
          position: 0,
        },
        {
          id: videoId,
          asset_key: "hero-video",
          url: "https://res.cloudinary.com/rc-demo/video/upload/v1/royal-castellane/66666666-6666-4666-8666-666666666666.mp4",
          alt: "Aerial travel reel",
          width: 1920,
          height: 1080,
          position: 1,
        },
      ],
      settings: [],
      phones: [],
      navigation: [],
      pages: [
        {
          id: "77777777-7777-4777-8777-777777777777",
          page_key: "home",
          title: "Royal Castellane Holidays",
          hero_media_id: posterId,
          hero_video_media_id: videoId,
          hero_video_enabled: videoEnabled,
          position: 0,
        },
      ],
      sections: [],
      section_items: [],
      destinations: [],
      leaders: [],
      categories: [],
      articles: [],
      article_blocks: [],
    },
  });

  const enabledView = await getPublicHomeView(makeSnapshot(true));
  assert.equal(enabledView.hero.videoEnabled, true);
  assert.equal(enabledView.hero.videoSources.length, 2);
  assert.equal(enabledView.hero.videoSources[0].type, "video/webm");
  assert.equal(enabledView.hero.videoSources[1].type, "video/mp4");
  assert.match(enabledView.hero.videoSources[0].src, /\/video\/upload\/q_auto,vc_auto,w_1920,c_limit\//);
  assert.equal(enabledView.hero.poster, "/assets/images/royal-castellane/forest-coast.webp");

  const disabledView = await getPublicHomeView(makeSnapshot(false));
  assert.equal(disabledView.hero.videoEnabled, false);
  assert.equal(disabledView.hero.videoSources.length, 0);
  assert.equal(disabledView.hero.poster, "/assets/images/royal-castellane/forest-coast.webp");
});

test("videoLimit enforces 50 MiB maximum while keeping image mediaLimit at 4 MiB", async () => {
  const { mediaLimit, videoLimit } = await import("../../lib/cms/media-image.ts");
  assert.equal(mediaLimit, 4 * 1024 * 1024);
  assert.equal(videoLimit, 50 * 1024 * 1024);

  // Under 25 MiB (e.g. 10 MiB) -> accepted
  const under25 = Buffer.alloc(10 * 1024 * 1024);
  fakeMp4Bytes().copy(under25);
  assert.equal(inspectVideo(under25)?.format, "mp4");

  // Between 25 and 50 MiB (30 MiB) -> accepted
  const mid30 = Buffer.alloc(30 * 1024 * 1024);
  fakeMp4Bytes().copy(mid30);
  assert.equal(inspectVideo(mid30)?.format, "mp4");

  // Exactly 50 MiB -> accepted
  const exact50 = Buffer.alloc(50 * 1024 * 1024);
  fakeWebmBytes().copy(exact50);
  assert.equal(inspectVideo(exact50)?.format, "webm");

  // Above 50 MiB (50 MiB + 1 byte) -> rejected
  const over50 = Buffer.alloc(50 * 1024 * 1024 + 1);
  fakeMp4Bytes().copy(over50);
  assert.equal(inspectVideo(over50), null);
});
