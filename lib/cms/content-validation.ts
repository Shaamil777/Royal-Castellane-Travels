import "server-only";

type Rule = (value: unknown) => boolean;
type Field = Rule | { required: Rule };
const required = (rule: Rule) => ({ required: rule });
const oneOf = (...choices: string[]): Rule => (value) => typeof value === "string" && choices.includes(value);
const integer = (value: unknown, low: number, high: number) =>
  typeof value === "number" && Number.isInteger(value) && value >= low && value <= high;
const int = (low: number, high: number): Rule => (value) => integer(value, low, high);
const matches = (pattern: RegExp): Rule => (value) => typeof value === "string" && pattern.exec(value)?.[0] === value;
const plain = (limit: number): Rule => (value) =>
  typeof value === "string" && !!value.trim() && Array.from(value).length <= limit &&
  !/<[!?/A-Za-z]|\0/.test(value);
const title = plain(180);
const line = plain(1000);
const body = plain(12000);
const slug: Rule = (value) => typeof value === "string" && value.length <= 120 &&
  /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const email: Rule = (value) => line(value) && matches(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)(value);
const phone = matches(/^\+[1-9]\d{6,14}$/);
const whatsapp = matches(/^[1-9]\d{6,14}$/);
const singleton: Rule = (value) => value === true;
const boolean: Rule = (value) => typeof value === "boolean";
const rating: Rule = (value) => typeof value === "number" && value >= 0 && value <= 5 &&
  Math.abs(Math.round(value * 100) - value * 100) < 1e-8;
const items: Rule = (value) => Array.isArray(value) && value.length >= 1 && value.length <= 50 && Array.from(value).every(line);
export const uuid = matches(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i);
const date: Rule = (value) => {
  if (typeof value !== "string" || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00Z");
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
};

function https(value: string) {
  if (!/^https:\/\/[A-Za-z0-9.-]+(?::\d+)?(?:[/?#]|$)/.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !!url.hostname && !url.username && !url.password;
  } catch {
    return false;
  }
}

const canonical: Rule = (value) => typeof value === "string" && value.length <= 2048 &&
  !/[\s\\<>\x00-\x1f\x7f]/.test(value) && (/^\/(?!\/)/.test(value) || https(value));
const link: Rule = (value) => canonical(value) ||
  matches(/^(#[a-zA-Z][a-zA-Z0-9_-]*|tel:\+[1-9]\d{6,14}|mailto:[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})$/)(value);
const mediaUrl: Rule = (value) => typeof value === "string" && canonical(value) &&
  (/^\/assets\/[a-zA-Z0-9._/@%+-]+$/.test(value) || https(value)) && !/(^|\/)\.\.(\/|$)/.test(value);

const shared = { position: required(int(0, 1000000)), visible: required(boolean) };
const specs = {
  media: {
    asset_key: required(slug),
    url: required(mediaUrl),
    alt: required(line),
    width: required(int(1, 20000)),
    height: required(int(1, 20000)),
    focal_x: int(0, 100),
    focal_y: int(0, 100),
    responsive_url: mediaUrl,
    responsive_width: int(1, 20000),
  },
  settings: {
    singleton: required(singleton),
    name: required(title),
    short_name: title,
    tagline: line,
    location: title,
    category: title,
    address: line,
    email: email,
    whatsapp_number: whatsapp,
    whatsapp_greeting: line,
    google_rating: rating,
    google_review_count: int(0, 2147483647),
    google_reviews_url: link,
    seo_title: title,
    seo_description: line,
    canonical_url: canonical,
    social_media_id: uuid,
  },
  phones: {
    phone_key: required(slug),
    label: title,
    number: required(phone),
    display: required(title),
    is_primary: required(boolean),
  },
  navigation: {
    placement: required(oneOf("main", "footer", "header-cta", "social")),
    item_key: required(slug),
    label: required(title),
    href: required(link),
    footer_label: title,
  },
  pages: {
    page_key: required(oneOf("home", "about", "contact", "blog", "footer", "drawer")),
    title: required(title),
    hero_media_id: uuid,
    hero_video_media_id: uuid,
    hero_video_enabled: boolean,
    seo_title: title,
    seo_description: line,
    canonical_url: canonical,
    social_media_id: uuid,
  },
  sections: {
    page_id: required(uuid),
    section_key: required(slug),
    eyebrow: title,
    heading: title,
    subheading: title,
    body: body,
    cta_label: title,
    cta_href: link,
    secondary_label: title,
    secondary_href: link,
  },
  section_items: {
    section_id: required(uuid),
    item_key: required(slug),
    label: title,
    body: body,
    href: link,
    media_id: uuid,
  },
  destinations: {
    slug: required(slug),
    name: required(title),
    description: line,
    region: title,
    featured: boolean,
    media_id: uuid,
    image_alt: line,
    href: required(link),
    seo_title: title,
    seo_description: line,
    canonical_url: canonical,
    social_media_id: uuid,
  },
  leaders: {
    slug: required(slug),
    name: required(title),
    designation: required(title),
    image_id: uuid,
    image_alt: line,
    short_description: line,
    biography: body,
  },
  categories: {
    slug: required(slug),
    label: required(title),
  },
  articles: {
    slug: required(slug),
    title: required(title),
    excerpt: required(line),
    category_id: required(uuid),
    featured_media_id: uuid,
    author_name: title,
    author_role: title,
    reading_time: int(1, 600),
    featured: required(boolean),
    published_on: date,
    updated_on: date,
    seo_title: title,
    seo_description: line,
    canonical_url: canonical,
    social_media_id: uuid,
  },
  article_blocks: {
    article_id: required(uuid),
    kind: required(oneOf("paragraph", "heading", "image", "list")),
    heading_level: int(2, 4),
    body: body,
    media_id: uuid,
    caption: line,
    image_alt: line,
    image_width: int(1, 20000),
    image_height: int(1, 20000),
    list_style: oneOf("bullet", "numbered"),
    items: items,
  },
} satisfies Record<string, Record<string, Field>>;

export type ContentResource = keyof typeof specs;
export type ContentState = "draft" | "published";
type ContentValue = string | number | boolean | string[] | null;
export type ContentValues<K extends ContentResource> = Record<keyof typeof specs[K], ContentValue> & {
  position: number;
  visible: boolean;
};
export type ContentRow<K extends ContentResource> = ContentValues<K> & {
  id: string;
  state: ContentState;
  revision: number;
  created_at: string;
  updated_at: string;
};

export function object(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function isResource(value: unknown): value is ContentResource {
  return typeof value === "string" && Object.hasOwn(specs, value);
}

export function isState(value: unknown): value is ContentState {
  return value === "draft" || value === "published";
}

const revision = int(0, 2147483647);
export function isRevision(value: unknown): value is number {
  return revision(value);
}
export const queryLimit = int(1, 50);
export const queryOffset = int(0, 10000);

function validFields(spec: Record<string, Field>, fields: Record<string, unknown>) {
  for (const key of Object.keys(fields)) if (!Object.hasOwn(spec, key)) return false;
  return Object.entries(spec).every(([key, rule]) => {
    const field = fields[key];
    return typeof rule === "function" ? field == null || rule(field) : rule.required(field);
  });
}

function validCombination(resource: ContentResource, fields: Record<string, unknown>) {
  const has = (key: string) => fields[key] != null;
  if (resource === "media") {
    return has("focal_x") === has("focal_y") && has("responsive_url") === has("responsive_width") &&
      (!has("responsive_width") || Number(fields.responsive_width) > Number(fields.width));
  }
  if (resource === "sections") {
    return has("cta_label") === has("cta_href") && (!has("secondary_href") || has("secondary_label"));
  }
  if (resource === "destinations") return !has("image_alt") || has("media_id");
  if (resource === "leaders") return !has("image_alt") || has("image_id");
  if (resource === "section_items") return ["label", "body", "href", "media_id"].some(has);
  if (resource === "articles") {
    return (!has("author_role") || has("author_name")) &&
      (!has("updated_on") || !has("published_on") || String(fields.updated_on) >= String(fields.published_on));
  }
  if (resource !== "article_blocks") return true;
  if (fields.kind !== "image" && (has("image_alt") || has("image_width") || has("image_height"))) return false;
  if (has("image_width") !== has("image_height")) return false;
  const blockFields = ["body", "heading_level", "media_id", "caption", "list_style", "items"];
  switch (fields.kind) {
    case "paragraph": return has("body") && blockFields.slice(1).every((key) => !has(key));
    case "heading": return has("body") && has("heading_level") && blockFields.slice(2).every((key) => !has(key));
    case "image": return has("media_id") && ["body", "heading_level", "list_style", "items"].every((key) => !has(key));
    case "list": return has("list_style") && has("items") && blockFields.slice(0, 4).every((key) => !has(key));
    default: return false;
  }
}

export function parseWrite(resource: ContentResource, value: unknown): ContentValues<typeof resource> | null {
  if (!isResource(resource) || !object(value)) return null;
  const spec = { ...shared, ...specs[resource] };
  if (!validFields(spec, value) || !validCombination(resource, value)) return null;
  const normalized = Object.fromEntries(Object.keys(spec).map((key) => {
    const field = value[key];
    return [key, Array.isArray(field) ? [...field] : field ?? null];
  }));
  if (Buffer.byteLength(JSON.stringify(normalized)) > 65536) return null;
  return normalized as ContentValues<typeof resource>;
}

const timestamp: Rule = (value) => typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value));

export const OPTIONAL_SCHEMA_FIELDS: Partial<Record<ContentResource, Readonly<Record<string, ContentValue>>>> = {
  pages: {
    hero_video_media_id: null,
    hero_video_enabled: false,
  },
};

export function normalizeContentRow<K extends ContentResource>(resource: K, row: ContentRow<K>): ContentRow<K> {
  const defaults = OPTIONAL_SCHEMA_FIELDS[resource];
  if (!defaults) return row;
  let patched: Record<string, unknown> | null = null;
  for (const [key, fallback] of Object.entries(defaults)) {
    if (!Object.hasOwn(row, key)) {
      if (!patched) patched = { ...row };
      patched[key] = fallback;
    }
  }
  return (patched ?? row) as ContentRow<K>;
}

export function isContentRow<K extends ContentResource>(
  resource: K, value: unknown, state: ContentState, id?: string | null,
): value is ContentRow<K> {
  if (!object(value)) return false;
  const { id: rowId, state: rowState, revision: rowRevision, created_at, updated_at, ...fields } = value;
  const optionalDefaults = OPTIONAL_SCHEMA_FIELDS[resource];
  const expectedTotal = Object.keys(specs[resource]).length + Object.keys(shared).length;
  const missingOptionalCount = optionalDefaults
    ? Object.keys(optionalDefaults).filter((key) => !Object.hasOwn(fields, key)).length
    : 0;
  return uuid(rowId) && (id == null || id === rowId) && rowState === state && isRevision(rowRevision) &&
    timestamp(created_at) && timestamp(updated_at) && parseWrite(resource, fields) !== null &&
    Object.keys(fields).length + missingOptionalCount === expectedTotal &&
    (resource !== "articles" || state !== "published" || date(fields.published_on));
}
