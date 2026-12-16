import "server-only";
import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";
import { isAuthSessionMissingError, type AuthError } from "@supabase/supabase-js";
import type { AdminDirectory, AuthProvider } from "./provider";
import { logCmsLoginDiagnostic } from "../login-diagnostics";
import { createContentRepository, type ContentRepository } from "../content";
import { createEnquiryRepository, type EnquiryRepository } from "../enquiries";

const sessionCookie = "cms-session";
type CookiePort = Required<Pick<CookieMethodsServer, "getAll" | "setAll">>;

export function readOrigin(value: string | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
    if (url.protocol !== "https:" && !(loopback && url.protocol === "http:")) return null;
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function cmsOrigin() {
  return readOrigin(process.env.CMS_ORIGIN);
}

export function isCmsSessionCookie(name: string) {
  return name === sessionCookie || name === sessionCookie + "-code-verifier" ||
    /^cms-session(?:-code-verifier)?\.\d+$/.test(name);
}

function invalidSession(error: AuthError) {
  return isAuthSessionMissingError(error) || error.status === 401 || error.status === 403 ||
    error.code === "bad_jwt" || error.code === "session_expired" || error.code === "session_not_found" ||
    error.code === "refresh_token_not_found" || error.code === "refresh_token_already_used" ||
    error.code === "user_not_found";
}

export function cmsSupabaseSettings() {
  const origin = cmsOrigin();
  const url = readOrigin(process.env.CMS_SUPABASE_URL);
  const key = process.env.CMS_SUPABASE_PUBLISHABLE_KEY;
  // A legacy anon JWT may be used by the local CLI. Reject legacy service-role JWTs.
  const legacyPayload = key?.split(".")[1];
  let publishable = key?.startsWith("sb_publishable_");
  if (!publishable && legacyPayload) {
    try {
      publishable = JSON.parse(Buffer.from(legacyPayload, "base64url").toString("utf8")).role === "anon";
    } catch {
      publishable = false;
    }
  }
  if (!origin || !url || !key || !publishable) return null;
  return { origin, url, key };
}

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);
const IPV4_LITERAL = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const DNS_HOSTNAME = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

/**
 * Validates and returns the trusted Supabase origin from environment configuration
 * for server-only privileged RPC calls (no hardcoded hosts, no request-controlled URLs).
 */
export function readTrustedSupabaseOrigin(env: NodeJS.ProcessEnv = process.env): string | null {
  const settings = env === process.env ? cmsSupabaseSettings() : null;
  const rawOrigin = settings ? settings.url : readOrigin(env.CMS_SUPABASE_URL);
  const appOrigin = settings ? settings.origin : readOrigin(env.CMS_ORIGIN);
  const pubKey = settings ? settings.key : env.CMS_SUPABASE_PUBLISHABLE_KEY;
  if (!rawOrigin || !appOrigin || !pubKey) return null;

  try {
    const parsed = new URL(env.CMS_SUPABASE_URL ?? "");
    if (parsed.username || parsed.password || parsed.pathname !== "/" || parsed.search || parsed.hash) {
      return null;
    }
    const isLoopback = LOOPBACK_HOSTS.has(parsed.hostname);
    if (parsed.protocol === "http:") {
      return isLoopback ? parsed.origin : null;
    }
    if (parsed.protocol === "https:") {
      if (parsed.port !== "") return null;
      if (isLoopback) return parsed.origin;
      if (IPV4_LITERAL.test(parsed.hostname) || parsed.hostname.startsWith("[")) return null;
      if (!DNS_HOSTNAME.test(parsed.hostname)) return null;
      return parsed.origin;
    }
    return null;
  } catch {
    return null;
  }
}

function hasPasswordAuthentication(accessToken: string) {
  try {
    const claims = JSON.parse(Buffer.from(accessToken.split(".")[1], "base64url").toString("utf8"));
    return Array.isArray(claims.amr) && claims.amr.some((entry: { method?: string } | null) =>
      entry?.method === "password");
  } catch {
    return false;
  }
}

export function createSupabaseProvider(cookies: CookiePort): (AuthProvider & AdminDirectory & {
  clearCookies(): Promise<void>;
  content: ContentRepository;
  enquiries: EnquiryRepository;
}) | null {
  const settings = cmsSupabaseSettings();
  if (!settings) return null;
  const { origin, url, key } = settings;
  let signingIn = false;
  let signedInUserId: string | undefined;
  // Request-scoped memoization: each HTTP request/RSC render constructs a fresh provider instance.
  // Eliminates redundant /auth/v1/user + admin_profiles fan-out across repository calls in the same request,
  // while clearAuthCache() forces a fresh live check before privileged publish/rollback/unpublish RPCs.
  let identifyMemo: Promise<import("./provider").AuthIdentity | null> | null = null;
  const profileMemo = new Map<string, Promise<import("./provider").AdminProfile | null>>();
  function clearAuthCache() {
    identifyMemo = null;
    profileMemo.clear();
  }
  const options = { path: "/", httpOnly: true, sameSite: "lax" as const, secure: origin.startsWith("https:") };
  const client = createServerClient(url, key, {
    cookieOptions: { ...options, name: sessionCookie },
    cookies: {
      getAll: () => cookies.getAll(),
      async setAll(updates, headers) {
        try {
          await cookies.setAll(updates, headers);
        } catch (error) {
          if (signingIn || signedInUserId) logCmsLoginDiagnostic("session_cookie_write_failed");
          throw error;
        }
      },
    },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });

  async function clearCookies() {
    const current = (await cookies.getAll()) ?? [];
    const expired = current.filter(({ name }) => isCmsSessionCookie(name)).map(({ name }) => ({
      name, value: "", options: { ...options, maxAge: 0 },
    }));
    if (expired.length) await cookies.setAll(expired, {});
  }

  const provider: AuthProvider & AdminDirectory & { clearCookies(): Promise<void> } = {
    clearCookies,
    clearAuthCache,
    async identify() {
      if (identifyMemo) return identifyMemo;
      const promise = (async () => {
        const current = await client.auth.getSession();
        if (current.error && !invalidSession(current.error)) throw current.error;
        const accessToken = current.data.session?.access_token;
        if (!accessToken) {
          if (signedInUserId) logCmsLoginDiagnostic("session_identity_unavailable", current.error?.code);
          return null;
        }

        // Ask Supabase to verify this exact JWT before trusting its authentication method.
        const { data, error } = await client.auth.getUser(accessToken);
        if (signedInUserId) {
          if (error || !data.user) logCmsLoginDiagnostic("session_identity_unavailable", error?.code);
          else if (data.user.id !== signedInUserId) logCmsLoginDiagnostic("authenticated_uuid_mismatch");
        }
        if (error && !invalidSession(error)) throw error;
        if (error || !data.user || !hasPasswordAuthentication(accessToken)) return null;
        return {
          id: data.user.id,
          email: typeof data.user.email === "string" ? data.user.email : undefined,
          userMetadata:
            data.user.user_metadata && typeof data.user.user_metadata === "object"
              ? (data.user.user_metadata as Record<string, unknown>)
              : undefined,
        };
      })();
      identifyMemo = promise;
      promise.catch(() => {
        if (identifyMemo === promise) identifyMemo = null;
      });
      return promise;
    },
    async findProfile(id) {
      const existing = profileMemo.get(id);
      if (existing) return existing;
      const promise = (async () => {
        const { data, error } = await client.from("admin_profiles")
          .select("id,display_name,role,is_active").eq("id", id).maybeSingle();
        if (error) throw error;
        return data;
      })();
      profileMemo.set(id, promise);
      promise.catch(() => {
        if (profileMemo.get(id) === promise) profileMemo.delete(id);
      });
      return promise;
    },
    async signIn(email, password) {
      clearAuthCache();
      signingIn = true;
      signedInUserId = undefined;
      try {
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) {
          logCmsLoginDiagnostic("supabase_sign_in_error", error.code);
          if (error.code !== "invalid_credentials" && error.code !== "email_not_confirmed" &&
              error.code !== "user_banned" && error.code !== "user_not_found") throw error;
          return false;
        }
        if (!data.session) {
          logCmsLoginDiagnostic("supabase_no_session");
          return false;
        }
        signedInUserId = data.session.user?.id;
        return true;
      } finally {
        signingIn = false;
      }
    },
    async signOut(scope: "local" | "global" = "global") {
      clearAuthCache();
      signedInUserId = undefined;
      try {
        const { error } = await client.auth.signOut({ scope });
        if (error && !invalidSession(error)) throw error;
      } finally {
        await clearCookies();
      }
    },
    async updateSelfProfile(input) {
      clearAuthCache();
      const { error } = await client.auth.updateUser({
        data: {
          cms_display_name: input.displayName,
          cms_avatar_url: input.avatarUrl,
          cms_avatar_media_id: input.avatarMediaId,
          cms_profile_completed_at: input.completedAt,
        },
      });
      if (error) {
        if (invalidSession(error)) return false;
        throw error;
      }
      return true;
    },
    async listProfiles() {
      const { data, error } = await client.rpc("cms_list_admin_profiles");
      if (error) throw error;
      return data;
    },
    async changeProfile(change) {
      clearAuthCache();
      const { error } = await client.rpc("cms_update_admin_profile", {
        p_target_id: change.id,
        p_role: change.role,
        p_active: change.active,
        p_expected_revision: change.revision,
      });
      if (!error) return "changed";
      if (error.code === "42501") return "forbidden";
      if (error.code === "P0002") return "missing";
      if (error.code === "23514" || error.code === "40001") return "conflict";
      throw error;
    },
  };
  return {
    ...provider,
    content: createContentRepository(provider, (name, args) => client.rpc(name, args)),
    enquiries: createEnquiryRepository(provider, (name, args) => client.rpc(name, args)),
  };
}
