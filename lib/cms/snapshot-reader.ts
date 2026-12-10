import "server-only";

import { readOrigin } from "./auth/supabase";
import { object, uuid, type ContentResource } from "./content-validation";
import {
  createSnapshotStorage,
  CURRENT_SCHEMA_VERSION,
  isSnapshotHash,
  isSnapshotKey,
  isSnapshotStatus,
  isSnapshotVersion,
  MAX_SNAPSHOT_BYTES,
  sha256Hex,
  SNAPSHOT_CACHE_TAG,
  SNAPSHOT_CACHE_TTL_SECONDS,
  SNAPSHOT_RESOURCES,
  validateSnapshotPayload,
  type PublicSnapshotRecord,
  type SnapshotPayload,
  type SnapshotVersion,
} from "./publish";

export { validateSnapshotPayload };

export type ActiveSnapshotMeta = {
  snapshotId: string;
  snapshotKey: string;
  snapshotHash: string;
  schemaVersion: number;
  publishedAt: string;
  activatedAt: string | null;
  isFallback?: boolean;
  fallbackFromReason?: SnapshotReadFailureReason;
};

export type SnapshotReadFailureReason = "missing" | "corrupted" | "incompatible" | "unavailable";

export type SnapshotReadResult =
  | { ok: true; snapshot: SnapshotPayload; meta: ActiveSnapshotMeta }
  | { ok: false; reason: SnapshotReadFailureReason; snapshot: null };

export type SnapshotReaderDependencies = {
  fetcher?: typeof fetch;
  env?: NodeJS.ProcessEnv;
  readActiveRow?: () => Promise<SnapshotVersion | null>;
  readFallbackRows?: (limit: number) => Promise<SnapshotVersion[]>;
  isExplicitlyUnpublished?: () => Promise<boolean>;
  readSnapshotObject?: (key: string) => Promise<string | null>;
};

const FALLBACK_CANDIDATE_LIMIT = 5;
const CONTROL_CHARS = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/;
const SNAPSHOT_SELECT =
  "id,snapshot_key,snapshot_hash,schema_version,status,published_by,change_summary,published_at,activated_at,deactivated_at,cache_artifact_written,created_at";

function parseServiceKey(key: string | undefined): { key: string; isJwt: boolean } | null {
  if (!key || key.trim() !== key || CONTROL_CHARS.test(key) || /\s/.test(key)) return null;
  if (/^sb_secret_[A-Za-z0-9_-]+$/.test(key)) return { key, isJwt: false };
  const parts = key.split(".");
  if (parts.length !== 3 || !parts[1]) return null;
  try {
    const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as { role?: unknown } | null;
    return claims?.role === "service_role" ? { key, isJwt: true } : null;
  } catch {
    return null;
  }
}

function createDefaultActiveRowReader(fetcher: typeof fetch, env: NodeJS.ProcessEnv) {
  const supabaseUrl = readOrigin(env.CMS_SUPABASE_URL);
  const serviceKey = parseServiceKey(env.CMS_PUBLISH_SERVICE_KEY);
  if (!supabaseUrl || !serviceKey) return null;

  return async (): Promise<SnapshotVersion | null> => {
    const response = await fetcher(
      new URL(`/rest/v1/snapshot_versions?status=eq.active&select=${SNAPSHOT_SELECT}&limit=1`, supabaseUrl),
      {
        method: "GET",
        headers: {
          apikey: serviceKey.key,
          ...(serviceKey.isJwt ? { Authorization: `Bearer ${serviceKey.key}` } : {}),
          Accept: "application/json",
          "Accept-Profile": "public",
        },
        redirect: "error",
        signal: AbortSignal.timeout(10_000),
        next: { tags: [SNAPSHOT_CACHE_TAG], revalidate: SNAPSHOT_CACHE_TTL_SECONDS },
      },
    );

    if (response.redirected || (response.status >= 300 && response.status < 400) || !response.ok) {
      throw new Error("Active snapshot metadata fetch failed");
    }

    const rows: unknown = await response.json();
    if (!Array.isArray(rows) || rows.length > 1) {
      throw new Error("Malformed active snapshot response");
    }
    if (rows.length === 0) return null;
    if (!isSnapshotVersion(rows[0]) || rows[0].status !== "active") {
      throw new Error("Invalid active snapshot row");
    }
    return rows[0];
  };
}

function createDefaultFallbackRowsReader(fetcher: typeof fetch, env: NodeJS.ProcessEnv) {
  const supabaseUrl = readOrigin(env.CMS_SUPABASE_URL);
  const serviceKey = parseServiceKey(env.CMS_PUBLISH_SERVICE_KEY);
  if (!supabaseUrl || !serviceKey) return null;

  return async (limit: number): Promise<SnapshotVersion[]> => {
    const response = await fetcher(
      new URL(
        `/rest/v1/snapshot_versions?status=in.(superseded,rolled_back)&schema_version=eq.${CURRENT_SCHEMA_VERSION}&select=${SNAPSHOT_SELECT}&order=activated_at.desc.nullslast,published_at.desc,id.desc&limit=${limit}`,
        supabaseUrl,
      ),
      {
        method: "GET",
        headers: {
          apikey: serviceKey.key,
          ...(serviceKey.isJwt ? { Authorization: `Bearer ${serviceKey.key}` } : {}),
          Accept: "application/json",
          "Accept-Profile": "public",
        },
        redirect: "error",
        signal: AbortSignal.timeout(10_000),
        next: { tags: [SNAPSHOT_CACHE_TAG], revalidate: SNAPSHOT_CACHE_TTL_SECONDS },
      },
    );
    if (response.redirected || (response.status >= 300 && response.status < 400) || !response.ok) {
      throw new Error("Fallback snapshot metadata fetch failed");
    }
    const rows: unknown = await response.json();
    if (!Array.isArray(rows) || rows.length > limit) {
      throw new Error("Malformed fallback snapshot response");
    }
    return rows.filter(isSnapshotVersion);
  };
}

function createDefaultUnpublishedChecker(fetcher: typeof fetch, env: NodeJS.ProcessEnv) {
  const supabaseUrl = readOrigin(env.CMS_SUPABASE_URL);
  const serviceKey = parseServiceKey(env.CMS_PUBLISH_SERVICE_KEY);
  if (!supabaseUrl || !serviceKey) return null;

  return async (): Promise<boolean> => {
    const response = await fetcher(
      new URL(
        `/rest/v1/snapshot_versions?select=status&order=deactivated_at.desc.nullslast,published_at.desc,id.desc&limit=1`,
        supabaseUrl,
      ),
      {
        method: "GET",
        headers: {
          apikey: serviceKey.key,
          ...(serviceKey.isJwt ? { Authorization: `Bearer ${serviceKey.key}` } : {}),
          Accept: "application/json",
          "Accept-Profile": "public",
        },
        redirect: "error",
        signal: AbortSignal.timeout(10_000),
        next: { tags: [SNAPSHOT_CACHE_TAG], revalidate: SNAPSHOT_CACHE_TTL_SECONDS },
      },
    );
    if (response.redirected || (response.status >= 300 && response.status < 400) || !response.ok) {
      throw new Error("Unpublished snapshot metadata fetch failed");
    }
    const rows: unknown = await response.json();
    if (!Array.isArray(rows) || rows.length > 1 ||
        (rows.length === 1 && (!object(rows[0]) || !isSnapshotStatus(rows[0].status)))) {
      throw new Error("Invalid unpublished snapshot metadata");
    }
    return rows[0]?.status === "unpublished";
  };
}

async function verifyCandidateSnapshot(
  row: SnapshotVersion,
  readSnapshotObject: (key: string) => Promise<string | null>,
): Promise<
  | { ok: true; payload: SnapshotPayload }
  | { ok: false; reason: SnapshotReadFailureReason }
> {
  if (!isSnapshotKey(row.snapshot_key) || !isSnapshotHash(row.snapshot_hash)) {
    return { ok: false, reason: "corrupted" };
  }
  if (row.schema_version !== CURRENT_SCHEMA_VERSION) {
    return { ok: false, reason: "incompatible" };
  }

  let rawText: string | null;
  try {
    rawText = await readSnapshotObject(row.snapshot_key);
  } catch {
    return { ok: false, reason: "unavailable" };
  }

  if (rawText === null) {
    return { ok: false, reason: "missing" };
  }

  const byteSize = Buffer.byteLength(rawText, "utf8");
  if (byteSize < 1 || byteSize > MAX_SNAPSHOT_BYTES) {
    return { ok: false, reason: "corrupted" };
  }

  if (sha256Hex(rawText) !== row.snapshot_hash) {
    return { ok: false, reason: "corrupted" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, reason: "corrupted" };
  }

  const validated = validateSnapshotPayload(parsed);
  if (!validated.ok) {
    return { ok: false, reason: validated.reason };
  }

  return { ok: true, payload: validated.payload };
}

/**
 * Reads, verifies, and returns the currently active published snapshot,
 * falling back deterministically to the latest valid superseded/rolled-back snapshot
 * if the active snapshot is missing, corrupted, incompatible, or unreadable.
 * Never queries draft or unpublished CMS tables and never leaks internal errors or credentials.
 */
export async function readActiveSnapshot(
  deps: SnapshotReaderDependencies = {},
): Promise<SnapshotReadResult> {
  const fetcher = deps.fetcher ?? fetch;
  const env = deps.env ?? process.env;

  const readActiveRow = deps.readActiveRow ?? createDefaultActiveRowReader(fetcher, env);
  const readSnapshotObject = deps.readSnapshotObject ?? createSnapshotStorage(fetcher, env, { cachedReads: true })?.get;
  if (!readActiveRow || !readSnapshotObject) {
    return { ok: false, reason: "unavailable", snapshot: null };
  }

  let primaryReason: SnapshotReadFailureReason = "missing";
  let activeRow: SnapshotVersion | null = null;
  try {
    activeRow = await readActiveRow();
  } catch {
    primaryReason = "unavailable";
  }

  if (activeRow) {
    if (activeRow.status !== "active") {
      primaryReason = "corrupted";
    } else {
      const verified = await verifyCandidateSnapshot(activeRow, readSnapshotObject);
      if (verified.ok) {
        return {
          ok: true,
          snapshot: verified.payload,
          meta: {
            snapshotId: activeRow.id,
            snapshotKey: activeRow.snapshot_key,
            snapshotHash: activeRow.snapshot_hash,
            schemaVersion: activeRow.schema_version,
            publishedAt: activeRow.published_at,
            activatedAt: activeRow.activated_at,
            isFallback: false,
          },
        };
      }
      primaryReason = verified.reason;
    }
  } else {
    const checkUnpublished = deps.isExplicitlyUnpublished ?? createDefaultUnpublishedChecker(fetcher, env);
    if (checkUnpublished) {
      try {
        if (await checkUnpublished()) {
          return { ok: false, reason: "missing", snapshot: null };
        }
      } catch {
        primaryReason = "unavailable";
      }
    }
  }

  const readFallbackRows = deps.readFallbackRows ?? createDefaultFallbackRowsReader(fetcher, env);
  if (readFallbackRows) {
    let candidates: SnapshotVersion[] = [];
    try {
      candidates = await readFallbackRows(FALLBACK_CANDIDATE_LIMIT);
    } catch {
      candidates = [];
    }

    for (const candidate of candidates) {
      if (candidate.status !== "superseded" && candidate.status !== "rolled_back") continue;
      if (activeRow && candidate.id === activeRow.id) continue;
      const verified = await verifyCandidateSnapshot(candidate, readSnapshotObject);
      if (verified.ok) {
        console.warn(`[cms:snapshot] Active snapshot failed (${primaryReason}); serving fallback snapshot ${candidate.id}.`);
        return {
          ok: true,
          snapshot: verified.payload,
          meta: {
            snapshotId: candidate.id,
            snapshotKey: candidate.snapshot_key,
            snapshotHash: candidate.snapshot_hash,
            schemaVersion: candidate.schema_version,
            publishedAt: candidate.published_at,
            activatedAt: candidate.activated_at,
            isFallback: true,
            fallbackFromReason: primaryReason,
          },
        };
      }
    }
  }

  console.warn(`[cms:snapshot] No valid snapshot available (${primaryReason}); falling back to static baseline.`);
  return { ok: false, reason: primaryReason, snapshot: null };
}

/**
 * Convenience wrapper returning the verified active SnapshotPayload or null when unavailable/invalid.
 */
export async function getActiveSnapshot(
  deps: SnapshotReaderDependencies = {},
): Promise<SnapshotPayload | null> {
  const result = await readActiveSnapshot(deps);
  return result.ok ? result.snapshot : null;
}

export function createCachedSnapshotReader(deps: SnapshotReaderDependencies = {}) {
  return {
    read: () => readActiveSnapshot(deps),
    get: () => getActiveSnapshot(deps),
  };
}

export function getSnapshotResources<K extends ContentResource>(
  snapshot: SnapshotPayload,
  resource: K,
): readonly PublicSnapshotRecord<K>[] {
  return snapshot.resources[resource];
}

export function findSnapshotArticleBySlug(
  snapshot: SnapshotPayload,
  slug: string,
): PublicSnapshotRecord<"articles"> | null {
  return snapshot.resources.articles.find((article) => article.slug === slug) ?? null;
}

export function findSnapshotPage(
  snapshot: SnapshotPayload,
  pageKey: string,
): PublicSnapshotRecord<"pages"> | null {
  return snapshot.resources.pages.find((page) => page.page_key === pageKey) ?? null;
}
