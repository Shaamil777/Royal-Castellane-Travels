import "server-only";

import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import { isIP } from "node:net";
import { readTrustedSupabaseOrigin } from "./auth/supabase";
import { uuid } from "./content-validation";

export type RateLimitDecision =
  | { allowed: true; hits: number; retryAfterSeconds: number }
  | { allowed: false; retryAfterSeconds: number; unavailable?: boolean };

export type DurableSecurityDeps = {
  fetcher?: typeof fetch;
  env?: NodeJS.ProcessEnv;
};

export type StructuredAuditEvent = {
  eventType: string;
  actorId?: string | null;
  targetUserId?: string | null;
  targetResource?: string | null;
  outcome: "success" | "denied" | "failed";
  reasonCode?: string | null;
  correlationId?: string | null;
  sourceContext?: string | null;
};

function readServiceKey(env: NodeJS.ProcessEnv = process.env): string | null {
  const key = env.CMS_ADMIN_SERVICE_KEY ?? env.CMS_PUBLISH_SERVICE_KEY ?? env.CMS_ENQUIRY_SERVICE_KEY;
  if (!key || key.trim() !== key || /[\x00-\x1f\x7f\s]/.test(key)) return null;
  if (/^sb_secret_[A-Za-z0-9_-]+$/.test(key)) return key;
  const parts = key.split(".");
  if (parts.length === 3 && parts[1]) {
    try {
      const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as { role?: unknown } | null;
      if (claims?.role === "service_role") return key;
    } catch {
      return null;
    }
  }
  return null;
}

function readRateLimitHmacSecret(env: NodeJS.ProcessEnv = process.env): string | null {
  const raw = env.CMS_RATE_LIMIT_HMAC_SECRET;
  if (raw && raw.trim().length >= 16) return raw.trim();
  return null;
}

export function normalizeClientIp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const first = raw.split(",")[0]?.trim() ?? "";
  if (!first) return null;
  const unwrapped = first.startsWith("[") && first.endsWith("]") ? first.slice(1, -1) : first;
  const mapped = unwrapped.toLowerCase().startsWith("::ffff:") ? unwrapped.slice(7) : unwrapped;
  const version = isIP(mapped);
  if (version === 4) return mapped;
  if (version === 6) return mapped.toLowerCase();
  return null;
}

export function extractTrustedClientIp(request: Request, trustVercel = false): string | null {
  if (!trustVercel) return null;
  return normalizeClientIp(request.headers.get("x-vercel-forwarded-for"));
}

export function deriveRateLimitKeyHash(
  scope: string,
  rawKey: string,
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  const secret = readRateLimitHmacSecret(env);
  if (!secret || !scope) return null;
  return createHmac("sha256", secret).update(`rc-ratelimit-v1:${scope}:${rawKey}`, "utf8").digest("hex");
}

export async function callServiceRpc(
  rpcName: string,
  args: Record<string, unknown>,
  deps: DurableSecurityDeps = {},
): Promise<{ ok: true; data: unknown } | { ok: false }> {
  const env = deps.env ?? process.env;
  const fetcher = deps.fetcher ?? fetch;
  const origin = readTrustedSupabaseOrigin(env);
  const key = readServiceKey(env);
  if (!origin || !key) return { ok: false };
  const headers: Record<string, string> = {
    apikey: key,
    "Content-Type": "application/json",
    ...(key.includes(".") ? { Authorization: `Bearer ${key}` } : {}),
  };
  try {
    const response = await fetcher(new URL(`/rest/v1/rpc/${rpcName}`, origin), {
      method: "POST",
      headers,
      body: JSON.stringify(args),
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    if (response.redirected || !response.ok) return { ok: false };
    const data = response.status === 204 ? null : await response.json().catch(() => null);
    return { ok: true, data };
  } catch {
    return { ok: false };
  }
}

/**
 * Atomic PostgreSQL-backed rate limit check.
 * Fails closed when the rate-limit RPC is unavailable or misconfigured.
 */
export async function checkDurableRateLimit(
  scope: string,
  rawKey: string,
  windowSeconds: number,
  maxHits: number,
  deps: DurableSecurityDeps = {},
): Promise<RateLimitDecision> {
  const env = deps.env ?? process.env;
  const keyHash = deriveRateLimitKeyHash(scope, rawKey, env);
  if (!keyHash) {
    return { allowed: false, retryAfterSeconds: 60, unavailable: true };
  }
  const result = await callServiceRpc(
    "cms_rate_limit_check",
    {
      p_scope: scope,
      p_key_hash: keyHash,
      p_window_seconds: windowSeconds,
      p_max_hits: maxHits,
    },
    deps,
  );
  if (!result.ok || !result.data || typeof result.data !== "object") {
    return { allowed: false, retryAfterSeconds: 60, unavailable: true };
  }
  const payload = result.data as { allowed?: unknown; hits?: unknown; retry_after_seconds?: unknown };
  if (typeof payload.allowed !== "boolean") {
    return { allowed: false, retryAfterSeconds: 60, unavailable: true };
  }
  const retryAfterSeconds =
    typeof payload.retry_after_seconds === "number" && payload.retry_after_seconds >= 1
      ? Math.ceil(payload.retry_after_seconds)
      : windowSeconds;
  if (!payload.allowed) {
    return { allowed: false, retryAfterSeconds };
  }
  return {
    allowed: true,
    hits: typeof payload.hits === "number" ? payload.hits : 1,
    retryAfterSeconds,
  };
}

/**
 * Records a PII-free structured security audit event.
 * Returns true if persisted, false if the audit write failed.
 */
export async function recordStructuredSecurityAudit(
  event: StructuredAuditEvent,
  deps: DurableSecurityDeps = {},
): Promise<boolean> {
  const res = await callServiceRpc(
    "cms_security_audit_event",
    {
      p_actor_id: event.actorId ?? null,
      p_target_user_id: event.targetUserId ?? null,
      p_event_type: event.eventType,
      p_outcome: event.outcome,
      p_target_resource: event.targetResource ?? null,
      p_reason_code: event.reasonCode ?? null,
      p_correlation_id: event.correlationId ?? null,
      p_source_context: event.sourceContext ?? null,
    },
    deps,
  );
  return res.ok;
}

function derivePkceSealKey(env: NodeJS.ProcessEnv = process.env): Buffer | null {
  const raw = env.CMS_PKCE_SEAL_SECRET ?? env.CMS_RATE_LIMIT_HMAC_SECRET;
  const secret = raw && raw.trim().length >= 16 ? raw.trim() : null;
  if (!secret) return null;
  return createHash("sha256").update(`rc-pkce-seal-v1:${secret}`, "utf8").digest();
}

export function sealPkceGrantSession(
  flowId: string,
  session: unknown,
  env: NodeJS.ProcessEnv = process.env,
): { v: 1; iv: string; tag: string; ct: string } | null {
  if (!uuid(flowId)) return null;
  const key = derivePkceSealKey(env);
  if (!key) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv, { authTagLength: 16 });
  cipher.setAAD(Buffer.from(`rc:pkce:grant:v1:${flowId.toLowerCase()}`, "utf8"));
  const ct = Buffer.concat([cipher.update(Buffer.from(JSON.stringify(session), "utf8")), cipher.final()]);
  return {
    v: 1,
    iv: iv.toString("base64url"),
    tag: cipher.getAuthTag().toString("base64url"),
    ct: ct.toString("base64url"),
  };
}

export function unsealPkceGrantSession<T = unknown>(
  flowId: string,
  envelope: unknown,
  env: NodeJS.ProcessEnv = process.env,
): T | null {
  if (!uuid(flowId) || !envelope || typeof envelope !== "object" || Array.isArray(envelope)) return null;
  const key = derivePkceSealKey(env);
  if (!key) return null;
  const obj = envelope as Record<string, unknown>;
  if (obj.v !== 1 || typeof obj.iv !== "string" || typeof obj.tag !== "string" || typeof obj.ct !== "string") {
    return null;
  }
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(obj.iv, "base64url"), { authTagLength: 16 });
    decipher.setAuthTag(Buffer.from(obj.tag, "base64url"));
    decipher.setAAD(Buffer.from(`rc:pkce:grant:v1:${flowId.toLowerCase()}`, "utf8"));
    const json = Buffer.concat([decipher.update(Buffer.from(obj.ct, "base64url")), decipher.final()]).toString("utf8");
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}
