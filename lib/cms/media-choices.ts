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
  return "other";
}

export function mediaField(field: EditorField, media: readonly ContentRow<"media">[]): EditorField {
  if (field.type !== "media") return field;
  return {
    ...field,
    options: media.map((row) => ({
      value: row.id,
      label: String(row.alt || row.asset_key) + " (" + row.state + ")",
      preview: previewUrl(row.url),
      alt: String(row.alt ?? ""),
      state: row.state,
      format: formatFromUrl(row.url),
      width: typeof row.width === "number" ? row.width : undefined,
      height: typeof row.height === "number" ? row.height : undefined,
      assetKey: typeof row.asset_key === "string" ? row.asset_key : undefined,
      focalX: typeof row.focal_x === "number" ? row.focal_x : null,
      focalY: typeof row.focal_y === "number" ? row.focal_y : null,
    })),
    hint: media.length ? "Choose an image from the media library." : "No media references are available yet.",
  };
}
