import "server-only";

import { cmsSupabaseSettings, readOrigin } from "./auth/supabase";

export const HEALTH_CACHE_CONTROL = "no-store";
export const READINESS_TIMEOUT_MS = 4_000;

export type HealthDependencies = {
  env?: NodeJS.ProcessEnv;
  fetcher?: typeof fetch;
  timeoutMs?: number;
  signal?: AbortSignal;
};

type OptionalCloudinaryState = "unconfigured" | "available" | "degraded";

function isPublishableKey(key: string | undefined): key is string {
  if (!key) return false;
  if (key.startsWith("sb_publishable_")) return true;
  const payload = key.split(".")[1];
  if (!payload) return false;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")).role === "anon";
  } catch {
    return false;
  }
}

function readRequiredSupabaseConfig(env: NodeJS.ProcessEnv): { url: string; key: string } | null {
  if (env === process.env) {
    const settings = cmsSupabaseSettings();
    return settings ? { url: settings.url, key: settings.key } : null;
  }
  const origin = readOrigin(env.CMS_ORIGIN);
  const url = readOrigin(env.CMS_SUPABASE_URL);
  const key = env.CMS_SUPABASE_PUBLISHABLE_KEY;
  if (!origin || !url || !isPublishableKey(key)) return null;
  return { url, key };
}

function combinedSignal(timeoutMs: number, parentSignal?: AbortSignal): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  return parentSignal ? AbortSignal.any([parentSignal, timeoutSignal]) : timeoutSignal;
}

async function checkOptionalCloudinary(
  env: NodeJS.ProcessEnv,
  fetcher: typeof fetch,
  timeoutMs: number,
  parentSignal?: AbortSignal,
): Promise<OptionalCloudinaryState> {
  const cloud = env.CLOUDINARY_CLOUD_NAME;
  const key = env.CLOUDINARY_API_KEY;
  const secret = env.CLOUDINARY_API_SECRET;
  if (!cloud || !/^[a-z0-9_-]{1,64}$/.test(cloud) || !key?.trim() || !secret?.trim()) {
    return "unconfigured";
  }
  try {
    const response = await fetcher(`https://api.cloudinary.com/v1_1/${cloud}/ping`, {
      method: "GET",
      headers: {
        Authorization: "Basic " + Buffer.from(`${key}:${secret}`).toString("base64"),
      },
      redirect: "error",
      cache: "no-store",
      signal: combinedSignal(timeoutMs, parentSignal),
    });
    if (response.redirected || !response.ok) return "degraded";
    return "available";
  } catch {
    return "degraded";
  }
}

function healthJson(body: { status: "ok" | "ready" | "not_ready" }, status: number): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": HEALTH_CACHE_CONTROL },
  });
}

/**
 * Liveness handler: confirms the Next.js server process can handle HTTP requests
 * without making database, storage, or external network calls.
 */
export function handleLiveness(): Response {
  return healthJson({ status: "ok" }, 200);
}

/**
 * Readiness handler: validates required Supabase configuration and performs a bounded,
 * read-only Supabase Auth health check with the publishable key without querying
 * customer enquiries, CMS content, or exposing service-role credentials.
 * Optional integrations (such as Cloudinary) never fail core readiness.
 */
export async function handleReadiness(deps: HealthDependencies = {}): Promise<Response> {
  const env = deps.env ?? process.env;
  const fetcher = deps.fetcher ?? fetch;
  const timeoutMs = deps.timeoutMs ?? READINESS_TIMEOUT_MS;

  if (deps.signal?.aborted) {
    return healthJson({ status: "not_ready" }, 503);
  }

  const config = readRequiredSupabaseConfig(env);
  if (!config) {
    return healthJson({ status: "not_ready" }, 503);
  }

  try {
    const [supabaseResponse] = await Promise.all([
      fetcher(new URL("/auth/v1/health", config.url), {
        method: "GET",
        headers: {
          apikey: config.key,
        },
        redirect: "error",
        cache: "no-store",
        signal: combinedSignal(timeoutMs, deps.signal),
      }),
      // Bounded optional dependency check: failure degrades only the optional check, never core readiness.
      checkOptionalCloudinary(env, fetcher, timeoutMs, deps.signal),
    ]);

    if (
      supabaseResponse.redirected ||
      (supabaseResponse.status >= 300 && supabaseResponse.status < 400) ||
      !supabaseResponse.ok
    ) {
      return healthJson({ status: "not_ready" }, 503);
    }

    return healthJson({ status: "ready" }, 200);
  } catch {
    return healthJson({ status: "not_ready" }, 503);
  }
}
