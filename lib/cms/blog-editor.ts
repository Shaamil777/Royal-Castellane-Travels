import "server-only";

import { ContentError, type ContentRepository } from "./content";
import { isRevision, object, parseWrite, uuid, type ContentRow } from "./content-validation";
import {
  body, fieldsOf, inputOf, line, ordering, readDraft, title, visibility, WebsiteFieldError, type EditorField,
} from "./website-editor";

const slug: EditorField = { ...title("slug", "Slug", true), maxLength: 120, hint: "Use lowercase letters, numbers, and hyphens." };
const featured: EditorField = {
  key: "featured", label: "Featured status", type: "select", required: true,
  options: [{ value: "false", label: "Standard" }, { value: "true", label: "Featured" }],
};
export const articleFields: readonly EditorField[] = [
  title("title", "Article title", true), slug, { ...body("excerpt", "Excerpt", 1000), required: true },
  { key: "category_id", label: "Category", type: "category", required: true },
  { key: "featured_media_id", label: "Featured image", type: "media" }, featured,
  title("author_name", "Author name"), title("author_role", "Author role"),
  { key: "reading_time", label: "Reading time in minutes", type: "number", min: 1, max: 600 },
  { key: "published_on", label: "Publication date", type: "date", hint: "Editorial metadata only. A date does not publish the draft." },
  { key: "updated_on", label: "Last updated date", type: "date" },
  title("seo_title", "SEO title"), body("seo_description", "SEO description", 1000), visibility,
];

export const categoryFields = [title("label", "Category label", true), slug, ordering, visibility] as const;

export const blockKinds = { paragraph: "Paragraph", heading: "Heading", list: "List", image: "Image" } as const;
export type BlockKind = keyof typeof blockKinds;
export function isBlockKind(value: unknown): value is BlockKind {
  return typeof value === "string" && Object.hasOwn(blockKinds, value);
}

const blockText = (label: string): EditorField => ({ ...body("body", label), required: true });
const blockOptions = {
  paragraph: [blockText("Paragraph text")],
  heading: [
    { key: "heading_level", label: "Heading level", type: "select", required: true,
      options: [2, 3, 4].map((level) => ({ value: String(level), label: "H" + level })) },
    blockText("Heading text"),
  ],
  list: [
    { key: "list_style", label: "List style", type: "select", required: true,
      options: [{ value: "bullet", label: "Bulleted" }, { value: "numbered", label: "Numbered" }] },
    { key: "items", label: "List items", type: "list-items", required: true, maxLength: 50049, hint: "Enter one item per line." },
  ],
  image: [
    { key: "media_id", label: "Image reference", type: "media", required: true },
    { ...line("image_alt", "Alt text"), hint: "Leave blank to use the selected media record’s alt text." },
    { key: "image_width", label: "Width in pixels", type: "number", min: 1, max: 20000, hint: "Leave both dimensions blank to use the media size." },
    { key: "image_height", label: "Height in pixels", type: "number", min: 1, max: 20000 },
    line("caption", "Caption"),
  ],
} satisfies Record<BlockKind, readonly EditorField[]>;

export function blockFields(kind: BlockKind): readonly EditorField[] {
  return [...blockOptions[kind], ordering, visibility];
}

export const blogResources = { articles: "articles", categories: "categories", blocks: "article_blocks" } as const;
export type BlogResource = keyof typeof blogResources;
export function isBlogResource(value: string): value is BlogResource {
  return Object.hasOwn(blogResources, value);
}

const meta = ["kind", "id", "revision"];
function validateForm(form: URLSearchParams, allowed: readonly string[]) {
  const seen = new Set<string>();
  for (const key of form.keys()) {
    if (seen.has(key) || !allowed.includes(key)) throw new ContentError("invalid");
    seen.add(key);
  }
}
function snapshot(value: string | null): Record<string, number> {
  let entries: unknown;
  try { entries = value === null ? null : JSON.parse(value); }
  catch { throw new ContentError("invalid"); }
  if (!object(entries) || Object.entries(entries).some(([id, rev]) => !uuid(id) || !isRevision(rev))) throw new ContentError("invalid");
  return entries as Record<string, number>;
}
async function referenceExists(repository: ContentRepository, type: "media" | "categories", id: string) {
  return Boolean(await readDraft(repository, type, id)) ||
    (await repository.list(type, "published", { id, limit: 1 })).length === 1;
}

export async function changeBlogDraft(repository: ContentRepository, resource: BlogResource, form: URLSearchParams) {
  const action = form.get("kind");
  const id = form.get("id");
  const revision = form.get("revision");
  if ((action !== "save" && action !== "delete" && action !== "clone") ||
      (id === null ? revision !== null || action !== "save" :
        !uuid(id) || revision === null || !/^\d+$/.test(revision) || !isRevision(Number(revision)))) {
    throw new ContentError("invalid");
  }

  if (action === "clone" && id !== null) {
    validateForm(form, meta);
    if (resource !== "articles") throw new ContentError("invalid");
    return repository.clonePublishedArticle(id, Number(revision));
  }

  const relation = blogResources[resource];
  if (action === "delete" && id !== null) {
    validateForm(form, resource === "articles" ? [...meta, "block_snapshot"] : meta);
    if (resource === "articles") await repository.deleteArticleDraft(id, Number(revision), snapshot(form.get("block_snapshot")));
    else await repository.deleteDraft(relation, id, Number(revision));
    return { revision: Number(revision), deleted: true };
  }

  const row = id ? await readDraft(repository, relation, id) : undefined;
  if (id !== null && (!row || row.revision !== Number(revision))) throw new ContentError("conflict");
  const before = row ? fieldsOf(row) : null;
  const values: Record<string, unknown> = before ? { ...before } : { visible: true, position: 0 };
  let fields = resource === "categories" ? categoryFields : articleFields;
  const allowed = [...meta];
  if (!before && resource === "articles") values.featured = false;
  if (resource === "blocks") {
    const kind = before ? before.kind : form.get("block_type");
    const parent = before ? before.article_id : form.get("parent");
    if (!isBlockKind(kind) || typeof parent !== "string" || !uuid(parent)) throw new ContentError("invalid");
    if (!before) {
      if (!await readDraft(repository, "articles", parent)) throw new ContentError("invalid");
      values.kind = kind;
      values.article_id = parent;
      allowed.push("block_type", "parent");
    }
    fields = blockFields(kind);
  }
  validateForm(form, [...allowed, ...fields.map(({ key }) => key)]);
  for (const field of fields) {
    const raw = form.get(field.key);
    if (raw !== null) values[field.key] = inputOf(field, raw, before?.[field.key]);
  }
  if (typeof values.heading_level === "string") values.heading_level = Number(values.heading_level);
  if ((values.image_width != null) !== (values.image_height != null)) {
    throw new WebsiteFieldError("Enter both image dimensions or leave both blank to use the media size.");
  }
  if (!parseWrite(relation, values)) {
    if (typeof values.slug === "string" && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(values.slug)) {
      throw new WebsiteFieldError("Use lowercase letters, numbers, and hyphens for the slug.");
    }
    throw new WebsiteFieldError("Check required fields, valid dates and block formatting. Use plain text.");
  }
  for (const [field, type] of [["category_id", "categories"], ["featured_media_id", "media"], ["media_id", "media"]] as const) {
    const selected = values[field];
    if (typeof selected === "string" && selected !== before?.[field] && !await referenceExists(repository, type, selected)) {
      throw new WebsiteFieldError(type === "categories" ? "Choose an available category." : "Choose an available image reference.");
    }
  }
  if (row && before && Object.keys(values).every((key) => before[key] === values[key])) {
    return { id: row.id, revision: row.revision };
  }
  const saved = await repository.save(relation, values, row ? { id: row.id, revision: row.revision } : undefined);
  return { id: saved.id, revision: saved.revision };
}

export type Article = ContentRow<"articles">;
export type Category = ContentRow<"categories">;

export function filteredArticles(articles: readonly Article[], term: string, state: string, category: string) {
  const q = term.trim().toLocaleLowerCase();
  return articles.filter((article) =>
    (!state || article.state === state) && (!category || article.category_id === category) &&
    [article.title, article.slug, article.excerpt, article.author_name].some((text) => String(text ?? "").toLocaleLowerCase().includes(q)));
}
