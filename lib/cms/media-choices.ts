import "server-only";

import type { ContentRepository } from "./content";
import type { ContentRow } from "./content-validation";
import { previewUrl } from "./media";
import { listEditorRows, type EditorField } from "./website-editor";

export type MediaChoice = {
  value: string;
  label: string;
  preview?: string;
  alt?: string;
  state?: "draft" | "published";
  format?: string;
  resourceType?: "image" | "video";
  width?: number;
  height?: number;
  assetKey?: string;
  focalX?: number | null;
  focalY?: number | null;
};

export async function editorMedia(repository: ContentRepository, canEdit = true) {
  const [published, drafts] = await Promise.all([
    listEditorRows(repository, "media", "published"), canEdit ? listEditorRows(repository, "media") : [],
  ]);
  return [...published, ...drafts].sort((a, b) => String(a.alt).localeCompare(String(b.alt)));
}

function formatFromUrl(url: unknown) {
  if (typeof url !== "string") return "other";
  const clean = url.split("?")[0]?.toLowerCase() ?? "";
  if (clean.endsWith(".jpg") || clean.endsWith(".jpeg")) return "jpg";
  if (clean.endsWith(".png")) return "png";
  if (clean.endsWith(".webp")) return "webp";
  if (clean.endsWith(".mp4")) return "mp4";
  if (clean.endsWith(".webm")) return "webm";
  return "other";
}

function resourceTypeFromUrl(url: unknown, format: string): "image" | "video" {
  if (format === "mp4" || format === "webm") return "video";
  if (typeof url === "string" && url.includes("/video/upload/")) return "video";
  return "image";
}

export function mediaField(field: EditorField, media: readonly ContentRow<"media">[]): EditorField {
  if (field.type !== "media") return field;
  const targetKind = field.mediaKind;
  const mapped = media
    .map((row) => {
      const format = formatFromUrl(row.url);
      const resourceType = resourceTypeFromUrl(row.url, format);
      return {
        value: row.id,
        label: String(row.alt || row.asset_key) + " (" + row.state + ")",
        preview: previewUrl(row.url),
        alt: String(row.alt ?? ""),
        state: row.state,
        format,
        ...(resourceType === "video" ? { resourceType: "video" as const } : {}),
        width: typeof row.width === "number" ? row.width : undefined,
        height: typeof row.height === "number" ? row.height : undefined,
        assetKey: typeof row.asset_key === "string" ? row.asset_key : undefined,
        focalX: typeof row.focal_x === "number" ? row.focal_x : null,
        focalY: typeof row.focal_y === "number" ? row.focal_y : null,
      };
    })
    .filter((choice) => !targetKind || (choice.resourceType ?? "image") === targetKind);
  const defaultHint =
    targetKind === "video"
      ? mapped.length
        ? "Choose an MP4 or WebM video from the media library, or upload a new one."
        : "No videos uploaded yet. Click Choose media to upload an MP4 or WebM hero video."
      : mapped.length
        ? "Choose an image from the media library."
        : "No media references are available yet.";
  return {
    ...field,
    options: mapped,
    hint: field.hint ?? defaultHint,
  };
}
