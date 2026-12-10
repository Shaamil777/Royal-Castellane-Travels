import "server-only";

import { readTrustedSupabaseOrigin } from "./auth/supabase";
import { uuid } from "./content-validation";

function readAdminServiceKey(env: NodeJS.ProcessEnv = process.env): string | null {
  const key = env.CMS_ADMIN_SERVICE_KEY ?? env.CMS_PUBLISH_SERVICE_KEY;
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

/**
 * Revokes all refresh sessions for a Supabase Auth user via the Admin API.
 * Note: Existing short-lived JWT access tokens remain syntactically valid until exp,
 * while admin_profiles.is_active and role checks block protected CMS requests immediately.
 */
export async function revokeUserSessions(
  userId: string,
  deps: { fetcher?: typeof fetch; env?: NodeJS.ProcessEnv } = {},
): Promise<boolean> {
  const env = deps.env ?? process.env;
  const fetcher = deps.fetcher ?? fetch;
  const origin = readTrustedSupabaseOrigin(env);
  const key = readAdminServiceKey(env);
  if (!uuid(userId) || !origin || !key) return false;
  try {
    const response = await fetcher(new URL(`/auth/v1/admin/users/${userId.toLowerCase()}/logout`, origin), {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    return !response.redirected && response.ok;
  } catch {
    return false;
  }
}
