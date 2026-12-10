import "server-only";

import { checkCmsAccess } from "./access";
import type { AuthProvider } from "./auth/provider";
import { ContentError, type ContentRepository } from "./content";
import { isRevision, uuid } from "./content-validation";
import { fileLabel, inspectVideo, mediaLimit, raster, validateAlt, videoLimit } from "./media-image";
import { deleteMedia, mutation } from "./media";
import type { MediaServer } from "./media-server";
import type { MediaStorage } from "./media-storage";
import { checkDurableRateLimit, recordStructuredSecurityAudit } from "./durable-security";
import { privateJson, readAdminForm, sameOrigin } from "./request-security";

const maxBody = videoLimit + 65536;
const status = { invalid: 400, unauthenticated: 401, forbidden: 403, conflict: 409, unavailable: 503 };

async function multipart(request: Request): Promise<FormData | null> {
  const length = request.headers.get("content-length");
  if ((length && (!/^\d+$/.test(length) || Number(length) > maxBody)) || !request.body) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBody) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    return await new Response(Uint8Array.from(Buffer.concat(chunks)), {
      headers: { "Content-Type": request.headers.get("content-type")! },
    }).formData();
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

type Dependencies = {
  origin: string | null;
  auth: (AuthProvider & { content: ContentRepository }) | null;
  storage: MediaStorage | null;
  server: MediaServer | null;
};

const editFields = new Set(["alt", "focal_x", "focal_y", "clear_focal"]);

function parseFocalCoord(raw: FormDataEntryValue | null) {
  if (typeof raw !== "string") return { ok: false as const };
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true as const, value: null };
  if (!/^(100|[1-9]?\d)$/.test(trimmed)) return { ok: false as const };
  return { ok: true as const, value: Number(trimmed) };
}

export async function writeMedia(
  request: Request,
  { origin, auth, storage, server }: Dependencies,
  allowUpload?: (actorId: string) => boolean | Promise<boolean>,
) {
  if (!origin || !auth) return privateJson({ code: "unavailable" }, 503);
  if (!sameOrigin(request, origin)) return privateJson({ code: "forbidden" }, 403);
  const upload = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() === "multipart/form-data";
  const access = await checkCmsAccess(auth, "content:write");
  if (access.status !== 200) {
    return privateJson({ code: access.status === 401 ? "unauthenticated" : access.status === 403 ? "forbidden" : "unavailable" }, access.status);
  }
  try {
    if (upload) {
      if (!storage) return privateJson({ code: "unavailable", message: "Image storage is not configured." }, 503);
      if (!server) return privateJson({ code: "unavailable", message: "Media server authorization is not configured." }, 503);
      if (allowUpload) {
        if (!(await allowUpload(access.admin.id))) {
          return privateJson({ code: "limited", message: "Upload limit reached. Try again in a few minutes." }, 429);
        }
      } else {
        const limitDecision = await checkDurableRateLimit("media_upload", access.admin.id, 300, 8);
        if (!limitDecision.allowed) {
          if (limitDecision.unavailable) return privateJson({ code: "unavailable" }, 503);
          return privateJson({ code: "limited", message: "Upload limit reached. Try again in a few minutes." }, 429);
        }
      }
      const form = await multipart(request);
      const file = form?.get("file");
      const alt = validateAlt(form?.get("alt"));
      if (!form || form.getAll("file").length !== 1 || form.getAll("alt").length !== 1 ||
          Array.from(form.keys()).some((key) => key !== "file" && key !== "alt") ||
          !file || typeof file === "string" || !alt) {
        return privateJson({ code: "invalid", message: "Choose a valid image (up to 4 MiB) or video (up to 25 MiB) and enter alt text." }, 400);
      }
      const bytes = Buffer.from(await file.arrayBuffer());
      const looksLikeVideo =
        file.type === "video/mp4" ||
        file.type === "video/webm" ||
        /\.(mp4|webm)$/i.test(file.name);

      if (looksLikeVideo) {
        if (bytes.length > videoLimit) {
          return privateJson({ code: "invalid", message: "Choose an MP4 or WebM video up to 25 MiB." }, 400);
        }
        const video = inspectVideo(bytes);
        if (!video) {
          return privateJson({ code: "invalid", message: "Choose a valid MP4 or WebM video file within the size limits." }, 400);
        }
        if (!storage.uploadVideo) {
          return privateJson({ code: "unavailable", message: "Video storage is not configured." }, 503);
        }
        const permit = await server("budget", access.admin.id);
        if (permit === false) return privateJson({ code: "limited", message: "Upload limit reached. Try again in a few minutes." }, 429);
        if (typeof permit !== "string" || !uuid(permit)) throw new ContentError("unavailable");
        const asset = await storage.uploadVideo(video);
        const filename = fileLabel(file.name);
        const result = mutation(await server("register", access.admin.id, { permit, values: { ...asset, resource_type: "video", alt, filename } }));
        void recordStructuredSecurityAudit({
          eventType: "media_uploaded",
          actorId: access.admin.id,
          targetResource: "media",
          outcome: "success",
          sourceContext: "admin_media",
        });
        return privateJson({ ...result, url: asset.url, format: asset.format, resource_type: "video", width: asset.width, height: asset.height, filename, alt }, 201);
      }

      if (file.size > mediaLimit) {
        return privateJson({ code: "invalid", message: "Choose an image up to 4 MiB and enter valid alt text." }, 400);
      }
      const image = raster(bytes);
      if (!image) return privateJson({ code: "invalid", message: "Choose a valid JPEG, PNG, or WebP image within the size limits." }, 400);
      const permit = await server("budget", access.admin.id);
      if (permit === false) return privateJson({ code: "limited", message: "Upload limit reached. Try again in a few minutes." }, 429);
      if (typeof permit !== "string" || !uuid(permit)) throw new ContentError("unavailable");
      const asset = await storage.upload(image);
      // Do not delete immediately on a database error: the insert may have committed
      // and the response may have been lost. Operators can reconcile unregistered assets.
      const filename = fileLabel(file.name);
      const result = mutation(await server("register", access.admin.id, { permit, values: { ...asset, alt, filename } }));
      void recordStructuredSecurityAudit({
        eventType: "media_uploaded",
        actorId: access.admin.id,
        targetResource: "media",
        outcome: "success",
        sourceContext: "admin_media",
      });
      return privateJson(result, 201);
    }
    const form = await readAdminForm(request);
    const kind = form?.get("kind");
    const rawId = form?.get("id");
    const rawRevision = form?.get("revision");
    const revision = Number(rawRevision);
    if (!form || !rawId || !uuid(rawId) || !rawRevision || !/^\d+$/.test(rawRevision) || !isRevision(revision) ||
        (kind !== "edit" && kind !== "delete") || new Set(form.keys()).size !== [...form.keys()].length ||
        Array.from(form.keys()).some((key) => !["kind", "id", "revision", ...(kind === "edit" ? [...editFields] : [])].includes(key))) {
      return privateJson({ code: "invalid" }, 400);
    }
    const id = rawId.toLowerCase();
    if (kind === "delete") {
      if (!access.admin.permissions.includes("content:delete")) return privateJson({ code: "forbidden" }, 403);
      if (!server) return privateJson({ code: "unavailable", message: "Media server authorization is not configured." }, 503);
      const deleted = await deleteMedia(auth.content, server, access.admin.id, id, revision, storage);
      void recordStructuredSecurityAudit({
        eventType: "media_deleted",
        actorId: access.admin.id,
        targetResource: "media",
        outcome: "success",
        correlationId: id,
        sourceContext: "admin_media",
      });
      return privateJson(deleted);
    }
    const supplied = form.get("alt");
    const alt = validateAlt(supplied);
    if (supplied !== null && !alt) return privateJson({ code: "invalid", message: "Enter alt text without markup." }, 400);

    const clearFocal = form.get("clear_focal") === "1";
    const rawFx = form.get("focal_x");
    const rawFy = form.get("focal_y");
    const values: Record<string, unknown> = alt ? { alt } : {};

    if (clearFocal) {
      values.focal_x = null;
      values.focal_y = null;
    } else if (rawFx !== null || rawFy !== null) {
      if (rawFx === null || rawFy === null) {
        return privateJson({ code: "invalid", message: "Provide both focal X and focal Y coordinates (0–100)." }, 400);
      }
      const fx = parseFocalCoord(rawFx);
      const fy = parseFocalCoord(rawFy);
      if (!fx.ok || !fy.ok || (fx.value === null) !== (fy.value === null)) {
        return privateJson({ code: "invalid", message: "Provide valid focal coordinates between 0 and 100." }, 400);
      }
      values.focal_x = fx.value;
      values.focal_y = fy.value;
    }

    return privateJson(mutation(await auth.content.media("edit", { id, revision, values })));
  } catch (error) {
    const code = error instanceof ContentError ? error.code : "unavailable";
    return privateJson({
      code,
      ...(code === "conflict" && { message: "This image is in use, published, or has changed. Reload to review its current details." }),
    }, status[code]);
  }
}
