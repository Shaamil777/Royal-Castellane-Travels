import "server-only";

import { checkCmsAccess } from "./access";
import type { AuthProvider } from "./auth/provider";
import type { Permission } from "./permissions";
import {
  isContentRow, isResource, isRevision, isState, normalizeContentRow, object, OPTIONAL_SCHEMA_FIELDS, parseWrite, queryLimit, queryOffset, uuid,
  type ContentResource, type ContentRow, type ContentState,
} from "./content-validation";

type ContentFailure = "invalid" | "unauthenticated" | "forbidden" | "conflict" | "unavailable";
export class ContentError extends Error {
  readonly code: ContentFailure;

  constructor(code: ContentFailure) {
    super("CMS content request failed");
    this.name = "ContentError";
    this.code = code;
  }
}

type Rpc = (
  name: "cms_content_list" | "cms_content_save" | "cms_content_delete" | "cms_blog_draft_action" | "cms_media",
  args: Record<string, unknown>,
) => PromiseLike<{ data: unknown; error: { code?: string } | null }>;

const errorCodes: Readonly<Record<string, ContentFailure>> = {
  "42501": "forbidden",
  "40001": "conflict",
  "40P01": "conflict",
  "23503": "conflict",
  "23505": "conflict",
  "23502": "invalid",
  "23514": "invalid",
  "22001": "invalid",
  "22003": "invalid",
  "22007": "invalid",
  "22008": "invalid",
  "22023": "invalid",
  "22P02": "invalid",
};

export function contentRpcError(code?: string) {
  return new ContentError(code && Object.hasOwn(errorCodes, code) ? errorCodes[code] : "unavailable");
}

export function createContentRepository(auth: Pick<AuthProvider, "identify" | "findProfile">, rpc: Rpc) {
  async function authorize(permission: Permission) {
    const access = await checkCmsAccess(auth, permission);
    if (access.status === 200) return;
    if (access.status === 401) throw new ContentError("unauthenticated");
    throw new ContentError(access.status === 403 ? "forbidden" : "unavailable");
  }

  async function call(name: Parameters<Rpc>[0], args: Parameters<Rpc>[1]) {
    let response: Awaited<ReturnType<Rpc>>;
    try {
      response = await rpc(name, args);
    } catch {
      throw new ContentError("unavailable");
    }
    if (response.error) {
      throw contentRpcError(response.error.code);
    }
    return response.data;
  }

  return {
    async media(action: "list" | "usage" | "edit", input: {
      id?: string; revision?: number; values?: Record<string, unknown>;
    }) {
      if ((input.id !== undefined && !uuid(input.id)) || (input.revision !== undefined && !isRevision(input.revision))) {
        throw new ContentError("invalid");
      }
      await authorize(action === "edit" ? "content:write" : "cms:read");
      return call("cms_media", {
        p_action: action, p_id: input.id ?? null, p_revision: input.revision ?? null, p_values: input.values ?? null,
      });
    },

    async list<K extends ContentResource>(
      resource: K, state: ContentState, options: { id?: string; limit?: number; offset?: number } = {},
    ): Promise<ContentRow<K>[]> {
      if (!isResource(resource) || !isState(state) || !object(options) ||
          Object.keys(options).some((key) => !["id", "limit", "offset"].includes(key))) {
        throw new ContentError("invalid");
      }
      const { id, limit = 25, offset = 0 } = options;
      if ((id !== undefined && !uuid(id)) || !queryLimit(limit) || !queryOffset(offset)) {
        throw new ContentError("invalid");
      }
      await authorize(state === "draft" ? "content:write" : "cms:read");
      const normalizedId = id?.toLowerCase() ?? null;
      const rows = await call("cms_content_list", {
        p_resource: resource, p_state: state, p_id: normalizedId, p_limit: limit, p_offset: offset,
      });
      if (!Array.isArray(rows) || rows.length > limit ||
          !rows.every((row): row is ContentRow<K> => isContentRow(resource, row, state, normalizedId))) {
        throw new ContentError("unavailable");
      }
      return rows.map((row) => normalizeContentRow(resource, row));
    },

    async save<K extends ContentResource>(
      resource: K, values: unknown, expected?: { id: string; revision: number },
    ): Promise<ContentRow<K>> {
      if (!isResource(resource) || (expected !== undefined &&
          (!object(expected) || Object.keys(expected).length !== 2 || !uuid(expected.id) ||
           !isRevision(expected.revision)))) {
        throw new ContentError("invalid");
      }
      const input = parseWrite(resource, values);
      if (!input) throw new ContentError("invalid");
      await authorize("content:write");
      const id = expected?.id.toLowerCase() ?? null;
      let row: unknown;
      try {
        row = await call("cms_content_save", {
          p_resource: resource, p_id: id, p_expected_revision: expected?.revision ?? null, p_values: input,
        });
      } catch (error) {
        const optionalDefaults = OPTIONAL_SCHEMA_FIELDS[resource];
        const canRetryLegacy =
          error instanceof ContentError &&
          error.code === "invalid" &&
          optionalDefaults !== undefined &&
          Object.entries(optionalDefaults).every(([key, fallback]) => {
            const val = (input as Record<string, unknown>)[key];
            return val === null || val === undefined || val === fallback;
          });
        if (!canRetryLegacy) throw error;
        const legacyValues = Object.fromEntries(
          Object.entries(input).filter(([key]) => !Object.hasOwn(optionalDefaults, key)),
        );
        row = await call("cms_content_save", {
          p_resource: resource, p_id: id, p_expected_revision: expected?.revision ?? null, p_values: legacyValues,
        });
      }
      const revision = expected ? expected.revision + 1 : 0;
      if (!isContentRow(resource, row, "draft", id) || row.revision !== revision) {
        throw new ContentError("unavailable");
      }
      return normalizeContentRow(resource, row);
    },

    async clonePublishedArticle(id: string, revision: number): Promise<{ id: string; revision: number }> {
      if (!uuid(id) || !isRevision(revision)) throw new ContentError("invalid");
      await authorize("content:write");
      const result = await call("cms_blog_draft_action", { p_kind: "clone", p_id: id, p_revision: revision, p_blocks: null });
      if (!object(result) || typeof result.id !== "string" || !uuid(result.id) || result.revision !== 0) {
        throw new ContentError("unavailable");
      }
      return { id: result.id, revision: 0 };
    },

    async deleteArticleDraft(id: string, revision: number, blocks: Record<string, number>): Promise<void> {
      if (!uuid(id) || !isRevision(revision) || !object(blocks) ||
          Object.entries(blocks).some(([blockId, value]) => !uuid(blockId) || !isRevision(value))) {
        throw new ContentError("invalid");
      }
      await authorize("content:delete");
      const result = await call("cms_blog_draft_action", { p_kind: "delete", p_id: id, p_revision: revision, p_blocks: blocks });
      if (!object(result) || result.deleted !== true || result.revision !== revision) throw new ContentError("unavailable");
    },

    async deleteDraft(resource: ContentResource, id: string, revision: number): Promise<void> {
      if (!isResource(resource) || !uuid(id) || !isRevision(revision)) throw new ContentError("invalid");
      await authorize("content:delete");
      await call("cms_content_delete", {
        p_resource: resource, p_id: id.toLowerCase(), p_expected_revision: revision,
      });
    },
  };
}

export type ContentRepository = ReturnType<typeof createContentRepository>;
