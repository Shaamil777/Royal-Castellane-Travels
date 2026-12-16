import "server-only";

import { createClient, StorageApiError } from "@supabase/supabase-js";
import { createHash, randomUUID } from "node:crypto";
import { checkCmsAccess } from "./access";
import type { AuthProvider } from "./auth/provider";
import { recordStructuredSecurityAudit } from "./durable-security";
import { cmsSupabaseSettings, readOrigin } from "./auth/supabase";
import { ContentError, type ContentRepository } from "./content";
import {
  isContentRow,
  isRevision,
  object,
  uuid,
  type ContentResource,
  type ContentRow,
} from "./content-validation";
import type { CmsRole } from "./permissions";

export const CURRENT_SCHEMA_VERSION = 1;
export const MAX_SNAPSHOT_BYTES = 10 * 1024 * 1024;
export const SNAPSHOT_CACHE_TAG = "snapshot";
export const SNAPSHOT_CACHE_TTL_SECONDS = 60;
export const SNAPSHOT_REVALIDATE_PATHS = [
  ["/", "layout"],
  ["/about", "page"],
  ["/contact", "page"],
  ["/blog", "page"],
  ["/blog/[slug]", "page"],
] as const;
export const ACTIVE_VERSION_POINTER_KEY = "active-version.json";
export const SNAPSHOT_STATUSES = ["in_progress", "active", "superseded", "failed", "rolled_back", "unpublished"] as const;

export type SnapshotStatus = (typeof SNAPSHOT_STATUSES)[number];
export type PublishFailure = "invalid" | "unauthenticated" | "forbidden" | "missing" | "conflict" | "unavailable";

export class PublishError extends Error {
  readonly code: PublishFailure;
  readonly detail?: string;

  constructor(code: PublishFailure, detail?: string) {
    super("CMS publish request failed");
    this.name = "PublishError";
    this.code = code;
    this.detail = detail;
  }
}

export type SnapshotVersion = {
  id: string;
  snapshot_key: string;
  snapshot_hash: string;
  schema_version: number;
  status: SnapshotStatus;
  published_by: string | null;
  change_summary: string;
  published_at: string;
  activated_at: string | null;
  deactivated_at: string | null;
  cache_artifact_written: boolean;
  created_at: string;
};

export type PublicSnapshotSummary = {
  id: string;
  snapshotKey: string;
  snapshotHash: string;
  schemaVersion: number;
  status: SnapshotStatus;
  changeSummary: string;
  publishedAt: string;
  activatedAt: string | null;
  deactivatedAt: string | null;
  cacheArtifactWritten: boolean;
};

export type ActiveVersionPointer = {
  snapshotId: string;
  snapshotKey: string;
  snapshotHash: string;
  schemaVersion: number;
  publishedAt: string;
};

export type SnapshotAuditDiff = {
  counts: Record<ContentResource, number>;
  previousSnapshotId: string | null;
  previousSnapshotKey: string | null;
};

export type PromotedDraftRef = {
  resource: ContentResource;
  id: string;
  expected_revision: number;
};

export type DraftSelection = {
  resource: ContentResource;
  id: string;
};

export type DraftChangeType = "addition" | "update" | "removal";

export type DraftSummaryItem = {
  resource: ContentResource;
  id: string;
  revision: number;
  label: string;
  updatedAt: string | null;
  naturalKey: string;
  hasPublishedCounterpart: boolean;
  changeType: DraftChangeType;
};

export type PendingPublicationSummary = {
  total: number;
  additions: number;
  updates: number;
  removals: number;
  affectedSections: string[];
};

const SECTION_NAME_BY_RESOURCE: Record<ContentResource, string> = {
  pages: "Website Pages",
  settings: "Website Settings",
  phones: "Website Settings",
  navigation: "Website Settings",
  sections: "Website Content",
  section_items: "Travel Gallery & Sections",
  destinations: "Destinations",
  leaders: "Leadership",
  categories: "Blog",
  articles: "Blog",
  article_blocks: "Blog",
  media: "Media Library",
};

/**
 * Summarizes real publishable content changes for the CMS-wide pending indicator
 * and Publishing navigation badge. Excludes unassigned media drafts (media is
 * auto-promoted when referenced by content drafts) and avoids double-counting
 * article_blocks when their parent article draft is already listed.
 */
export function summarizePendingPublication(drafts: readonly DraftSummaryItem[]): PendingPublicationSummary {
  const draftArticleKeys = new Set(
    drafts.filter((d) => d.resource === "articles").map((d) => d.id.toLowerCase()),
  );
  let additions = 0;
  let updates = 0;
  let removals = 0;
  const sections = new Set<string>();

  for (const draft of drafts) {
    if (draft.resource === "media") continue;
    if (draft.resource === "article_blocks") {
      const parentArticleId = draft.naturalKey.split(":")[0]?.toLowerCase() ?? "";
      if (parentArticleId && draftArticleKeys.has(parentArticleId)) continue;
    }
    const kind: DraftChangeType =
      draft.changeType ?? (draft.hasPublishedCounterpart ? "update" : "addition");
    if (kind === "removal") removals += 1;
    else if (kind === "update") updates += 1;
    else additions += 1;

    if (draft.resource === "section_items" && draft.naturalKey.includes(":gallery:")) {
      sections.add("Travel Gallery");
    } else if (draft.resource === "pages" && draft.naturalKey === "home") {
      sections.add("Homepage");
    } else {
      sections.add(SECTION_NAME_BY_RESOURCE[draft.resource] ?? draft.resource);
    }
  }

  return {
    total: additions + updates + removals,
    additions,
    updates,
    removals,
    affectedSections: [...sections],
  };
}

export type PublishRpcInput = {
  actorId: string;
  expectedActiveSnapshotId: string | null;
  snapshotKey: string;
  snapshotHash: string;
  snapshotSizeBytes: number;
  schemaVersion: number;
  changeSummary: string;
  auditDiff: SnapshotAuditDiff | null;
  promotedDrafts?: PromotedDraftRef[];
};

export type PublishRpcResult = {
  newSnapshotId: string;
  supersededId: string | null;
};

export type RollbackRpcInput = {
  actorId: string;
  expectedActiveSnapshotId: string | null;
  targetSnapshotId: string;
  changeSummary: string;
};

export type RollbackRpcResult = {
  restoredSnapshotId: string;
  replacedSnapshotId: string | null;
};

export type UnpublishRpcInput = {
  actorId: string;
  expectedActiveSnapshotId: string | null;
  changeSummary: string;
};

export type UnpublishRpcResult = {
  unpublishedSnapshotId: string;
  snapshotKey: string;
};

export interface PublishServer {
  getActiveSnapshot(): Promise<SnapshotVersion | null>;
  getSnapshotById(id: string): Promise<SnapshotVersion | null>;
  getSnapshotByKey?(snapshotKey: string): Promise<SnapshotVersion | null>;
  listSnapshots(options?: { limit?: number; offset?: number }): Promise<SnapshotVersion[]>;
  publishSnapshot(input: PublishRpcInput): Promise<PublishRpcResult>;
  rollbackSnapshot(input: RollbackRpcInput): Promise<RollbackRpcResult>;
  unpublishSnapshot?(input: UnpublishRpcInput): Promise<UnpublishRpcResult>;
  markCacheArtifactWritten?(snapshotId: string, written: boolean): Promise<void>;
}

export interface SnapshotStorage {
  put(key: string, payload: string): Promise<void>;
  get(key: string): Promise<string | null>;
  exists(key: string): Promise<boolean>;
  remove(key: string): Promise<void>;
  writeActivePointer?(pointer: ActiveVersionPointer): Promise<void>;
  removeActivePointer?(): Promise<void>;
}

export const SNAPSHOT_RESOURCES = [
  "media",
  "settings",
  "phones",
  "navigation",
  "pages",
  "sections",
  "section_items",
  "destinations",
  "leaders",
  "categories",
  "articles",
  "article_blocks",
] as const satisfies readonly ContentResource[];

export type PublicSnapshotRecord<K extends ContentResource> = Omit<
  ContentRow<K>,
  "state" | "revision" | "created_at" | "updated_at" | "visible"
>;

export type SnapshotPayload = {
  schemaVersion: number;
  generatedAt: string;
  resources: { [K in ContentResource]: PublicSnapshotRecord<K>[] };
};

export type PublishResult = {
  snapshotId: string;
  supersededId: string | null;
  snapshotKey: string;
  snapshotHash: string;
  snapshotSizeBytes: number;
  schemaVersion: number;
  cacheArtifactWritten: boolean;
  revalidated: boolean;
  publishedAt: string;
  promotedDrafts: DraftSelection[];
};

export type RollbackResult = {
  restoredSnapshotId: string;
  replacedSnapshotId: string | null;
  snapshotKey: string;
  snapshotHash: string;
  schemaVersion: number;
  cacheArtifactWritten: boolean;
  revalidated: boolean;
  activatedAt: string;
};

export type UnpublishResult = {
  unpublishedSnapshotId: string;
  snapshotKey: string;
  cacheCleared: boolean;
  revalidated: boolean;
  deactivatedAt: string;
};

const PUBLISH_ALLOWED_ROLES: ReadonlySet<CmsRole> = new Set(["super_admin", "editor"]);
const SNAPSHOT_KEY_PATTERN = /^snapshots\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,200}\.json$/;
const SHA256_HEX_PATTERN = /^[a-f0-9]{64}$/;
const STORED_HASH_PATTERN = /^[a-f0-9]{1,128}$/i;
const CONTROL_CHARS = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/;
const MARKUP_START = /<[!?/A-Za-z]/;
const SNAPSHOT_SELECT =
  "id,snapshot_key,snapshot_hash,schema_version,status,published_by,change_summary,published_at,activated_at,deactivated_at,cache_artifact_written,created_at";

const RPC_ERROR_MAP: Readonly<Record<string, PublishFailure>> = {
  P0005: "unauthenticated",
  P0006: "forbidden",
  P0007: "forbidden",
  P0008: "missing",
  P0009: "conflict",
  P0001: "conflict",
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

/**
 * Maps a PostgreSQL SQLSTATE error code to a safe PublishError without leaking database internals.
 */
export function publishRpcError(code?: string, detail?: string): PublishError {
  const mapped = code && Object.hasOwn(RPC_ERROR_MAP, code) ? RPC_ERROR_MAP[code] : "unavailable";
  return new PublishError(mapped, detail);
}

export function isSnapshotStatus(value: unknown): value is SnapshotStatus {
  return typeof value === "string" && (SNAPSHOT_STATUSES as readonly string[]).includes(value);
}

export function isSnapshotKey(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 255 &&
    !value.includes("..") &&
    !CONTROL_CHARS.test(value) &&
    SNAPSHOT_KEY_PATTERN.test(value)
  );
}

export function isSnapshotHash(value: unknown): value is string {
  return typeof value === "string" && SHA256_HEX_PATTERN.test(value);
}

function isIsoTimestamp(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value));
}

export function normalizeChangeSummary(value: unknown): string | null {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") return null;
  const normalized = value.normalize("NFC").trim();
  if (!normalized) return "";
  if (Array.from(normalized).length > 500 || CONTROL_CHARS.test(normalized) || MARKUP_START.test(normalized)) {
    return null;
  }
  return normalized;
}

export function parseExpectedRevisions(value: unknown): Record<string, number> | null {
  if (!object(value)) return null;
  const entries = Object.entries(value);
  if (entries.length > 500) return null;
  const normalized: Record<string, number> = {};
  for (const [key, rev] of entries) {
    if (!uuid(key) || !isRevision(rev)) return null;
    normalized[key.toLowerCase()] = rev;
  }
  return normalized;
}

export function isSnapshotVersion(value: unknown): value is SnapshotVersion {
  if (!object(value)) return false;
  return (
    uuid(value.id) &&
    isSnapshotKey(value.snapshot_key) &&
    typeof value.snapshot_hash === "string" &&
    STORED_HASH_PATTERN.test(value.snapshot_hash) &&
    typeof value.schema_version === "number" &&
    Number.isInteger(value.schema_version) &&
    value.schema_version >= 1 &&
    isSnapshotStatus(value.status) &&
    (value.published_by === null || uuid(value.published_by)) &&
    typeof value.change_summary === "string" &&
    isIsoTimestamp(value.published_at) &&
    (value.activated_at === null || isIsoTimestamp(value.activated_at)) &&
    (value.deactivated_at === null || isIsoTimestamp(value.deactivated_at)) &&
    typeof value.cache_artifact_written === "boolean" &&
    isIsoTimestamp(value.created_at)
  );
}

export function toPublicSnapshotSummary(row: SnapshotVersion): PublicSnapshotSummary {
  return {
    id: row.id,
    snapshotKey: row.snapshot_key,
    snapshotHash: row.snapshot_hash,
    schemaVersion: row.schema_version,
    status: row.status,
    changeSummary: row.change_summary,
    publishedAt: row.published_at,
    activatedAt: row.activated_at,
    deactivatedAt: row.deactivated_at,
    cacheArtifactWritten: row.cache_artifact_written,
  };
}

export function sha256Hex(payload: string): string {
  return createHash("sha256").update(payload, "utf8").digest("hex");
}

export function buildSnapshotKey(now: Date, hashHex: string): string {
  const stamp = now.toISOString().replace(/[:.]/g, "-");
  return `snapshots/snapshot-${stamp}-${hashHex.slice(0, 12)}.json`;
}

function parseServiceRoleJwt(key: string): boolean {
  const parts = key.split(".");
  if (parts.length !== 3 || !parts[1]) return false;
  try {
    const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as { role?: unknown } | null;
    return claims?.role === "service_role";
  } catch {
    return false;
  }
}

function parsePublishServiceKey(key: string | undefined): { key: string; isJwt: boolean } | null {
  if (!key || key.trim() !== key || CONTROL_CHARS.test(key) || /\s/.test(key)) return null;
  if (/^sb_secret_[A-Za-z0-9_-]+$/.test(key)) return { key, isJwt: false };
  if (parseServiceRoleJwt(key)) return { key, isJwt: true };
  return null;
}

function readSupabaseServerSettings(env: NodeJS.ProcessEnv): { origin: string; url: string; publishableKey: string } | null {
  if (env === process.env) {
    const base = cmsSupabaseSettings();
    return base ? { origin: base.origin, url: base.url, publishableKey: base.key } : null;
  }
  const origin = readOrigin(env.CMS_ORIGIN);
  const url = readOrigin(env.CMS_SUPABASE_URL);
  const key = env.CMS_SUPABASE_PUBLISHABLE_KEY;
  if (!origin || !url || !key) return null;
  let publishable = key.startsWith("sb_publishable_");
  if (!publishable) {
    const payload = key.split(".")[1];
    if (payload) {
      try {
        publishable = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")).role === "anon";
      } catch {
        publishable = false;
      }
    }
  }
  return publishable ? { origin, url, publishableKey: key } : null;
}

/**
 * Creates a server-only PostgREST transport for snapshot_versions and cms.* RPCs.
 * Returns null if required Supabase settings or CMS_PUBLISH_SERVICE_KEY are missing or invalid.
 */
export function createPublishServer(
  fetcher: typeof fetch = fetch,
  env: NodeJS.ProcessEnv = process.env,
): PublishServer | null {
  const settings = readSupabaseServerSettings(env);
  const serviceKey = parsePublishServiceKey(env.CMS_PUBLISH_SERVICE_KEY);
  if (!settings || !serviceKey) return null;

  const baseHeaders: Record<string, string> = {
    apikey: serviceKey.key,
    ...(serviceKey.isJwt ? { Authorization: `Bearer ${serviceKey.key}` } : {}),
  };

  async function requestJson(path: string, init: RequestInit): Promise<unknown> {
    let response: Response;
    let payload: unknown;
    try {
      response = await fetcher(new URL(path, settings!.url), {
        ...init,
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
      if (response.redirected || (response.status >= 300 && response.status < 400)) {
        throw new PublishError("unavailable");
      }
      payload = response.status === 204 ? null : await response.json();
    } catch (error) {
      if (error instanceof PublishError) throw error;
      throw new PublishError("unavailable");
    }
    if (!response.ok) {
      const code = object(payload) && typeof payload.code === "string" ? payload.code : undefined;
      throw publishRpcError(code);
    }
    return payload;
  }

  return {
    async getActiveSnapshot() {
      const rows = await requestJson(
        `/rest/v1/snapshot_versions?status=eq.active&select=${SNAPSHOT_SELECT}&limit=1`,
        {
          method: "GET",
          headers: { ...baseHeaders, Accept: "application/json", "Accept-Profile": "public" },
        },
      );
      if (!Array.isArray(rows) || rows.length > 1) throw new PublishError("unavailable");
      if (rows.length === 0) return null;
      if (!isSnapshotVersion(rows[0])) throw new PublishError("unavailable");
      return rows[0];
    },

    async getSnapshotById(id: string) {
      if (!uuid(id)) throw new PublishError("invalid");
      const normalizedId = id.toLowerCase();
      const rows = await requestJson(
        `/rest/v1/snapshot_versions?id=eq.${normalizedId}&select=${SNAPSHOT_SELECT}&limit=1`,
        {
          method: "GET",
          headers: { ...baseHeaders, Accept: "application/json", "Accept-Profile": "public" },
        },
      );
      if (!Array.isArray(rows) || rows.length > 1) throw new PublishError("unavailable");
      if (rows.length === 0) return null;
      if (!isSnapshotVersion(rows[0]) || rows[0].id !== normalizedId) throw new PublishError("unavailable");
      return rows[0];
    },

    async getSnapshotByKey(snapshotKey: string) {
      if (!isSnapshotKey(snapshotKey)) throw new PublishError("invalid");
      const rows = await requestJson(
        `/rest/v1/snapshot_versions?snapshot_key=eq.${encodeURIComponent(snapshotKey)}&select=${SNAPSHOT_SELECT}&limit=1`,
        {
          method: "GET",
          headers: { ...baseHeaders, Accept: "application/json", "Accept-Profile": "public" },
        },
      );
      if (!Array.isArray(rows) || rows.length > 1) throw new PublishError("unavailable");
      if (rows.length === 0) return null;
      if (!isSnapshotVersion(rows[0]) || rows[0].snapshot_key !== snapshotKey) throw new PublishError("unavailable");
      return rows[0];
    },

    async listSnapshots({ limit = 25, offset = 0 } = {}) {
      if (!Number.isInteger(limit) || limit < 1 || limit > 50 || !Number.isInteger(offset) || offset < 0 || offset > 10000) {
        throw new PublishError("invalid");
      }
      const rows = await requestJson(
        `/rest/v1/snapshot_versions?select=${SNAPSHOT_SELECT}&order=published_at.desc,id.desc&limit=${limit}&offset=${offset}`,
        {
          method: "GET",
          headers: { ...baseHeaders, Accept: "application/json", "Accept-Profile": "public" },
        },
      );
      if (!Array.isArray(rows) || rows.length > limit || !rows.every(isSnapshotVersion)) {
        throw new PublishError("unavailable");
      }
      return rows;
    },

    async publishSnapshot(input: PublishRpcInput) {
      if (
        !uuid(input.actorId) ||
        (input.expectedActiveSnapshotId !== null && !uuid(input.expectedActiveSnapshotId)) ||
        !isSnapshotKey(input.snapshotKey) ||
        !isSnapshotHash(input.snapshotHash) ||
        !Number.isInteger(input.snapshotSizeBytes) ||
        input.snapshotSizeBytes < 1 ||
        input.snapshotSizeBytes > MAX_SNAPSHOT_BYTES ||
        !Number.isInteger(input.schemaVersion) ||
        input.schemaVersion < 1
      ) {
        throw new PublishError("invalid");
      }
      const data = await requestJson("/rest/v1/rpc/publish_snapshot", {
        method: "POST",
        headers: {
          ...baseHeaders,
          "Content-Type": "application/json",
          "Content-Profile": "cms",
          "Accept-Profile": "cms",
        },
        body: JSON.stringify({
          p_actor_id: input.actorId.toLowerCase(),
          p_expected_active_snapshot_id: input.expectedActiveSnapshotId?.toLowerCase() ?? null,
          p_snapshot_key: input.snapshotKey,
          p_snapshot_hash: input.snapshotHash,
          p_snapshot_size_bytes: input.snapshotSizeBytes,
          p_schema_version: input.schemaVersion,
          p_change_summary: input.changeSummary,
          p_audit_diff: input.auditDiff,
          ...(input.promotedDrafts && input.promotedDrafts.length > 0
            ? { p_promoted_drafts: input.promotedDrafts }
            : {}),
        }),
      });
      if (
        !object(data) ||
        typeof data.new_snapshot_id !== "string" ||
        !uuid(data.new_snapshot_id) ||
        (data.superseded_id !== null && (typeof data.superseded_id !== "string" || !uuid(data.superseded_id)))
      ) {
        throw new PublishError("unavailable");
      }
      return {
        newSnapshotId: data.new_snapshot_id,
        supersededId: data.superseded_id,
      };
    },

    async rollbackSnapshot(input: RollbackRpcInput) {
      if (
        !uuid(input.actorId) ||
        !uuid(input.targetSnapshotId) ||
        (input.expectedActiveSnapshotId !== null && !uuid(input.expectedActiveSnapshotId))
      ) {
        throw new PublishError("invalid");
      }
      const data = await requestJson("/rest/v1/rpc/rollback_snapshot", {
        method: "POST",
        headers: {
          ...baseHeaders,
          "Content-Type": "application/json",
          "Content-Profile": "cms",
          "Accept-Profile": "cms",
        },
        body: JSON.stringify({
          p_actor_id: input.actorId.toLowerCase(),
          p_expected_active_snapshot_id: input.expectedActiveSnapshotId?.toLowerCase() ?? null,
          p_target_snapshot_id: input.targetSnapshotId.toLowerCase(),
          p_change_summary: input.changeSummary,
        }),
      });
      if (
        !object(data) ||
        typeof data.restored_snapshot_id !== "string" ||
        !uuid(data.restored_snapshot_id) ||
        (data.replaced_snapshot_id !== null &&
          (typeof data.replaced_snapshot_id !== "string" || !uuid(data.replaced_snapshot_id)))
      ) {
        throw new PublishError("unavailable");
      }
      return {
        restoredSnapshotId: data.restored_snapshot_id,
        replacedSnapshotId: data.replaced_snapshot_id,
      };
    },

    async unpublishSnapshot(input: UnpublishRpcInput) {
      if (
        !uuid(input.actorId) ||
        (input.expectedActiveSnapshotId !== null && !uuid(input.expectedActiveSnapshotId))
      ) {
        throw new PublishError("invalid");
      }
      const data = await requestJson("/rest/v1/rpc/unpublish_snapshot", {
        method: "POST",
        headers: {
          ...baseHeaders,
          "Content-Type": "application/json",
          "Content-Profile": "cms",
          "Accept-Profile": "cms",
        },
        body: JSON.stringify({
          p_actor_id: input.actorId.toLowerCase(),
          p_expected_active_snapshot_id: input.expectedActiveSnapshotId?.toLowerCase() ?? null,
          p_change_summary: input.changeSummary,
        }),
      });
      if (
        !object(data) ||
        typeof data.unpublished_snapshot_id !== "string" ||
        !uuid(data.unpublished_snapshot_id) ||
        !isSnapshotKey(data.snapshot_key)
      ) {
        throw new PublishError("unavailable");
      }
      return {
        unpublishedSnapshotId: data.unpublished_snapshot_id,
        snapshotKey: data.snapshot_key,
      };
    },

    async markCacheArtifactWritten(snapshotId: string, written: boolean) {
      if (!uuid(snapshotId)) throw new PublishError("invalid");
      const normalizedId = snapshotId.toLowerCase();
      await requestJson(`/rest/v1/snapshot_versions?id=eq.${normalizedId}`, {
        method: "PATCH",
        headers: {
          ...baseHeaders,
          "Content-Type": "application/json",
          "Content-Profile": "public",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({ cache_artifact_written: written }),
      });
    },
  };
}

function isMissingSnapshotObject(error: unknown): boolean {
  // Storage can return HTTP 400 or 404 for the same missing-key code.
  return error instanceof StorageApiError &&
    (error.status === 400 || error.status === 404) && error.code === "NoSuchKey";
}

export function createSnapshotStorage(
  fetcher: typeof fetch = fetch,
  env: NodeJS.ProcessEnv = process.env,
  { cachedReads = false } = {},
): SnapshotStorage | null {
  const origin = readOrigin(env.CMS_SUPABASE_URL);
  const bucket = env.CMS_SNAPSHOT_STORAGE_BUCKET;
  const credential = parsePublishServiceKey(env.CMS_SNAPSHOT_STORAGE_KEY ?? env.CMS_PUBLISH_SERVICE_KEY);
  if (!origin || !bucket || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(bucket) || !credential) return null;

  const files = createClient(origin, credential.key, {
    accessToken: async () => null,
    global: {
      fetch: async (input, init) => {
        const url = new URL(input instanceof Request ? input.url : input);
        if (url.origin !== origin || !url.pathname.startsWith("/storage/v1/")) throw new PublishError("unavailable");
        const headers = new Headers(init?.headers);
        if (!credential.isJwt) headers.delete("Authorization");
        const readCache: RequestInit = cachedReads && init?.method === "GET"
          ? { next: { tags: [SNAPSHOT_CACHE_TAG], revalidate: SNAPSHOT_CACHE_TTL_SECONDS } }
          : { cache: "no-store" };
        const response = await fetcher(url, {
          ...init,
          ...readCache,
          headers,
          redirect: "error",
          signal: AbortSignal.timeout(cachedReads ? 10_000 : 15_000),
        });
        if (response.redirected || (response.status >= 300 && response.status < 400)) {
          throw new PublishError("unavailable", "Snapshot storage redirected unexpectedly.");
        }
        return response;
      },
    },
  }).storage.from(bucket);

  function requireSnapshotKey(key: string) {
    if (!isSnapshotKey(key)) throw new PublishError("invalid", "Invalid snapshot storage key.");
  }

  async function upload(key: string, payload: string, upsert: boolean) {
    const bytes = Buffer.from(payload, "utf8");
    if (bytes.length < 1 || bytes.length > MAX_SNAPSHOT_BYTES) {
      throw new PublishError("invalid", "Invalid snapshot storage size.");
    }
    const { error } = await files.upload(key, bytes, {
      contentType: "application/json",
      cacheControl: upsert ? "0" : undefined,
      upsert,
    });
    if (!error) return;
    if (!upsert && error instanceof StorageApiError &&
        (error.code === "ResourceAlreadyExists" || error.code === "KeyAlreadyExists" || error.code === "already_exists" ||
          ((error.status === 400 || error.status === 409) && !error.code && error.message === "The resource already exists"))) {
      throw new PublishError("conflict", "Snapshot object already exists.");
    }
    throw new PublishError("unavailable", "Snapshot upload failed.");
  }

  async function objectExists(key: string) {
    const { error } = await files.info(key);
    if (!error) return true;
    if (isMissingSnapshotObject(error)) return false;
    throw new PublishError("unavailable", "Snapshot storage check failed.");
  }

  async function removeObject(key: string) {
    const { data, error } = await files.remove([key]);
    if (isMissingSnapshotObject(error)) return;
    if (!error && Array.isArray(data)) {
      if (data.length === 1 && data[0]?.name === key) return;
      if (data.length === 0 && !await objectExists(key)) return;
    }
    throw new PublishError("unavailable", "Snapshot cleanup failed.");
  }

  return {
    async put(key, payload) {
      requireSnapshotKey(key);
      await upload(key, payload, false);
    },
    async get(key) {
      requireSnapshotKey(key);
      const { data, error } = await files.download(key, cachedReads ? undefined : { cacheNonce: randomUUID() });
      if (isMissingSnapshotObject(error)) return null;
      if (error || !data) throw new PublishError("unavailable", "Snapshot download failed.");
      return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(await data.arrayBuffer());
    },
    async exists(key) {
      requireSnapshotKey(key);
      return objectExists(key);
    },
    async remove(key) {
      requireSnapshotKey(key);
      await removeObject(key);
    },
    async writeActivePointer(pointer) {
      await upload(ACTIVE_VERSION_POINTER_KEY, JSON.stringify(pointer), true);
    },
    async removeActivePointer() {
      await removeObject(ACTIVE_VERSION_POINTER_KEY);
    },
  };
}

async function authorizePublishActor(
  auth: Pick<AuthProvider, "identify" | "findProfile"> | null,
  permission: "cms:read" | "content:write",
) {
  const access = await checkCmsAccess(auth, permission);
  if (access.status === 401) throw new PublishError("unauthenticated");
  if (access.status === 403) throw new PublishError("forbidden");
  if (access.status !== 200) throw new PublishError("unavailable");
  if (permission === "content:write" && !PUBLISH_ALLOWED_ROLES.has(access.admin.role)) {
    throw new PublishError("forbidden");
  }
  return access.admin;
}

async function listAllByState<K extends ContentResource>(
  repository: ContentRepository,
  resource: K,
  state: "published" | "draft",
): Promise<ContentRow<K>[]> {
  const rows: ContentRow<K>[] = [];
  const limit = 50;
  try {
    for (let offset = 0; offset <= 10000; offset += limit) {
      const page = await repository.list(resource, state, { offset, limit });
      for (const row of page) {
        if (
          !object(row) ||
          row.state !== state ||
          (state === "published" && Object.hasOwn(row, "updated_by")) ||
          !isContentRow(resource, row, state)
        ) {
          throw new PublishError("invalid", "Only validated records may be included in a snapshot.");
        }
        rows.push(row);
      }
      if (page.length < limit) return rows;
    }
  } catch (error) {
    if (error instanceof PublishError) throw error;
    if (error instanceof ContentError) {
      const code: PublishFailure =
        error.code === "unauthenticated" || error.code === "forbidden" || error.code === "conflict" || error.code === "invalid"
          ? error.code
          : "unavailable";
      throw new PublishError(code);
    }
    throw new PublishError("unavailable");
  }
  throw new PublishError("unavailable");
}

function listAllPublished<K extends ContentResource>(
  repository: ContentRepository,
  resource: K,
): Promise<ContentRow<K>[]> {
  return listAllByState(repository, resource, "published");
}

function stripInternalFields<K extends ContentResource>(row: ContentRow<K>): PublicSnapshotRecord<K> {
  const { state: _state, revision: _revision, created_at: _createdAt, updated_at: _updatedAt, visible: _visible, ...publicFields } =
    row;
  return publicFields as PublicSnapshotRecord<K>;
}

function sortByPosition<K extends ContentResource>(rows: ContentRow<K>[]): ContentRow<K>[] {
  return [...rows].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
}

function nonEmptyText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * Validates a parsed JSON object as a conforming, draft-free, internally consistent SnapshotPayload.
 */
export function validateSnapshotPayload(
  value: unknown,
): { ok: true; payload: SnapshotPayload } | { ok: false; reason: "corrupted" | "incompatible" } {
  if (!object(value)) return { ok: false, reason: "corrupted" };

  if (
    typeof value.schemaVersion !== "number" ||
    !Number.isInteger(value.schemaVersion) ||
    value.schemaVersion < 1
  ) {
    return { ok: false, reason: "corrupted" };
  }
  if (value.schemaVersion !== CURRENT_SCHEMA_VERSION) {
    return { ok: false, reason: "incompatible" };
  }

  if (!isIsoTimestamp(value.generatedAt) || !object(value.resources)) {
    return { ok: false, reason: "corrupted" };
  }

  for (const key of Object.keys(value.resources)) {
    if (!(SNAPSHOT_RESOURCES as readonly string[]).includes(key)) {
      return { ok: false, reason: "corrupted" };
    }
  }

  for (const resource of SNAPSHOT_RESOURCES) {
    const list = value.resources[resource];
    if (!Array.isArray(list)) return { ok: false, reason: "corrupted" };
    for (const row of list) {
      if (
        !object(row) ||
        !uuid(row.id) ||
        typeof row.position !== "number" ||
        !Number.isInteger(row.position) ||
        row.position < 0 ||
        Object.hasOwn(row, "updated_by") ||
        (Object.hasOwn(row, "state") && row.state !== "published") ||
        (Object.hasOwn(row, "visible") && row.visible !== true)
      ) {
        return { ok: false, reason: "corrupted" };
      }
    }
  }

  const res = value.resources as Record<ContentResource, Record<string, unknown>[]>;
  const mediaIds = new Set<string>();
  for (const row of res.media) {
    if (row.deleting === true || !nonEmptyText(row.url)) {
      return { ok: false, reason: "corrupted" };
    }
    mediaIds.add(String(row.id));
  }

  const pageIds = new Set<string>();
  for (const row of res.pages) {
    if (!nonEmptyText(row.page_key) || !nonEmptyText(row.title)) {
      return { ok: false, reason: "corrupted" };
    }
    pageIds.add(String(row.id));
  }

  const sectionIds = new Set<string>();
  for (const row of res.sections) {
    if (typeof row.page_id !== "string" || !pageIds.has(row.page_id)) {
      return { ok: false, reason: "corrupted" };
    }
    sectionIds.add(String(row.id));
  }

  for (const row of res.section_items) {
    if (typeof row.section_id !== "string" || !sectionIds.has(row.section_id)) {
      return { ok: false, reason: "corrupted" };
    }
  }

  for (const row of res.destinations) {
    if (!nonEmptyText(row.slug) || !nonEmptyText(row.name) || !nonEmptyText(row.href)) {
      return { ok: false, reason: "corrupted" };
    }
  }

  for (const row of res.leaders) {
    if (!nonEmptyText(row.slug) || !nonEmptyText(row.name) || !nonEmptyText(row.designation)) {
      return { ok: false, reason: "corrupted" };
    }
  }

  const categoryIds = new Set<string>();
  for (const row of res.categories) {
    if (!nonEmptyText(row.slug) || !nonEmptyText(row.label)) {
      return { ok: false, reason: "corrupted" };
    }
    categoryIds.add(String(row.id));
  }

  const articleIds = new Set<string>();
  for (const row of res.articles) {
    if (
      !nonEmptyText(row.slug) ||
      !nonEmptyText(row.title) ||
      !nonEmptyText(row.excerpt) ||
      !nonEmptyText(row.published_on) ||
      typeof row.category_id !== "string" ||
      !categoryIds.has(row.category_id)
    ) {
      return { ok: false, reason: "corrupted" };
    }
    articleIds.add(String(row.id));
  }

  for (const row of res.article_blocks) {
    if (typeof row.article_id !== "string" || !articleIds.has(row.article_id)) {
      return { ok: false, reason: "corrupted" };
    }
  }

  const hasValidRef = (id: unknown) => id === null || id === undefined || (typeof id === "string" && mediaIds.has(id));
  for (const row of res.settings) if (!hasValidRef(row.social_media_id)) return { ok: false, reason: "corrupted" };
  for (const row of res.pages) {
    if (!hasValidRef(row.hero_media_id) || !hasValidRef(row.hero_video_media_id) || !hasValidRef(row.social_media_id)) return { ok: false, reason: "corrupted" };
  }
  for (const row of res.section_items) if (!hasValidRef(row.media_id)) return { ok: false, reason: "corrupted" };
  for (const row of res.destinations) {
    if (!hasValidRef(row.media_id) || !hasValidRef(row.social_media_id)) return { ok: false, reason: "corrupted" };
  }
  for (const row of res.leaders) if (!hasValidRef(row.image_id)) return { ok: false, reason: "corrupted" };
  for (const row of res.articles) {
    if (!hasValidRef(row.featured_media_id) || !hasValidRef(row.social_media_id)) return { ok: false, reason: "corrupted" };
  }
  for (const row of res.article_blocks) if (!hasValidRef(row.media_id)) return { ok: false, reason: "corrupted" };

  return { ok: true, payload: value as SnapshotPayload };
}

function assertMediaRefs(
  mediaIds: Set<string>,
  candidates: unknown[],
) {
  for (const mediaId of candidates) {
    if (mediaId !== null && mediaId !== undefined && (typeof mediaId !== "string" || !mediaIds.has(mediaId))) {
      throw new PublishError("invalid", "Published content references an unavailable or hidden media asset.");
    }
  }
}

function finalizeSnapshotPayload(
  rawByResource: { [K in ContentResource]: ContentRow<K>[] },
  options: { now?: Date } = {},
): {
  payload: SnapshotPayload;
  serialized: string;
  hash: string;
  sizeBytes: number;
  counts: Record<ContentResource, number>;
} {
  const visibleMedia = sortByPosition(
    rawByResource.media.filter((row) => row.visible === true && (row as Record<string, unknown>).deleting !== true),
  );
  for (const row of visibleMedia) {
    if (!nonEmptyText(row.url)) {
      throw new PublishError("invalid", "Published media asset is missing a valid URL.");
    }
  }
  const mediaIds = new Set(visibleMedia.map((row) => row.id));

  const visibleSettings = sortByPosition(rawByResource.settings.filter((row) => row.visible === true));
  const visiblePhones = sortByPosition(rawByResource.phones.filter((row) => row.visible === true));
  const visibleNavigation = sortByPosition(rawByResource.navigation.filter((row) => row.visible === true));

  const visiblePages = sortByPosition(rawByResource.pages.filter((row) => row.visible === true));
  const pageIds = new Set(visiblePages.map((row) => row.id));

  const visibleSections = sortByPosition(
    rawByResource.sections.filter((row) => row.visible === true && typeof row.page_id === "string" && pageIds.has(row.page_id)),
  );
  const sectionIds = new Set(visibleSections.map((row) => row.id));

  const visibleSectionItems = sortByPosition(
    rawByResource.section_items.filter(
      (row) => row.visible === true && typeof row.section_id === "string" && sectionIds.has(row.section_id),
    ),
  );

  const visibleDestinations = sortByPosition(rawByResource.destinations.filter((row) => row.visible === true));
  const visibleLeaders = sortByPosition(rawByResource.leaders.filter((row) => row.visible === true));
  const visibleCategories = sortByPosition(rawByResource.categories.filter((row) => row.visible === true));
  const categoryIds = new Set(visibleCategories.map((row) => row.id));

  const visibleArticles = sortByPosition(rawByResource.articles.filter((row) => row.visible === true));
  for (const article of visibleArticles) {
    if (typeof article.category_id !== "string" || !categoryIds.has(article.category_id)) {
      throw new PublishError("invalid", "Published article references an unavailable or hidden category.");
    }
    if (typeof article.published_on !== "string" || !article.published_on) {
      throw new PublishError("invalid", "Published articles require a publish date.");
    }
  }
  const articleIds = new Set(visibleArticles.map((row) => row.id));

  const visibleBlocks = sortByPosition(
    rawByResource.article_blocks.filter(
      (row) => row.visible === true && typeof row.article_id === "string" && articleIds.has(row.article_id),
    ),
  );

  for (const row of visibleSettings) assertMediaRefs(mediaIds, [row.social_media_id]);
  for (const row of visiblePages) assertMediaRefs(mediaIds, [row.hero_media_id, row.hero_video_media_id, row.social_media_id]);
  for (const row of visibleSectionItems) assertMediaRefs(mediaIds, [row.media_id]);
  for (const row of visibleDestinations) assertMediaRefs(mediaIds, [row.media_id, row.social_media_id]);
  for (const row of visibleLeaders) assertMediaRefs(mediaIds, [row.image_id]);
  for (const row of visibleArticles) assertMediaRefs(mediaIds, [row.featured_media_id, row.social_media_id]);
  for (const row of visibleBlocks) assertMediaRefs(mediaIds, [row.media_id]);

  const resources = {
    media: visibleMedia.map(stripInternalFields),
    settings: visibleSettings.map(stripInternalFields),
    phones: visiblePhones.map(stripInternalFields),
    navigation: visibleNavigation.map(stripInternalFields),
    pages: visiblePages.map(stripInternalFields),
    sections: visibleSections.map(stripInternalFields),
    section_items: visibleSectionItems.map(stripInternalFields),
    destinations: visibleDestinations.map(stripInternalFields),
    leaders: visibleLeaders.map(stripInternalFields),
    categories: visibleCategories.map(stripInternalFields),
    articles: visibleArticles.map(stripInternalFields),
    article_blocks: visibleBlocks.map(stripInternalFields),
  };

  const payload: SnapshotPayload = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    generatedAt: (options.now ?? new Date()).toISOString(),
    resources,
  };

  const validated = validateSnapshotPayload(payload);
  if (!validated.ok) {
    throw new PublishError("invalid", "Assembled snapshot failed structural validation.");
  }

  const serialized = JSON.stringify(payload);
  const sizeBytes = Buffer.byteLength(serialized, "utf8");
  if (sizeBytes < 1 || sizeBytes > MAX_SNAPSHOT_BYTES) {
    throw new PublishError("invalid", "Snapshot exceeds the maximum allowed size.");
  }

  const counts = Object.fromEntries(
    SNAPSHOT_RESOURCES.map((resource) => [resource, resources[resource].length]),
  ) as Record<ContentResource, number>;

  return {
    payload,
    serialized,
    hash: sha256Hex(serialized),
    sizeBytes,
    counts,
  };
}

function naturalKeyFor(
  resource: ContentResource,
  row: Record<string, unknown>,
  pageKeysById: Map<string, string>,
  sectionKeysById: Map<string, string>,
): string {
  switch (resource) {
    case "media":
      return String(row.asset_key ?? row.id);
    case "settings":
      return "singleton";
    case "phones":
      return String(row.phone_key ?? row.id);
    case "navigation":
      return `${String(row.placement ?? "")}:${String(row.item_key ?? row.id)}`;
    case "pages":
      return String(row.page_key ?? row.id);
    case "sections": {
      const pKey = pageKeysById.get(String(row.page_id ?? "")) ?? String(row.page_id ?? "");
      return `${pKey}:${String(row.section_key ?? row.id)}`;
    }
    case "section_items": {
      const sKey = sectionKeysById.get(String(row.section_id ?? "")) ?? String(row.section_id ?? "");
      return `${sKey}:${String(row.item_key ?? row.id)}`;
    }
    case "destinations":
    case "leaders":
    case "categories":
    case "articles":
      return String(row.slug ?? row.id);
    case "article_blocks":
      return `${String(row.article_id ?? "")}:${String(row.id)}`;
  }
}

function draftLabelFor(resource: ContentResource, row: Record<string, unknown>): string {
  const candidates = [row.title, row.name, row.label, row.heading, row.eyebrow, row.page_key, row.section_key, row.item_key, row.slug, row.alt, row.asset_key, row.phone_key];
  for (const val of candidates) {
    if (typeof val === "string" && val.trim().length > 0) return val.trim();
  }
  return `${resource} (${String(row.id).slice(0, 8)})`;
}

/**
 * Lists all draft records across publishable resources with human-readable labels.
 */
export async function listPublishableDrafts(
  repository: ContentRepository,
): Promise<{ drafts: DraftSummaryItem[]; publishedCounts: Record<ContentResource, number> }> {
  // 1. Fetch only draft lists first (12 lightweight queries).
  const draftEntries = await Promise.all(
    SNAPSHOT_RESOURCES.map(async (r) => [r, await listAllByState(repository, r, "draft")] as const),
  );
  const draftByRes = Object.fromEntries(draftEntries) as { [K in ContentResource]: ContentRow<K>[] };

  // 2. Only fetch published counterparts for resources that actually have drafts
  // (plus parent pages/sections if sections or section_items have drafts so natural keys match 100%).
  const neededPub = new Set<ContentResource>();
  for (const res of SNAPSHOT_RESOURCES) {
    if (draftByRes[res].length > 0) neededPub.add(res);
  }
  if (neededPub.has("sections") || neededPub.has("section_items")) neededPub.add("pages");
  if (neededPub.has("section_items")) neededPub.add("sections");

  const pubEntries = await Promise.all(
    SNAPSHOT_RESOURCES.map(async (r) => [
      r,
      neededPub.has(r) ? await listAllByState(repository, r, "published") : [],
    ] as const),
  );
  const pubByRes = Object.fromEntries(pubEntries) as { [K in ContentResource]: ContentRow<K>[] };

  const pageKeysById = new Map<string, string>();
  for (const p of [...pubByRes.pages, ...draftByRes.pages]) pageKeysById.set(p.id, String(p.page_key));
  const sectionKeysById = new Map<string, string>();
  for (const s of [...pubByRes.sections, ...draftByRes.sections]) {
    sectionKeysById.set(s.id, `${pageKeysById.get(String(s.page_id)) ?? String(s.page_id)}:${String(s.section_key)}`);
  }

  const pubKeysByRes = new Map<ContentResource, Set<string>>();
  const publishedCounts = {} as Record<ContentResource, number>;
  for (const res of SNAPSHOT_RESOURCES) {
    publishedCounts[res] = pubByRes[res].length;
    const keys = new Set<string>();
    for (const row of pubByRes[res]) {
      keys.add(naturalKeyFor(res, row as unknown as Record<string, unknown>, pageKeysById, sectionKeysById));
    }
    pubKeysByRes.set(res, keys);
  }

  const drafts: DraftSummaryItem[] = [];
  for (const res of SNAPSHOT_RESOURCES) {
    const pubKeys = pubKeysByRes.get(res)!;
    for (const row of draftByRes[res]) {
      const rec = row as unknown as Record<string, unknown>;
      const naturalKey = naturalKeyFor(res, rec, pageKeysById, sectionKeysById);
      const hasPublishedCounterpart = pubKeys.has(naturalKey);
      const changeType: DraftChangeType =
        hasPublishedCounterpart && row.visible === false
          ? "removal"
          : hasPublishedCounterpart
            ? "update"
            : "addition";
      drafts.push({
        resource: res,
        id: row.id,
        revision: row.revision,
        label: draftLabelFor(res, rec),
        updatedAt: typeof rec.updated_at === "string" ? rec.updated_at : null,
        naturalKey,
        hasPublishedCounterpart,
        changeType,
      });
    }
  }
  return { drafts, publishedCounts };
}

/**
 * Assembles a candidate snapshot by merging selected (or all, for preview) drafts
 * onto the published baseline, validating all cross-resource references without mutating the DB.
 */
export async function assembleCandidateSnapshot(
  repository: ContentRepository,
  options: {
    now?: Date;
    expectedRevisions?: Record<string, number>;
    selectedDrafts?: DraftSelection[];
    includeAllDrafts?: boolean;
  } = {},
): Promise<{
  payload: SnapshotPayload;
  serialized: string;
  hash: string;
  sizeBytes: number;
  counts: Record<ContentResource, number>;
  promotedDrafts: PromotedDraftRef[];
}> {
  const [pubEntries, draftEntries] = await Promise.all([
    Promise.all(SNAPSHOT_RESOURCES.map(async (r) => [r, await listAllByState(repository, r, "published")] as const)),
    Promise.all(SNAPSHOT_RESOURCES.map(async (r) => [r, await listAllByState(repository, r, "draft")] as const)),
  ]);
  const pubByRes = Object.fromEntries(pubEntries) as { [K in ContentResource]: ContentRow<K>[] };
  const draftByRes = Object.fromEntries(draftEntries) as { [K in ContentResource]: ContentRow<K>[] };

  const draftLookup = new Map<string, { resource: ContentResource; row: ContentRow<ContentResource> }>();
  for (const res of SNAPSHOT_RESOURCES) {
    for (const row of draftByRes[res]) {
      draftLookup.set(`${res}:${row.id.toLowerCase()}`, { resource: res, row });
    }
  }

  const selectedKeys = new Set<string>();
  if (options.includeAllDrafts) {
    for (const k of draftLookup.keys()) selectedKeys.add(k);
  } else {
    for (const sel of options.selectedDrafts ?? []) {
      const k = `${sel.resource}:${sel.id.toLowerCase()}`;
      if (!draftLookup.has(k)) {
        throw new PublishError("conflict", "A selected draft was already published, deleted, or modified.");
      }
      selectedKeys.add(k);
    }
  }

  // Expand required draft dependencies (children & referenced media/categories/parents)
  let changed = true;
  const selectIfDraft = (res: ContentResource, id: unknown) => {
    if (typeof id !== "string") return;
    const k = `${res}:${id.toLowerCase()}`;
    if (draftLookup.has(k) && !selectedKeys.has(k)) {
      selectedKeys.add(k);
      changed = true;
    }
  };
  while (changed) {
    changed = false;
    for (const k of [...selectedKeys]) {
      const entry = draftLookup.get(k)!;
      const r = entry.row as unknown as Record<string, unknown>;
      if (entry.resource === "pages") {
        for (const s of draftByRes.sections) if (s.page_id === entry.row.id) selectIfDraft("sections", s.id);
        selectIfDraft("media", r.hero_media_id);
        selectIfDraft("media", r.hero_video_media_id);
        selectIfDraft("media", r.social_media_id);
      } else if (entry.resource === "sections") {
        selectIfDraft("pages", r.page_id);
        for (const si of draftByRes.section_items) if (si.section_id === entry.row.id) selectIfDraft("section_items", si.id);
      } else if (entry.resource === "section_items") {
        selectIfDraft("sections", r.section_id);
        selectIfDraft("media", r.media_id);
      } else if (entry.resource === "settings") {
        selectIfDraft("media", r.social_media_id);
      } else if (entry.resource === "destinations") {
        selectIfDraft("media", r.media_id);
        selectIfDraft("media", r.social_media_id);
      } else if (entry.resource === "leaders") {
        selectIfDraft("media", r.image_id);
      } else if (entry.resource === "articles") {
        selectIfDraft("categories", r.category_id);
        selectIfDraft("media", r.featured_media_id);
        selectIfDraft("media", r.social_media_id);
        for (const ab of draftByRes.article_blocks) if (ab.article_id === entry.row.id) selectIfDraft("article_blocks", ab.id);
      } else if (entry.resource === "article_blocks") {
        selectIfDraft("articles", r.article_id);
        selectIfDraft("media", r.media_id);
      }
    }
  }

  if (options.expectedRevisions) {
    const revMap = new Map<string, number>();
    for (const res of SNAPSHOT_RESOURCES) {
      for (const row of pubByRes[res]) revMap.set(row.id.toLowerCase(), row.revision);
      for (const row of draftByRes[res]) revMap.set(row.id.toLowerCase(), row.revision);
    }
    for (const [recordId, expectedRev] of Object.entries(options.expectedRevisions)) {
      if (revMap.get(recordId.toLowerCase()) !== expectedRev) {
        throw new PublishError("conflict", "Content changed since it was reviewed. Reload before publishing.");
      }
    }
  }

  const pageKeysById = new Map<string, string>();
  for (const p of [...pubByRes.pages, ...draftByRes.pages]) pageKeysById.set(p.id, String(p.page_key));
  const sectionKeysById = new Map<string, string>();
  for (const s of [...pubByRes.sections, ...draftByRes.sections]) {
    sectionKeysById.set(s.id, `${pageKeysById.get(String(s.page_id)) ?? String(s.page_id)}:${String(s.section_key)}`);
  }

  const mergedByRes = {} as { [K in ContentResource]: ContentRow<K>[] };
  const promotedDrafts: PromotedDraftRef[] = [];
  const replacedArticleIds = new Set<string>();
  const idRemap = new Map<string, string>();

  for (const res of SNAPSHOT_RESOURCES) {
    if (res === "article_blocks") continue;
    const byKey = new Map<string, ContentRow<ContentResource>>();
    for (const pub of pubByRes[res]) {
      const nk = naturalKeyFor(res, pub as unknown as Record<string, unknown>, pageKeysById, sectionKeysById);
      byKey.set(nk, pub);
    }
    for (const drf of draftByRes[res]) {
      if (!selectedKeys.has(`${res}:${drf.id.toLowerCase()}`)) continue;
      const nk = naturalKeyFor(res, drf as unknown as Record<string, unknown>, pageKeysById, sectionKeysById);
      const existing = byKey.get(nk);
      if (existing) {
        idRemap.set(drf.id, existing.id);
        if (res === "articles") replacedArticleIds.add(existing.id);
      }
      // Handle single-primary phone / single-header-cta replacement
      if (res === "phones" && (drf as unknown as { is_primary?: boolean }).is_primary) {
        for (const [k, v] of byKey) {
          if (k !== nk && (v as unknown as { is_primary?: boolean }).is_primary) {
            byKey.set(k, { ...v, is_primary: false } as ContentRow<ContentResource>);
          }
        }
      }
      const mergedRow = existing ? ({ ...drf, id: existing.id } as ContentRow<ContentResource>) : drf;
      byKey.set(nk, mergedRow);
      promotedDrafts.push({ resource: res, id: drf.id, expected_revision: drf.revision });
    }
    mergedByRes[res] = [...byKey.values()] as never;
  }

  // Merge article_blocks: keep published blocks for unpromoted articles; use selected draft blocks for promoted articles
  const mergedBlocks: ContentRow<"article_blocks">[] = [];
  for (const pubBlock of pubByRes.article_blocks) {
    if (!replacedArticleIds.has(String(pubBlock.article_id))) mergedBlocks.push(pubBlock);
  }
  for (const drfBlock of draftByRes.article_blocks) {
    if (selectedKeys.has(`article_blocks:${drfBlock.id.toLowerCase()}`)) {
      mergedBlocks.push(drfBlock);
      promotedDrafts.push({ resource: "article_blocks", id: drfBlock.id, expected_revision: drfBlock.revision });
    }
  }
  mergedByRes.article_blocks = mergedBlocks;

  // Remap foreign-key references from draft IDs to preserved published IDs (matching promote_drafts in PostgreSQL)
  if (idRemap.size > 0) {
    const remapId = (val: unknown) => (typeof val === "string" ? (idRemap.get(val) ?? val) : val);
    const remapFields = <K extends ContentResource>(rows: ContentRow<K>[], fields: readonly string[]): ContentRow<K>[] =>
      rows.map((row) => {
        let copy: Record<string, unknown> | null = null;
        for (const field of fields) {
          const current = (row as Record<string, unknown>)[field];
          const next = remapId(current);
          if (next !== current) {
            if (!copy) copy = { ...row };
            copy[field] = next;
          }
        }
        return (copy ?? row) as ContentRow<K>;
      });

    mergedByRes.settings = remapFields(mergedByRes.settings, ["social_media_id"]);
    mergedByRes.pages = remapFields(mergedByRes.pages, ["hero_media_id", "hero_video_media_id", "social_media_id"]);
    mergedByRes.sections = remapFields(mergedByRes.sections, ["page_id"]);
    mergedByRes.section_items = remapFields(mergedByRes.section_items, ["section_id", "media_id"]);
    mergedByRes.destinations = remapFields(mergedByRes.destinations, ["media_id", "social_media_id"]);
    mergedByRes.leaders = remapFields(mergedByRes.leaders, ["image_id"]);
    mergedByRes.articles = remapFields(mergedByRes.articles, ["category_id", "featured_media_id", "social_media_id"]);
    mergedByRes.article_blocks = remapFields(mergedByRes.article_blocks, ["article_id", "media_id"]);
  }

  const finalized = finalizeSnapshotPayload(mergedByRes, { now: options.now });
  return { ...finalized, promotedDrafts };
}

/**
 * Assembles and validates a public snapshot strictly from published, visible CMS records.
 * Rejects any draft records, hidden/unpublished reference targets, and stale content revisions.
 */
export async function assemblePublishedSnapshot(
  repository: ContentRepository,
  options: {
    now?: Date;
    expectedRevisions?: Record<string, number>;
  } = {},
): Promise<{
  payload: SnapshotPayload;
  serialized: string;
  hash: string;
  sizeBytes: number;
  counts: Record<ContentResource, number>;
}> {
  const fetchedEntries = await Promise.all(
    SNAPSHOT_RESOURCES.map(async (resource) => [resource, await listAllPublished(repository, resource)] as const),
  );
  const rawByResource = Object.fromEntries(fetchedEntries) as {
    [K in ContentResource]: ContentRow<K>[];
  };

  if (options.expectedRevisions) {
    const revisionsById = new Map<string, number>();
    for (const resource of SNAPSHOT_RESOURCES) {
      for (const row of rawByResource[resource]) {
        revisionsById.set(row.id.toLowerCase(), row.revision);
      }
    }
    for (const [recordId, expectedRevision] of Object.entries(options.expectedRevisions)) {
      if (revisionsById.get(recordId.toLowerCase()) !== expectedRevision) {
        throw new PublishError("conflict", "Content changed since it was reviewed. Reload before publishing.");
      }
    }
  }

  return finalizeSnapshotPayload(rawByResource, { now: options.now });
}

export type PublishDependencies = {
  auth: (Pick<AuthProvider, "identify" | "findProfile" | "clearAuthCache"> & { content: ContentRepository }) | null;
  server: PublishServer | null;
  storage: SnapshotStorage | null;
  revalidate?: () => Promise<void> | void;
  now?: () => Date;
};

export async function getActiveSnapshotStatus(
  auth: Pick<AuthProvider, "identify" | "findProfile"> | null,
  server: PublishServer | null,
  options: { preAuthorized?: boolean } = {},
): Promise<PublicSnapshotSummary | null> {
  if (!options.preAuthorized) {
    await authorizePublishActor(auth, "cms:read");
  }
  if (!server) throw new PublishError("unavailable", "Publishing service is not configured.");
  const active = await server.getActiveSnapshot();
  return active ? toPublicSnapshotSummary(active) : null;
}

export async function listSnapshotHistory(
  auth: Pick<AuthProvider, "identify" | "findProfile"> | null,
  server: PublishServer | null,
  options: { limit?: number; offset?: number; preAuthorized?: boolean } = {},
): Promise<PublicSnapshotSummary[]> {
  if (!options.preAuthorized) {
    await authorizePublishActor(auth, "content:write");
  }
  if (!server) throw new PublishError("unavailable", "Publishing service is not configured.");
  const rows = await server.listSnapshots(options);
  return rows.map(toPublicSnapshotSummary);
}

async function finalizeCacheSideEffects(
  server: PublishServer,
  storage: SnapshotStorage,
  revalidate: (() => Promise<void> | void) | undefined,
  pointer: ActiveVersionPointer,
): Promise<{ cacheArtifactWritten: boolean; revalidated: boolean }> {
  let cacheArtifactWritten = false;
  if (storage.writeActivePointer) {
    try {
      await storage.writeActivePointer(pointer);
      cacheArtifactWritten = true;
    } catch {
      console.warn(`[cms:publish] Advisory pointer write failed for snapshot ${pointer.snapshotId}.`);
    }
  }

  let revalidated = false;
  await Promise.all([
    server.markCacheArtifactWritten
      ? server.markCacheArtifactWritten(pointer.snapshotId, cacheArtifactWritten).catch(() => {
          console.warn(`[cms:publish] Failed to record cache_artifact_written=${cacheArtifactWritten} for snapshot ${pointer.snapshotId}.`);
        })
      : Promise.resolve(),
    revalidate
      ? Promise.resolve()
          .then(() => revalidate())
          .then(() => {
            revalidated = true;
          })
          .catch(() => {
            console.warn(`[cms:publish] Cache revalidation failed for snapshot ${pointer.snapshotId}; bounded TTL remains active.`);
          })
      : Promise.resolve(),
  ]);

  return { cacheArtifactWritten, revalidated };
}

async function validateExpectedActiveSnapshot(
  server: PublishServer,
  expectedActiveSnapshotId: string | null | undefined,
): Promise<SnapshotVersion | null> {
  if (
    expectedActiveSnapshotId !== undefined &&
    expectedActiveSnapshotId !== null &&
    !uuid(expectedActiveSnapshotId)
  ) {
    throw new PublishError("invalid", "Invalid expected active snapshot identifier.");
  }

  const currentActive = await server.getActiveSnapshot();
  if (expectedActiveSnapshotId !== undefined) {
    const expectedId = expectedActiveSnapshotId === null ? null : expectedActiveSnapshotId.toLowerCase();
    const actualId = currentActive?.id ?? null;
    if (actualId !== expectedId) {
      throw new PublishError("conflict", "Active snapshot changed. Reload and try again.");
    }
  }
  return currentActive;
}

function validateChangeSummaryOrThrow(changeSummary: unknown, label: string): string {
  const normalized = normalizeChangeSummary(changeSummary);
  if (normalized === null) {
    throw new PublishError("invalid", `Enter a plain-text ${label} of up to 500 characters.`);
  }
  return normalized;
}

async function removeUnreferencedSnapshot(server: PublishServer, storage: SnapshotStorage, key: string) {
  try {
    // The caller owns an acknowledged create and has not started an ambiguous database mutation.
    if (server.getSnapshotByKey && (await server.getSnapshotByKey(key)) === null) {
      await storage.remove(key);
    }
  } catch {
    // Preserve the original failure. An object with uncertain ownership can be reconciled later.
  }
}

/**
 * Publishes a new immutable snapshot from validated published CMS records via cms.publish_snapshot().
 */
export async function publishSnapshot(
  deps: PublishDependencies,
  input: {
    changeSummary?: unknown;
    expectedActiveSnapshotId?: string | null;
    expectedRevisions?: unknown;
    selectedDrafts?: DraftSelection[];
    publishAllDrafts?: boolean;
    preAuthorizedActorId?: string;
  } = {},
): Promise<PublishResult> {
  const actor = input.preAuthorizedActorId
    ? { id: input.preAuthorizedActorId }
    : await authorizePublishActor(deps.auth, "content:write");
  if (!deps.auth) throw new PublishError("unavailable");
  if (!deps.server) throw new PublishError("unavailable", "Publishing service is not configured.");
  if (!deps.storage) throw new PublishError("unavailable", "Snapshot storage is not configured.");

  const changeSummary = validateChangeSummaryOrThrow(input.changeSummary, "change summary");

  let expectedRevisions: Record<string, number> | undefined;
  if (input.expectedRevisions !== undefined) {
    const parsed = parseExpectedRevisions(input.expectedRevisions);
    if (!parsed) throw new PublishError("invalid", "Invalid content revision expectations.");
    expectedRevisions = parsed;
  }

  const now = deps.now ? deps.now() : new Date();
  let promotedDrafts: PromotedDraftRef[] = [];
  const [currentActive, assembled] = await Promise.all([
    validateExpectedActiveSnapshot(deps.server, input.expectedActiveSnapshotId),
    input.selectedDrafts !== undefined || input.publishAllDrafts
      ? (async () => {
          const candidate = await assembleCandidateSnapshot(deps.auth!.content, {
            now,
            expectedRevisions,
            selectedDrafts: input.selectedDrafts,
            includeAllDrafts: input.publishAllDrafts,
          });
          promotedDrafts = candidate.promotedDrafts;
          return candidate;
        })()
      : assemblePublishedSnapshot(deps.auth.content, {
          now,
          expectedRevisions,
        }),
  ]);

  const snapshotKey = buildSnapshotKey(now, assembled.hash);

  try {
    await deps.storage.put(snapshotKey, assembled.serialized);
  } catch (error) {
    if (error instanceof PublishError) throw error;
    throw new PublishError("unavailable", "Snapshot upload failed.");
  }

  let storedPayload: string | null = null;
  try {
    storedPayload = await deps.storage.get(snapshotKey);
  } catch {
    storedPayload = null;
  }

  let storedVerified = storedPayload !== null && sha256Hex(storedPayload) === assembled.hash;
  if (storedVerified && storedPayload !== null) {
    try {
      const parsedStored: unknown = JSON.parse(storedPayload);
      storedVerified = validateSnapshotPayload(parsedStored).ok;
    } catch {
      storedVerified = false;
    }
  }

  if (!storedVerified) {
    await removeUnreferencedSnapshot(deps.server, deps.storage, snapshotKey);
    throw new PublishError("unavailable", "Uploaded snapshot failed integrity verification.");
  }

  // Re-verify active session and role LIVE immediately prior to the privileged DB RPC.
  let confirmedActor;
  try {
    deps.auth.clearAuthCache?.();
    confirmedActor = await authorizePublishActor(deps.auth, "content:write");
    if (confirmedActor.id !== actor.id) throw new PublishError("forbidden");
  } catch (error) {
    await removeUnreferencedSnapshot(deps.server, deps.storage, snapshotKey);
    throw error;
  }

  let rpcResult: PublishRpcResult;
  try {
    rpcResult = await deps.server.publishSnapshot({
      actorId: confirmedActor.id,
      expectedActiveSnapshotId: currentActive?.id ?? null,
      snapshotKey,
      snapshotHash: assembled.hash,
      snapshotSizeBytes: assembled.sizeBytes,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      changeSummary,
      auditDiff: {
        counts: assembled.counts,
        previousSnapshotId: currentActive?.id ?? null,
        previousSnapshotKey: currentActive?.snapshot_key ?? null,
      },
      promotedDrafts,
    });
  } catch (error) {
    if (error instanceof PublishError && error.code !== "unavailable") {
      await removeUnreferencedSnapshot(deps.server, deps.storage, snapshotKey);
    }
    // A timed-out or otherwise ambiguous RPC may still commit after an empty lookup.
    throw error instanceof PublishError ? error : new PublishError("unavailable");
  }

  const { cacheArtifactWritten, revalidated } = await finalizeCacheSideEffects(
    deps.server,
    deps.storage,
    deps.revalidate,
    {
      snapshotId: rpcResult.newSnapshotId,
      snapshotKey,
      snapshotHash: assembled.hash,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      publishedAt: now.toISOString(),
    },
  );

  void recordStructuredSecurityAudit({
    eventType: "snapshot_published",
    actorId: confirmedActor.id,
    targetResource: "snapshot",
    outcome: "success",
    correlationId: rpcResult.newSnapshotId,
    sourceContext: "admin_publish",
  });

  return {
    snapshotId: rpcResult.newSnapshotId,
    supersededId: rpcResult.supersededId,
    snapshotKey,
    snapshotHash: assembled.hash,
    snapshotSizeBytes: assembled.sizeBytes,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    cacheArtifactWritten,
    revalidated,
    publishedAt: now.toISOString(),
    promotedDrafts: promotedDrafts.map(({ resource, id }) => ({ resource, id })),
  };
}

/**
 * Rolls back the active snapshot to a previously superseded or rolled_back snapshot via cms.rollback_snapshot().
 */
export async function rollbackSnapshot(
  deps: Pick<PublishDependencies, "auth" | "server" | "storage" | "revalidate" | "now">,
  input: {
    targetSnapshotId: unknown;
    changeSummary?: unknown;
    expectedActiveSnapshotId?: string | null;
    preAuthorizedActorId?: string;
  },
): Promise<RollbackResult> {
  const actor = input.preAuthorizedActorId
    ? { id: input.preAuthorizedActorId }
    : await authorizePublishActor(deps.auth, "content:write");
  if (!deps.server) throw new PublishError("unavailable", "Publishing service is not configured.");
  if (!deps.storage) throw new PublishError("unavailable", "Snapshot storage is not configured.");

  if (typeof input.targetSnapshotId !== "string" || !uuid(input.targetSnapshotId)) {
    throw new PublishError("invalid", "Select a valid snapshot to restore.");
  }
  const targetId = input.targetSnapshotId.toLowerCase();
  const changeSummary = validateChangeSummaryOrThrow(input.changeSummary, "rollback summary");

  const [currentActive, target] = await Promise.all([
    validateExpectedActiveSnapshot(deps.server, input.expectedActiveSnapshotId),
    deps.server.getSnapshotById(targetId),
  ]);
  if (!target) {
    throw new PublishError("missing", "The selected snapshot does not exist.");
  }

  if (target.status !== "superseded" && target.status !== "rolled_back" && target.status !== "unpublished") {
    throw new PublishError("conflict", "Only superseded, rolled-back, or unpublished snapshots can be restored.");
  }

  if (target.schema_version !== CURRENT_SCHEMA_VERSION) {
    throw new PublishError("invalid", "The selected snapshot schema version is incompatible with this release.");
  }

  let rawSnapshot: string | null = null;
  try {
    rawSnapshot = await deps.storage.get(target.snapshot_key);
  } catch {
    throw new PublishError("unavailable", "Snapshot storage check failed.");
  }
  if (rawSnapshot === null) {
    throw new PublishError("missing", "The selected snapshot file is missing from storage.");
  }

  const byteSize = Buffer.byteLength(rawSnapshot, "utf8");
  if (byteSize < 1 || byteSize > MAX_SNAPSHOT_BYTES || sha256Hex(rawSnapshot) !== target.snapshot_hash) {
    throw new PublishError("invalid", "The selected snapshot failed integrity verification and cannot be restored.");
  }
  try {
    const parsedTarget: unknown = JSON.parse(rawSnapshot);
    if (!validateSnapshotPayload(parsedTarget).ok) {
      throw new PublishError("invalid", "The selected snapshot payload is invalid and cannot be restored.");
    }
  } catch (error) {
    if (error instanceof PublishError) throw error;
    throw new PublishError("invalid", "The selected snapshot payload is corrupted and cannot be restored.");
  }

  // Re-verify active session and role LIVE immediately prior to the privileged DB RPC.
  deps.auth?.clearAuthCache?.();
  const confirmedActor = await authorizePublishActor(deps.auth, "content:write");
  if (confirmedActor.id !== actor.id) {
    throw new PublishError("forbidden");
  }

  const rpcResult = await deps.server.rollbackSnapshot({
    actorId: confirmedActor.id,
    expectedActiveSnapshotId: currentActive?.id ?? null,
    targetSnapshotId: targetId,
    changeSummary,
  });

  const now = deps.now ? deps.now() : new Date();
  const { cacheArtifactWritten, revalidated } = await finalizeCacheSideEffects(
    deps.server,
    deps.storage,
    deps.revalidate,
    {
      snapshotId: rpcResult.restoredSnapshotId,
      snapshotKey: target.snapshot_key,
      snapshotHash: target.snapshot_hash,
      schemaVersion: target.schema_version,
      publishedAt: now.toISOString(),
    },
  );

  void recordStructuredSecurityAudit({
    eventType: "snapshot_rolled_back",
    actorId: confirmedActor.id,
    targetResource: "snapshot",
    outcome: "success",
    correlationId: rpcResult.restoredSnapshotId,
    sourceContext: "admin_publish",
  });

  return {
    restoredSnapshotId: rpcResult.restoredSnapshotId,
    replacedSnapshotId: rpcResult.replacedSnapshotId,
    snapshotKey: target.snapshot_key,
    snapshotHash: target.snapshot_hash,
    schemaVersion: target.schema_version,
    cacheArtifactWritten,
    revalidated,
    activatedAt: now.toISOString(),
  };
}

/**
 * Explicitly unpublishes the currently active snapshot without deleting drafts or history.
 * Public pages immediately fall back to the static baseline until a new publish or rollback occurs.
 */
export async function unpublishSnapshot(
  deps: Pick<PublishDependencies, "auth" | "server" | "storage" | "revalidate" | "now">,
  input: {
    changeSummary?: unknown;
    expectedActiveSnapshotId?: string | null;
    preAuthorizedActorId?: string;
  } = {},
): Promise<UnpublishResult> {
  const actorId = input.preAuthorizedActorId ?? (await authorizePublishActor(deps.auth, "content:write")).id;
  if (!deps.server || !deps.server.unpublishSnapshot) {
    throw new PublishError("unavailable", "Unpublish operation is not configured.");
  }

  const changeSummary = validateChangeSummaryOrThrow(input.changeSummary, "unpublish reason");
  const currentActive = await validateExpectedActiveSnapshot(deps.server, input.expectedActiveSnapshotId);

  deps.auth?.clearAuthCache?.();
  const confirmedActor = await authorizePublishActor(deps.auth, "content:write");
  if (confirmedActor.id !== actorId) {
    throw new PublishError("forbidden");
  }

  const rpcResult = await deps.server.unpublishSnapshot({
    actorId: confirmedActor.id,
    expectedActiveSnapshotId: currentActive?.id ?? null,
    changeSummary,
  });

  const [cacheCleared, revalidated] = await Promise.all([
    deps.storage?.removeActivePointer
      ? deps.storage
          .removeActivePointer()
          .then(() => true)
          .catch(() => {
            console.warn(`[cms:publish] Failed to clear advisory pointer on unpublish for snapshot ${rpcResult.unpublishedSnapshotId}.`);
            return false;
          })
      : Promise.resolve(false),
    deps.revalidate
      ? Promise.resolve()
          .then(() => deps.revalidate!())
          .then(() => true)
          .catch(() => {
            console.warn(`[cms:publish] Cache revalidation failed after unpublish of snapshot ${rpcResult.unpublishedSnapshotId}.`);
            return false;
          })
      : Promise.resolve(false),
  ]);

  void recordStructuredSecurityAudit({
    eventType: "snapshot_unpublished",
    actorId: confirmedActor.id,
    targetResource: "snapshot",
    outcome: "success",
    correlationId: rpcResult.unpublishedSnapshotId,
    sourceContext: "admin_publish",
  });

  const deactivatedAt = (deps.now ? deps.now() : new Date()).toISOString();

  return {
    unpublishedSnapshotId: rpcResult.unpublishedSnapshotId,
    snapshotKey: rpcResult.snapshotKey,
    cacheCleared,
    revalidated,
    deactivatedAt,
  };
}
