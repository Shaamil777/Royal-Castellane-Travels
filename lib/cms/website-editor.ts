import "server-only";

import { randomUUID } from "node:crypto";
import { mainNav, visibleNav } from "../../content/site";
import { ContentError, type ContentRepository } from "./content";
import { isRevision, parseWrite, uuid, type ContentResource, type ContentRow, type ContentState } from "./content-validation";

export const editorAreas = {
  home: "Homepage",
  about: "About page",
  contact: "Contact page",
  settings: "Website settings",
} as const;
export type EditorArea = keyof typeof editorAreas;
export function isEditorArea(value: string): value is EditorArea {
  return Object.hasOwn(editorAreas, value);
}

const footer = {
  brand: "Brand and introduction",
  "quick-links": "Quick links",
  company: "Company information",
  contact: "Contact information",
  gallery: "Gallery",
  copyright: "Copyright",
};
export const pageSections = {
  home: { hero: "Hero", destinations: "Destinations", booking: "Booking form", about: "About introduction",
    gallery: "Gallery", leadership: "Leadership", rating: "Google rating", promo: "Trip-planning call to action" },
  about: { intro: "Introduction", rating: "Google rating", leadership: "Leadership", cta: "Trip-planning call to action" },
  contact: { intro: "Introduction", details: "Contact details", form: "Enquiry form", location: "Office and directions" },
  settings: footer,
} satisfies Record<EditorArea, Record<string, string>>;

export const approvedDestinations = [
  ...visibleNav(mainNav).map(({ href, label }) => ({ value: href, label })),
  { value: "/contact#send-enquiry", label: "Contact enquiry form" },
];
export const placements = [
  { value: "main", label: "Main navigation" },
  { value: "footer", label: "Footer navigation" },
  { value: "header-cta", label: "Header call to action" },
  { value: "social", label: "Social links" },
] as const;

type Choice = { value: string; label: string; preview?: string; alt?: string; format?: string; resourceType?: "image" | "video" };
export type EditorField = {
  key: string;
  label: string;
  type?: "textarea" | "number" | "email" | "tel" | "destination" | "select" | "media" | "category" | "date" | "list-items";
  mediaKind?: "image" | "video";
  required?: boolean;
  maxLength?: number;
  min?: number;
  max?: number;
  step?: string;
  options?: readonly Choice[];
  hint?: string;
};
export const title = (key: string, label: string, required = false): EditorField => ({ key, label, required, maxLength: 180 });
export const line = (key: string, label: string): EditorField => ({ key, label, maxLength: 1000 });
export const body = (key: string, label: string, maxLength = 12000): EditorField => ({ key, label, type: "textarea", maxLength });
export const dest = (key: string, label: string, required = false): EditorField => ({ key, label, type: "destination", required });
export const visibility: EditorField = {
  key: "visible", label: "Visibility", type: "select", required: true,
  options: [{ value: "true", label: "Visible" }, { value: "false", label: "Hidden" }],
};
export const ordering: EditorField = {
  key: "position", label: "Position", type: "number", required: true, hint: "Lower numbers appear first.",
};
const seo: readonly EditorField[] = [
  {
    ...title("seo_title", "SEO title"),
    hint: "Optional browser tab and search result title (50–60 characters recommended). Leave blank to use the default title.",
  },
  {
    ...body("seo_description", "SEO description", 1000),
    hint: "Optional summary shown in Google search results (120–160 characters recommended). Leave blank to use the default description.",
  },
];
export const identityFields = [
  title("name", "Website name", true), title("short_name", "Short name"), line("tagline", "Tagline"),
  title("location", "Location"), title("category", "Business category"),
];
export const contactFields: readonly EditorField[] = [
  line("address", "Office address"),
  { ...line("email", "Public email"), type: "email" },
  { ...title("whatsapp_number", "WhatsApp number"), type: "tel", hint: "Include the country code. Use digits only, without a plus sign." },
  line("whatsapp_greeting", "WhatsApp greeting"),
];
export const ratingFields: readonly EditorField[] = [
  { key: "google_rating", label: "Google rating", type: "number", min: 0, max: 5, step: "0.1", hint: "Rating out of 5 (up to 2 decimal places, e.g. 4.9)." },
  { key: "google_review_count", label: "Google review count", type: "number", min: 0, max: 2147483647, hint: "Whole number of published Google reviews." },
  { key: "google_reviews_url", label: "Google reviews URL", maxLength: 2048, hint: "HTTPS link to your Google Business profile or reviews." },
];
export const defaultSeoFields = seo;
export const socialImage: EditorField = {
  key: "social_media_id",
  label: "Social sharing image",
  type: "media",
  hint: "Optional preview image shown when shared on WhatsApp, Facebook, or LinkedIn (1200×630 recommended). Leave blank to use the default.",
};

const schemas = {
  page: [
    title("title", "Page title", true),
    ...seo,
    {
      key: "hero_media_id",
      label: "Hero image",
      type: "media",
      hint: "Main banner background image displayed at the top of the page.",
    },
    socialImage,
    visibility,
  ],
  section: [
    title("eyebrow", "Small heading"), title("heading", "Heading"), title("subheading", "Subheading"), body("body", "Description"),
    title("cta_label", "Primary button label"), dest("cta_href", "Primary button destination"),
    title("secondary_label", "Secondary label"), dest("secondary_href", "Secondary destination"), ordering, visibility,
  ],
  item: [
    { key: "item_key", label: "Item key", maxLength: 120, hint: "Optional identifier (e.g. front, back). Leave blank to generate one." },
    title("label", "Label"), body("body", "Description"), dest("href", "Link destination"), { key: "media_id", label: "Section item image", type: "media" }, ordering, visibility,
  ],
  settings: [...identityFields, ...contactFields, ...ratingFields, ...seo, socialImage],
  contact: contactFields,
  phone: [
    title("label", "Label"), { ...title("number", "Phone number", true), type: "tel", hint: "Use + followed by the country code and number." },
    title("display", "Display text", true),
    { key: "is_primary", label: "Phone role", type: "select", required: true,
      options: [{ value: "false", label: "Additional" }, { value: "true", label: "Primary" }] },
    ordering, visibility,
  ],
  navigation: [title("label", "Link label", true), dest("href", "Destination", true), title("footer_label", "Footer label override"),
    ordering, visibility],
} satisfies Record<string, readonly EditorField[]>;
export type EditorKind = keyof typeof schemas;

const resources = {
  page: "pages", section: "sections", item: "section_items", settings: "settings",
  contact: "settings", phone: "phones", navigation: "navigation",
} as const satisfies Record<EditorKind, ContentResource>;

export function isEditorKind(value: string): value is EditorKind {
  return Object.hasOwn(schemas, value);
}

const homeHeroVideoFields: readonly EditorField[] = [
  {
    key: "hero_video_media_id",
    label: "Hero background video",
    type: "media",
    mediaKind: "video",
    hint: "Optional muted cinematic MP4 or WebM video for the homepage hero (up to 25 MiB). Falls back to the hero image when disabled, on reduced motion, or if playback fails.",
  },
  {
    key: "hero_video_enabled",
    label: "Hero video playback",
    type: "select",
    options: [
      { value: "false", label: "Disabled (show static hero image)" },
      { value: "true", label: "Enabled (play background video)" },
    ],
    hint: "Toggle homepage background video playback without removing the saved video asset.",
  },
];

export function editorFields(kind: EditorKind, area: EditorArea, creating: boolean): readonly EditorField[] {
  if (kind === "page" && area === "settings") {
    return [title("title", "Page title", true), visibility];
  }
  if (kind === "page" && area === "home") {
    return [
      title("title", "Page title", true),
      ...seo,
      {
        key: "hero_media_id",
        label: "Hero poster / fallback image",
        type: "media",
        mediaKind: "image",
        hint: "Main banner background image displayed immediately as the video poster and static fallback when reduced motion is enabled or no video is active.",
      },
      ...homeHeroVideoFields,
      socialImage,
      visibility,
    ];
  }
  if (creating && kind === "section") {
    return [{
      key: "section_key", label: "Section", required: true, type: "select",
      options: Object.entries(pageSections[area]).map(([value, label]) => ({ value, label })),
    }, ...schemas.section];
  }
  if (creating && kind === "navigation") {
    return [{ key: "placement", label: "Placement", required: true, type: "select", options: placements }, ...schemas.navigation];
  }
  return schemas[kind];
}

export function editorPageKey(area: EditorArea) {
  return area === "settings" ? "footer" : area;
}

export async function listEditorRows<K extends ContentResource>(repository: ContentRepository, kind: K, state: ContentState = "draft") {
  const drafts: ContentRow<K>[] = [];
  const limit = 50;
  for (let offset = 0; offset <= 10000; offset += limit) {
    const rows = await repository.list(kind, state, { offset, limit });
    drafts.push(...rows);
    if (rows.length < limit) return drafts;
  }
  throw new ContentError("unavailable");
}

export class WebsiteFieldError extends Error {
  readonly detail: string;
  constructor(detail: string) {
    super("Invalid website draft");
    this.detail = detail;
  }
}

const reserved = new Set(["kind", "id", "revision", "parent"]);
type SavedValues = Record<string, unknown>;

export function inputOf(field: EditorField, raw: string, current: unknown) {
  if (raw === "") {
    if (field.required) throw new WebsiteFieldError("Enter " + field.label.toLowerCase() + ".");
    return null;
  }
  if (field.maxLength !== undefined && Array.from(raw).length > field.maxLength) {
    throw new WebsiteFieldError(field.label + " is too long.");
  }
  if (field.type === "number") {
    const min = field.min ?? 0;
    const max = field.max ?? 1000000;
    if (field.key === "google_rating") {
      if (!/^\d+(?:\.\d{1,2})?$/.test(raw) || Number(raw) < min || Number(raw) > max) {
        throw new WebsiteFieldError(field.label + " must be a number between 0 and 5 with up to two decimal places.");
      }
      return Number(raw);
    }
    if (!/^\d+$/.test(raw) || Number(raw) < min || Number(raw) > max) {
      throw new WebsiteFieldError(field.label + " must be a whole number between " + min + " and " + max + ".");
    }
    return Number(raw);
  }
  if (field.type === "select") {
    if (!field.options?.some(({ value }) => value === raw)) throw new WebsiteFieldError("Choose a valid " + field.label.toLowerCase() + ".");
    if (field.key === "visible" || field.key === "is_primary" || field.key === "featured" || field.key === "hero_video_enabled") return raw === "true";
    return raw;
  }
  if (field.type === "list-items") {
    const lines = raw.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
    if (!lines.length || lines.length > 50 || lines.some((item) => Array.from(item).length > 1000)) {
      throw new WebsiteFieldError("Enter 1 to 50 list items, with one item per line and up to 1,000 characters each.");
    }
    return lines;
  }
  if (field.type === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    throw new WebsiteFieldError("Choose a valid " + field.label.toLowerCase() + ".");
  }
  if (field.type === "category" && !uuid(raw)) throw new WebsiteFieldError("Choose a valid category.");
  if (field.type === "media" && !uuid(raw)) throw new WebsiteFieldError("Choose a valid media reference.");
  if (field.type === "destination" && raw !== current && !approvedDestinations.some(({ value }) => value === raw)) {
    throw new WebsiteFieldError("Choose an approved destination.");
  }
  if (field.key === "number" && !/^\+[1-9]\d{6,14}$/.test(raw)) throw new WebsiteFieldError("Enter a phone number with + and a country code.");
  if (field.key === "whatsapp_number" && !/^[1-9]\d{6,14}$/.test(raw)) throw new WebsiteFieldError("Enter a WhatsApp number with its country code in digits only.");
  if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) throw new WebsiteFieldError("Enter a valid public email address.");
  if (field.type !== "destination" && !raw.trim()) {
    if (field.required) throw new WebsiteFieldError("Enter " + field.label.toLowerCase() + ".");
    return null;
  }
  return raw;
}

export function fieldsOf(row: ContentRow<ContentResource>): SavedValues {
  const { id, revision, state, created_at, updated_at, ...values } = row;
  return values;
}

export async function readDraft<K extends ContentResource>(repository: ContentRepository, resource: K, id: string) {
  const [record] = await repository.list(resource, "draft", { id, limit: 1 });
  return record;
}

async function assertPage(repository: ContentRepository, area: EditorArea, parent: unknown) {
  if (typeof parent !== "string" || !uuid(parent)) throw new ContentError("invalid");
  const page = await readDraft(repository, "pages", parent);
  if (page?.page_key !== editorPageKey(area)) throw new ContentError("invalid");
}

export async function saveWebsiteDraftRecord(repository: ContentRepository, area: EditorArea, form: URLSearchParams): Promise<{ id: string; revision: number }> {
  const keys = new Set<string>();
  for (const key of form.keys()) {
    if (keys.has(key) || keys.size >= 24) throw new ContentError("invalid");
    keys.add(key);
  }
  const kind = form.get("kind");
  const id = form.get("id");
  const rawRevision = form.get("revision");
  const parent = form.get("parent");
  if (!kind || !isEditorKind(kind) || (id !== null && !uuid(id)) ||
      (id === null ? rawRevision !== null : rawRevision === null || !/^\d+$/.test(rawRevision) || !isRevision(Number(rawRevision))) ||
      (id !== null && parent !== null)) throw new ContentError("invalid");
  if ((kind === "settings" || kind === "phone" || kind === "navigation") && area !== "settings") throw new ContentError("invalid");
  if (kind === "contact" && (area !== "contact" || !id)) throw new ContentError("invalid");
  if (!id && ((kind === "section" || kind === "item") !== (parent !== null))) throw new ContentError("invalid");

  const resource = resources[kind];
  const fields = editorFields(kind, area, !id);
  for (const key of form.keys()) {
    if (!reserved.has(key) && !fields.some((field) => field.key === key)) throw new ContentError("invalid");
  }
  const row = id ? await readDraft(repository, resource, id) : undefined;
  if (id !== null && (!row || row.revision !== Number(rawRevision))) throw new ContentError("conflict");
  const before = row ? fieldsOf(row) : null;
  const values: SavedValues = before ? { ...before } : { visible: true, position: 0 };

  if (kind === "page") {
    if (before && before.page_key !== editorPageKey(area)) throw new ContentError("invalid");
    values.page_key = editorPageKey(area);
  } else if (kind === "section") {
    await assertPage(repository, area, before ? before.page_id : parent);
    if (!before) values.page_id = parent;
  } else if (kind === "item") {
    const sectionId = before ? before.section_id : parent;
    if (typeof sectionId !== "string" || !uuid(sectionId)) throw new ContentError("invalid");
    const section = await readDraft(repository, "sections", sectionId);
    await assertPage(repository, area, section?.page_id);
    if (!before) {
      values.section_id = sectionId;
      values.item_key = randomUUID();
    }
  } else if (!before && kind === "settings") values.singleton = true;
  else if (!before && kind === "phone") values.phone_key = randomUUID();
  else if (!before && kind === "navigation") values.item_key = randomUUID();

  const isSocialNav = kind === "navigation" && (form.get("placement") ?? before?.placement) === "social";
  for (const field of fields) {
    const raw = form.get(field.key);
    if (raw === null) continue;
    const effectiveField = isSocialNav && field.key === "href"
      ? { ...field, type: undefined, maxLength: 2048 }
      : field;
    const value = inputOf(effectiveField, raw, before?.[field.key]);
    if (field.key === "item_key" && value === null && !before) continue;
    if (field.type === "media" && typeof value === "string" && value !== before?.[field.key] &&
        !await readDraft(repository, "media", value) && !(await repository.list("media", "published", { id: value, limit: 1 })).length) {
      throw new WebsiteFieldError("Choose an available media record.");
    }
    values[field.key] = value;
  }
  if (!parseWrite(resource, values)) {
    if (kind === "section" && (Boolean(values.cta_label) !== Boolean(values.cta_href) || (values.secondary_href && !values.secondary_label))) {
      throw new WebsiteFieldError("A primary button needs both a label and a destination. A secondary destination needs a label.");
    }
    if (kind === "item" && !values.label && !values.body && !values.href && !values.media_id) {
      throw new WebsiteFieldError("Enter a label, a description, or a link for this item.");
    }
    throw new WebsiteFieldError("Check the required fields and remove any unsupported markup.");
  }
  if (row && before && Object.keys(values).every((key) => before[key] === values[key])) {
    return { id: row.id, revision: row.revision };
  }
  const saved = await repository.save(resource, values, row ? { id: row.id, revision: row.revision } : undefined);
  return { id: saved.id, revision: saved.revision };
}

export async function saveWebsiteDraft(repository: ContentRepository, area: EditorArea, form: URLSearchParams) {
  const saved = await saveWebsiteDraftRecord(repository, area, form);
  return saved.revision;
}
