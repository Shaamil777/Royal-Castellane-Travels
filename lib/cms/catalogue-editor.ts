import "server-only";

import { randomUUID } from "node:crypto";
import { leadershipMembers } from "../../content/leadership";
import { ContentError, type ContentRepository } from "./content";
import { isRevision, parseWrite, uuid } from "./content-validation";
import {
  body, dest, fieldsOf, inputOf, line, ordering, readDraft, title, visibility, WebsiteFieldError, type EditorField,
} from "./website-editor";

const feature: EditorField = {
  key: "featured", label: "Featured status", type: "select", required: true,
  options: [{ value: "false", label: "Standard" }, { value: "true", label: "Featured" }],
};
const alt = (label: string): EditorField => ({
  ...line("image_alt", label),
  hint: "Leave blank to use the media record’s alt text. Clear this field if you remove the reference.",
});

export const catalogues = {
  destinations: {
    title: "Destinations", singular: "destination", resource: "destinations", mediaField: "media_id",
    fields: [
      title("name", "Destination name", true), title("region", "Location or region"),
      body("description", "Description", 1000), dest("href", "Internal destination link", true),
      { key: "media_id", label: "Cover image reference", type: "media" },
      alt("Cover image alt text"), ordering, visibility, feature,
    ],
  },
  leadership: {
    title: "Leadership", singular: "leader", resource: "leaders", mediaField: "image_id",
    fields: [
      title("name", "Name", true), title("designation", "Designation", true),
      { key: "image_id", label: "Portrait media reference", type: "media" }, alt("Portrait alt text"),
      body("short_description", "Short description", 1000), body("biography", "Biography"), ordering, visibility,
    ],
  },
} satisfies Record<string, { title: string; singular: string; resource: "destinations" | "leaders"; mediaField: string; fields: readonly EditorField[] }>;

export type Catalogue = keyof typeof catalogues;
export function isCatalogue(value: string): value is Catalogue {
  return Object.hasOwn(catalogues, value);
}

export function approvedDirector(slug: unknown, name: unknown) {
  return leadershipMembers.find((member) => member.id === slug ||
    (typeof name === "string" && member.name === name.trim().replace(/\s+/g, " ").toUpperCase()));
}

function makeSlug(name: unknown) {
  const words = String(name ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120).replace(/-+$/, "");
  return words || randomUUID();
}

export async function changeCatalogueDraft(repository: ContentRepository, catalogue: Catalogue, form: URLSearchParams) {
  const kind = form.get("kind");
  const id = form.get("id");
  const rawRevision = form.get("revision");
  if ((kind !== "save" && kind !== "delete") ||
      (id === null ? rawRevision !== null : !uuid(id) || rawRevision === null || !/^\d+$/.test(rawRevision) || !isRevision(Number(rawRevision))) ||
      (kind === "delete" && (catalogue !== "destinations" || id === null))) throw new ContentError("invalid");

  const config = catalogues[catalogue];
  const keys = new Set<string>();
  for (const key of form.keys()) {
    if (keys.has(key) || (!["kind", "id", "revision"].includes(key) &&
        (kind === "delete" || !config.fields.some((field) => field.key === key)))) throw new ContentError("invalid");
    keys.add(key);
  }

  if (kind === "delete" && id !== null) {
    await repository.deleteDraft("destinations", id, Number(rawRevision));
    return { revision: Number(rawRevision), deleted: true };
  }

  const row = id ? await readDraft(repository, config.resource, id) : undefined;
  if (id !== null && (!row || row.revision !== Number(rawRevision))) throw new ContentError("conflict");
  const before = row ? fieldsOf(row) : null;
  const values: Record<string, unknown> = before ? { ...before } : {
    visible: true, position: 0, ...(catalogue === "destinations" ? { featured: false } : {}),
  };
  for (const field of config.fields) {
    const input = form.get(field.key);
    if (input !== null) values[field.key] = inputOf(field, input, before?.[field.key]);
  }
  const previousDirector = catalogue === "leadership" && approvedDirector(before?.slug, before?.name);
  const director = catalogue === "leadership" && (previousDirector || approvedDirector(values.slug, values.name));
  if (director && values.name !== director.name) {
    throw new WebsiteFieldError("Use the approved director name: " + director.name + ".");
  }
  if (!before) values.slug = director ? director.id : makeSlug(values.name);
  if (values.image_alt && !values[config.mediaField]) {
    throw new WebsiteFieldError("Select a media reference before setting alt text.");
  }
  if (!parseWrite(config.resource, values)) throw new WebsiteFieldError("Check the required fields and remove any unsupported markup.");

  const mediaId = values[config.mediaField];
  if (typeof mediaId === "string" && mediaId !== before?.[config.mediaField]) {
    const draft = await readDraft(repository, "media", mediaId);
    const published = draft ? [] : await repository.list("media", "published", { id: mediaId, limit: 1 });
    if (!draft && !published.length) throw new WebsiteFieldError("The selected media reference is unavailable.");
  }
  if (row && before && Object.keys(values).every((key) => before[key] === values[key])) return { revision: row.revision };
  const saved = await repository.save(config.resource, values, row ? { id: row.id, revision: row.revision } : undefined);
  return { revision: saved.revision };
}
