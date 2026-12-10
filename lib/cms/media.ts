import "server-only";

import { ContentError, type ContentRepository } from "./content";
import { isRevision, isState, object, uuid } from "./content-validation";
import type { MediaServer } from "./media-server";
import type { MediaStorage } from "./media-storage";

export const mediaPath = "/admin/media";
export const mediaPageSize = 16;
export type MediaItem = {
  id: string;
  state: "draft" | "published";
  revision: number;
  url: string;
  alt: string;
  width: number;
  height: number;
  created_at: string;
  filename: string;
  format: string;
  resource_type?: "image" | "video";
  byte_size: number | null;
  deleting: boolean;
  used: boolean;
  focal_x?: number | null;
  focal_y?: number | null;
  responsive_url?: string | null;
  responsive_width?: number | null;
};

export type MediaUsage = { record_id: string; resource: string; state: "draft" | "published"; slot: string; label: string };
export type MediaMutation = { id: string; revision: number; deleted?: boolean };

export function isVideoMedia(item: { format?: string; resource_type?: string; url?: string }): boolean {
  if (item.resource_type === "video") return true;
  if (item.format === "mp4" || item.format === "webm") return true;
  if (typeof item.url === "string") {
    const clean = item.url.split("?")[0]?.toLowerCase() ?? "";
    if (clean.endsWith(".mp4") || clean.endsWith(".webm") || clean.includes("/video/upload/")) return true;
  }
  return false;
}

export function previewUrl(url: unknown) {
  if (typeof url !== "string" || url.length > 2048 || /[\s\\<>]/.test(url)) return undefined;
  if (/^\/assets\/[a-zA-Z0-9._/@%+-]+$/.test(url) && !/(^|\/)\.\.(\/|$)/.test(url)) return url;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" && !parsed.username && !parsed.password) return url;
  } catch {
    return undefined;
  }
}

function validFocalPair(data: Record<string, unknown>) {
  const fx = data.focal_x;
  const fy = data.focal_y;
  if ((fx === undefined || fx === null) && (fy === undefined || fy === null)) return true;
  return Number.isInteger(fx) && Number(fx) >= 0 && Number(fx) <= 100 &&
    Number.isInteger(fy) && Number(fy) >= 0 && Number(fy) <= 100;
}

function validResponsivePair(data: Record<string, unknown>) {
  const ru = data.responsive_url;
  const rw = data.responsive_width;
  if ((ru === undefined || ru === null) && (rw === undefined || rw === null)) return true;
  return !!previewUrl(ru) && Number.isInteger(rw) && Number(rw) >= 1 && Number(rw) <= 20000;
}

function isItem(data: unknown): data is MediaItem {
  return object(data) && typeof data.id === "string" && uuid(data.id) && isState(data.state) && isRevision(data.revision) &&
    !!previewUrl(data.url) && typeof data.alt === "string" && Number.isInteger(data.width) && Number.isInteger(data.height) &&
    typeof data.created_at === "string" && Number.isFinite(Date.parse(data.created_at)) &&
    typeof data.filename === "string" && typeof data.format === "string" &&
    (data.byte_size === null || Number.isInteger(data.byte_size)) && typeof data.deleting === "boolean" && typeof data.used === "boolean" &&
    validFocalPair(data) && validResponsivePair(data);
}

export async function mediaList(repo: ContentRepository, filters: Record<string, string | number>, id?: string) {
  const rows = await repo.media("list", { id, values: filters });
  if (!Array.isArray(rows) || rows.length > mediaPageSize + 1 || !rows.every(isItem)) throw new ContentError("unavailable");
  return rows;
}

export async function mediaUsage(repo: ContentRepository, id: string): Promise<MediaUsage[]> {
  const rows = await repo.media("usage", { id });
  if (!Array.isArray(rows) || rows.some((row) => !object(row) || !uuid(row.record_id) || !isState(row.state) ||
      typeof row.label !== "string" || typeof row.resource !== "string" || typeof row.slot !== "string")) {
    throw new ContentError("unavailable");
  }
  return rows;
}

export function mutation(data: unknown): MediaMutation {
  if (!object(data) || typeof data.id !== "string" || !uuid(data.id) || !isRevision(data.revision)) {
    throw new ContentError("unavailable");
  }
  return { id: data.id, revision: data.revision, ...(data.deleted === true ? { deleted: true } : {}) };
}

export async function deleteMedia(repo: ContentRepository, server: MediaServer, actorId: string, id: string, revision: number, storage: MediaStorage | null) {
  const [item] = await mediaList(repo, {}, id);
  if (!item || item.revision !== revision || item.state !== "draft") throw new ContentError("conflict");
  const references = await mediaUsage(repo, id);
  if (references.length) throw new ContentError("conflict");

  // Allow local draft records to be removed with no storage configuration. Registered
  // assets must remain intact until their provider is available.
  if (item.byte_size !== null && !storage) throw new ContentError("unavailable");
  const result = await server("reserve", actorId, { id, revision });
  const reserved = mutation(result);
  if (reserved.deleted) return reserved;
  if (!storage || !object(result) || typeof result.asset_id !== "string" || typeof result.public_id !== "string" ||
      typeof result.cloud_name !== "string" || result.cloud_name !== storage.account || result.url !== item.url) {
    throw new ContentError("unavailable");
  }
  await storage.remove({ asset_id: result.asset_id, public_id: result.public_id, cloud_name: result.cloud_name, url: item.url });
  const finished = mutation(await server("finish", actorId, { id, revision: reserved.revision }));
  if (!finished.deleted) throw new ContentError("unavailable");
  return finished;
}
