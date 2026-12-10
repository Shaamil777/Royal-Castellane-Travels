import "server-only";

import { randomUUID } from "node:crypto";
import { homeContent } from "../../content/home";
import { ContentError, type ContentRepository } from "./content";
import { isRevision, uuid, type ContentRow } from "./content-validation";
import { previewUrl } from "./media";
import { editorMedia, mediaField, type MediaChoice } from "./media-choices";
import { fieldsOf, listEditorRows } from "./website-editor";

export type GalleryItemStatus = "published" | "draft_new" | "draft_modified" | "draft_removed";

export type GalleryWorkspaceItem = {
  itemKey: string;
  draftId: string | null;
  draftRevision: number | null;
  publishedId: string | null;
  mediaId: string;
  previewUrl: string | null;
  label: string;
  caption: string;
  position: number;
  visible: boolean;
  status: GalleryItemStatus;
};

export type GalleryWorkspaceData = {
  items: GalleryWorkspaceItem[];
  mediaOptions: MediaChoice[];
  counts: {
    published: number;
    draftNew: number;
    draftModified: number;
    draftRemoved: number;
  };
};

export class GalleryFieldError extends Error {
  readonly detail: string;
  constructor(detail: string) {
    super(detail);
    this.name = "GalleryFieldError";
    this.detail = detail;
  }
}

function cleanText(raw: unknown, maxLen: number, label: string, required: boolean): string | null {
  if (raw === undefined || raw === null) {
    if (required) throw new GalleryFieldError(`Enter ${label}.`);
    return null;
  }
  if (typeof raw !== "string") throw new GalleryFieldError(`Invalid ${label}.`);
  const trimmed = raw.trim();
  if (!trimmed) {
    if (required) throw new GalleryFieldError(`Enter ${label}.`);
    return null;
  }
  if (Array.from(trimmed).length > maxLen || /<[!?/A-Za-z]|\0/.test(trimmed)) {
    throw new GalleryFieldError(`${label} contains unsupported characters or is too long.`);
  }
  return trimmed;
}

async function assertMediaExists(repository: ContentRepository, mediaId: string) {
  if (!uuid(mediaId)) throw new GalleryFieldError("Choose a valid image from the Media Library.");
  const [draftRows, pubRows] = await Promise.all([
    repository.list("media", "draft", { id: mediaId, limit: 1 }),
    repository.list("media", "published", { id: mediaId, limit: 1 }),
  ]);
  const media = draftRows[0] ?? pubRows[0];
  if (!media) throw new GalleryFieldError("The selected image could not be found in the Media Library.");
  const url = String(media.url ?? "").toLowerCase();
  if (url.includes("/video/upload/") || url.endsWith(".mp4") || url.endsWith(".webm")) {
    throw new GalleryFieldError("Travel Gallery entries must be images (JPEG, PNG, or WebP).");
  }
  return media;
}

async function loadGalleryRecords(repository: ContentRepository) {
  const [pagesDraft, pagesPub, sectionsDraft, sectionsPub, itemsDraft, itemsPub, media] = await Promise.all([
    listEditorRows(repository, "pages", "draft"),
    listEditorRows(repository, "pages", "published"),
    listEditorRows(repository, "sections", "draft"),
    listEditorRows(repository, "sections", "published"),
    listEditorRows(repository, "section_items", "draft"),
    listEditorRows(repository, "section_items", "published"),
    editorMedia(repository),
  ]);

  const homePageDraft = pagesDraft.find((p) => p.page_key === "home");
  const homePagePub = pagesPub.find((p) => p.page_key === "home");

  const gallerySecDraft = homePageDraft
    ? sectionsDraft.find((s) => s.page_id === homePageDraft.id && s.section_key === "gallery")
    : undefined;
  const gallerySecPub = homePagePub
    ? sectionsPub.find((s) => s.page_id === homePagePub.id && s.section_key === "gallery")
    : undefined;

  const draftItems = gallerySecDraft ? itemsDraft.filter((i) => i.section_id === gallerySecDraft.id) : [];
  const pubItems = gallerySecPub ? itemsPub.filter((i) => i.section_id === gallerySecPub.id && i.visible === true) : [];

  return {
    homePageDraft,
    homePagePub,
    gallerySecDraft,
    gallerySecPub,
    draftItems,
    pubItems,
    media,
  };
}

type BaselineGalleryPhoto = {
  itemKey: string;
  assetKey: string;
  src: string;
  src2x?: string;
  width: number;
  height: number;
  width2x?: number;
  alt: string;
  position: number;
};

export function baselineGalleryPhotos(): BaselineGalleryPhoto[] {
  return homeContent.gallery.items.map((item, index) => {
    const fileStem = item.src.split("/").pop()?.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9-]+/g, "-") || `photo-${index + 1}`;
    return {
      itemKey: `baseline-${fileStem}`,
      assetKey: fileStem,
      src: item.src,
      src2x: item.src2x,
      width: item.width,
      height: item.height,
      width2x: item.width2x,
      alt: item.alt,
      position: (index + 1) * 10,
    };
  });
}

export async function readGalleryWorkspace(repository: ContentRepository): Promise<GalleryWorkspaceData> {
  const { draftItems, pubItems, media } = await loadGalleryRecords(repository);
  const mediaById = new Map(media.map((m) => [m.id, m]));

  const pubByKey = new Map<string, ContentRow<"section_items">>();
  for (const row of pubItems) {
    pubByKey.set(String(row.item_key), row);
  }
  const draftByKey = new Map<string, ContentRow<"section_items">>();
  for (const row of draftItems) {
    draftByKey.set(String(row.item_key), row);
  }

  const allBaselineByKey = new Map<string, BaselineGalleryPhoto>();
  for (const photo of baselineGalleryPhotos()) {
    allBaselineByKey.set(photo.itemKey, photo);
  }
  const useLiveBaseline = pubItems.length === 0;
  const baselineByKey = useLiveBaseline ? allBaselineByKey : new Map<string, BaselineGalleryPhoto>();

  const allKeys = new Set([...baselineByKey.keys(), ...pubByKey.keys(), ...draftByKey.keys()]);
  const merged: GalleryWorkspaceItem[] = [];

  let published = 0;
  let draftNew = 0;
  let draftModified = 0;
  let draftRemoved = 0;

  for (const itemKey of allKeys) {
    const pub = pubByKey.get(itemKey);
    const drf = draftByKey.get(itemKey);
    const base = baselineByKey.get(itemKey);
    const active = drf ?? pub;

    // Skip draft-only hidden items that have neither a published DB row nor a live baseline counterpart
    if (!pub && !base && drf && drf.visible === false) continue;

    if (!active && base) {
      // Unmodified live homepage baseline photograph (not yet adopted into draft)
      published += 1;
      merged.push({
        itemKey,
        draftId: null,
        draftRevision: null,
        publishedId: null,
        mediaId: "",
        previewUrl: base.src,
        label: base.alt,
        caption: "",
        position: base.position,
        visible: true,
        status: "published",
      });
      continue;
    }

    if (!active) continue;

    const mediaId = typeof active.media_id === "string" ? active.media_id : "";
    const mediaRow = mediaId ? mediaById.get(mediaId) : undefined;
    const baselineFallback = base ?? allBaselineByKey.get(itemKey);
    const resolvedPreview = mediaRow ? (previewUrl(mediaRow.url) ?? null) : (baselineFallback?.src ?? null);
    const resolvedLabel = typeof active.label === "string" ? active.label : (typeof mediaRow?.alt === "string" ? mediaRow.alt : (baselineFallback?.alt ?? "Gallery photograph"));
    const resolvedCaption = typeof active.body === "string" ? active.body : "";
    const resolvedPos = typeof active.position === "number" ? active.position : (base?.position ?? 0);

    let status: GalleryItemStatus;
    if (drf && !pub && !base) {
      status = "draft_new";
      draftNew += 1;
    } else if (drf && (pub || base) && drf.visible === false) {
      status = "draft_removed";
      draftRemoved += 1;
    } else if (drf && pub) {
      status = "draft_modified";
      draftModified += 1;
    } else if (drf && base) {
      const sameAsBaseline =
        resolvedLabel === base.alt &&
        resolvedCaption === "" &&
        resolvedPos === base.position &&
        (resolvedPreview === base.src || mediaRow?.asset_key === base.assetKey);
      if (sameAsBaseline) {
        status = "published";
        published += 1;
      } else {
        status = "draft_modified";
        draftModified += 1;
      }
    } else {
      status = "published";
      published += 1;
    }

    merged.push({
      itemKey,
      draftId: drf?.id ?? null,
      draftRevision: drf?.revision ?? null,
      publishedId: pub?.id ?? null,
      mediaId,
      previewUrl: resolvedPreview,
      label: resolvedLabel,
      caption: resolvedCaption,
      position: resolvedPos,
      visible: active.visible === true,
      status,
    });
  }

  merged.sort((a, b) => a.position - b.position || a.itemKey.localeCompare(b.itemKey));

  const mediaOptions =
    (mediaField({ key: "media_id", label: "Gallery image", type: "media", mediaKind: "image" }, media).options as MediaChoice[] | undefined) ??
    [];

  return {
    items: merged,
    mediaOptions,
    counts: { published, draftNew, draftModified, draftRemoved },
  };
}

async function ensureGalleryDraftSection(repository: ContentRepository) {
  const state = await loadGalleryRecords(repository);
  let homePageDraft = state.homePageDraft;
  if (!homePageDraft) {
    const basePage = state.homePagePub
      ? fieldsOf(state.homePagePub)
      : {
          page_key: "home",
          title: "Royal Castellane Holidays",
          visible: true,
          position: 0,
        };
    homePageDraft = await repository.save("pages", basePage);
  }

  let gallerySecDraft = state.gallerySecDraft;
  if (!gallerySecDraft) {
    const baseSec = state.gallerySecPub
      ? { ...fieldsOf(state.gallerySecPub), page_id: homePageDraft.id }
      : {
          page_id: homePageDraft.id,
          section_key: "gallery",
          heading: "See Our Travel Photography",
          visible: true,
          position: 40,
        };
    gallerySecDraft = await repository.save("sections", baseSec);
  }

  // If no published CMS gallery items exist yet, safely adopt the live homepage baseline
  // photographs into draft section_items (reusing existing media by asset_key/url when present,
  // or referencing the built-in baseline asset via item_key with media_id: null so we never
  // call cms_content_save('media', ...), which is restricted to the Cloudinary upload workflow).
  let draftItems = state.draftItems;
  if (state.pubItems.length === 0) {
    const existingKeys = new Set(draftItems.map((r) => String(r.item_key)));
    const mediaByAssetKey = new Map(state.media.map((m) => [String(m.asset_key), m]));
    const mediaByUrl = new Map(state.media.map((m) => [String(m.url), m]));
    let adoptedAny = false;

    for (const photo of baselineGalleryPhotos()) {
      if (existingKeys.has(photo.itemKey)) continue;
      const existingMedia = mediaByAssetKey.get(photo.assetKey) ?? mediaByUrl.get(photo.src);
      const created = await repository.save("section_items", {
        section_id: gallerySecDraft.id,
        item_key: photo.itemKey,
        label: photo.alt,
        body: null,
        href: null,
        media_id: existingMedia ? existingMedia.id : null,
        position: photo.position,
        visible: true,
      });
      draftItems = [...draftItems, created];
      existingKeys.add(photo.itemKey);
      adoptedAny = true;
    }

    if (adoptedAny) {
      draftItems = (await listEditorRows(repository, "section_items", "draft")).filter(
        (i) => i.section_id === gallerySecDraft.id,
      );
    }
  }

  return {
    gallerySecDraft,
    draftItems,
    pubItems: state.pubItems,
  };
}

export async function addGalleryImageDraft(
  repository: ContentRepository,
  input: { mediaId: unknown; label: unknown; caption?: unknown },
): Promise<{ id: string; revision: number; itemKey: string }> {
  if (typeof input.mediaId !== "string" || !uuid(input.mediaId)) {
    throw new GalleryFieldError("Select or upload a gallery image first.");
  }
  const media = await assertMediaExists(repository, input.mediaId);
  const label = cleanText(input.label, 180, "image title or alt text", false) ?? String(media.alt || "Travel photograph");
  const caption = cleanText(input.caption, 1000, "caption", false);

  const { gallerySecDraft, draftItems, pubItems } = await ensureGalleryDraftSection(repository);
  const allPositions = [...pubItems, ...draftItems].map((row) => (typeof row.position === "number" ? row.position : 0));
  const nextPosition = allPositions.length > 0 ? Math.min(1000000, Math.max(...allPositions) + 10) : 10;
  const itemKey = `gallery-${randomUUID().slice(0, 8)}`;

  const saved = await repository.save("section_items", {
    section_id: gallerySecDraft.id,
    item_key: itemKey,
    label,
    body: caption,
    href: null,
    media_id: input.mediaId.toLowerCase(),
    position: nextPosition,
    visible: true,
  });

  return { id: saved.id, revision: saved.revision, itemKey };
}

export async function updateGalleryImageDraft(
  repository: ContentRepository,
  input: { itemKey: unknown; mediaId: unknown; label: unknown; caption?: unknown; revision?: unknown },
): Promise<{ id: string; revision: number }> {
  const itemKey = cleanText(input.itemKey, 120, "gallery entry key", true)!;
  const label = cleanText(input.label, 180, "image title or alt text", true)!;
  const caption = cleanText(input.caption, 1000, "caption", false);

  const { gallerySecDraft, draftItems, pubItems } = await ensureGalleryDraftSection(repository);
  const existingDraft = draftItems.find((row) => row.item_key === itemKey);
  const existingPub = pubItems.find((row) => row.item_key === itemKey);

  if (!existingDraft && !existingPub) {
    throw new ContentError("conflict");
  }
  if (existingDraft && input.revision !== undefined && input.revision !== null) {
    if (!isRevision(input.revision) || existingDraft.revision !== input.revision) {
      throw new ContentError("conflict");
    }
  }

  const base = existingDraft ? fieldsOf(existingDraft) : fieldsOf(existingPub!);
  const requestedMediaId = typeof input.mediaId === "string" && input.mediaId.trim() ? input.mediaId.trim() : null;
  const isBaselineKey = baselineGalleryPhotos().some((p) => p.itemKey === itemKey);
  const effectiveMediaId = requestedMediaId ?? (typeof base.media_id === "string" ? base.media_id : null);
  if (requestedMediaId) {
    if (!uuid(requestedMediaId)) throw new GalleryFieldError("Select a valid gallery image.");
    await assertMediaExists(repository, requestedMediaId);
  } else if (!effectiveMediaId && !isBaselineKey) {
    throw new GalleryFieldError("Select a valid gallery image.");
  }

  const saved = await repository.save(
    "section_items",
    {
      ...base,
      section_id: gallerySecDraft.id,
      item_key: itemKey,
      label,
      body: caption,
      media_id: effectiveMediaId ? effectiveMediaId.toLowerCase() : null,
      visible: true,
    },
    existingDraft ? { id: existingDraft.id, revision: existingDraft.revision } : undefined,
  );
  return { id: saved.id, revision: saved.revision };
}

export async function reorderGalleryDraft(
  repository: ContentRepository,
  orderedKeys: unknown,
): Promise<{ updated: number }> {
  if (!Array.isArray(orderedKeys) || orderedKeys.length === 0 || orderedKeys.length > 100) {
    throw new GalleryFieldError("Provide a valid gallery display order.");
  }
  const cleanKeys = orderedKeys.filter((k): k is string => typeof k === "string" && k.trim().length > 0);
  if (cleanKeys.length !== orderedKeys.length || new Set(cleanKeys).size !== cleanKeys.length) {
    throw new GalleryFieldError("Gallery order contains duplicate or invalid entries.");
  }

  const { gallerySecDraft, draftItems, pubItems } = await ensureGalleryDraftSection(repository);
  const draftByKey = new Map(draftItems.map((r) => [String(r.item_key), r]));
  const pubByKey = new Map(pubItems.map((r) => [String(r.item_key), r]));

  let updated = 0;
  for (let i = 0; i < cleanKeys.length; i++) {
    const key = cleanKeys[i];
    const targetPosition = (i + 1) * 10;
    const drf = draftByKey.get(key);
    const pub = pubByKey.get(key);
    const current = drf ?? pub;
    if (!current) continue;
    if (current.position === targetPosition && drf) continue;
    if (!drf && pub && pub.position === targetPosition) continue;

    await repository.save(
      "section_items",
      {
        ...fieldsOf(current),
        section_id: gallerySecDraft.id,
        item_key: key,
        position: targetPosition,
      },
      drf ? { id: drf.id, revision: drf.revision } : undefined,
    );
    updated += 1;
  }

  return { updated };
}

export async function removeGalleryImageDraft(
  repository: ContentRepository,
  input: { itemKey: unknown; revision?: unknown },
  options: { canDelete: boolean },
): Promise<{ removed: "deleted" | "marked_hidden" }> {
  const itemKey = cleanText(input.itemKey, 120, "gallery entry key", true)!;
  const { gallerySecDraft, draftItems, pubItems } = await ensureGalleryDraftSection(repository);
  const existingDraft = draftItems.find((row) => row.item_key === itemKey);
  const existingPub = pubItems.find((row) => row.item_key === itemKey);

  if (!existingDraft && !existingPub) {
    throw new ContentError("conflict");
  }
  if (existingDraft && input.revision !== undefined && input.revision !== null) {
    if (!isRevision(input.revision) || existingDraft.revision !== input.revision) {
      throw new ContentError("conflict");
    }
  }

  const isBaselineItem = pubItems.length === 0 && baselineGalleryPhotos().some((p) => p.itemKey === itemKey);

  // Draft-only entry (neither published in DB nor part of the live homepage baseline):
  // delete the draft row when authorized (media asset is preserved).
  if (existingDraft && !existingPub && !isBaselineItem && options.canDelete) {
    await repository.deleteDraft("section_items", existingDraft.id, existingDraft.revision);
    return { removed: "deleted" };
  }

  // Published entry (or editor without hard-delete): mark hidden in draft only.
  const base = existingDraft ? fieldsOf(existingDraft) : fieldsOf(existingPub!);
  await repository.save(
    "section_items",
    {
      ...base,
      section_id: gallerySecDraft.id,
      item_key: itemKey,
      visible: false,
    },
    existingDraft ? { id: existingDraft.id, revision: existingDraft.revision } : undefined,
  );
  return { removed: "marked_hidden" };
}

export async function restoreGalleryImageDraft(
  repository: ContentRepository,
  input: { itemKey: unknown },
): Promise<{ id: string; revision: number }> {
  const itemKey = cleanText(input.itemKey, 120, "gallery entry key", true)!;
  const { gallerySecDraft, draftItems } = await ensureGalleryDraftSection(repository);
  const existingDraft = draftItems.find((row) => row.item_key === itemKey);
  if (!existingDraft) throw new ContentError("conflict");

  const saved = await repository.save(
    "section_items",
    {
      ...fieldsOf(existingDraft),
      section_id: gallerySecDraft.id,
      item_key: itemKey,
      visible: true,
    },
    { id: existingDraft.id, revision: existingDraft.revision },
  );
  return { id: saved.id, revision: saved.revision };
}
