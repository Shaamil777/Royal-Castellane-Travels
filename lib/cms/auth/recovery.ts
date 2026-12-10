import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cmsSupabaseSettings } from "./supabase";

export type RecoveryTokens = {
  accessToken: string;
  refreshToken: string;
  userId: string;
};

export type RecoveryUpdateResult = "updated" | "expired" | "rejected" | "mfa_required";

export class RecoveryMailerRateLimitError extends Error {
  readonly code = "over_email_send_rate_limit";
  constructor(message = "Email rate limit exceeded") {
    super(message);
    this.name = "RecoveryMailerRateLimitError";
  }
}

export type RecoverySession = {
  tokens?: RecoveryTokens;
  updatePassword(password: string): Promise<RecoveryUpdateResult>;
};

export type RecoveryAuth = {
  origin: string;
  sendLink(email: string, redirectTo: string): Promise<string | null>;
  exchange(code: string, verifier: string): Promise<RecoverySession | null>;
  updatePasswordWithTokens?(tokens: RecoveryTokens, password: string): Promise<RecoveryUpdateResult>;
};

const storageKey = "cms-recovery-auth";
const verifierKey = storageKey + "-code-verifier";
const recoverySuffix = "/recovery";

export function createCmsRecoveryAuth(): RecoveryAuth | null {
  const settings = cmsSupabaseSettings();
  if (!settings) return null;
  const { origin, url, key } = settings;

  function recoveryClient(verifier?: string) {
    // All SDK storage, including any exchanged Auth tokens, stays in server memory.
    const values = new Map<string, string>();
    if (verifier) values.set(verifierKey, JSON.stringify(verifier + recoverySuffix));
    const { auth } = createClient(url, key, {
      auth: {
        flowType: "pkce",
        storageKey,
        storage: {
          getItem: (name) => values.get(name) ?? null,
          setItem: (name, value) => { values.set(name, value); },
          removeItem: (name) => { values.delete(name); },
        },
        detectSessionInUrl: false,
        autoRefreshToken: false,
      },
      global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
    });
    return { auth, values };
  }

  async function applyPasswordUpdate(
    auth: ReturnType<typeof recoveryClient>["auth"],
    userId: string,
    password: string,
  ): Promise<RecoveryUpdateResult> {
    const identity = await auth.getUser();
    if (identity.error || identity.data.user?.id !== userId) return "expired";
    const updated = await auth.updateUser({ password });
    if (updated.error) {
      console.warn(
        `[cms-recovery] updateUser failed status=${updated.error.status ?? "unknown"} code=${updated.error.code ?? "unknown"}`,
      );
      if (updated.error.code === "insufficient_aal") return "mfa_required";
      if (updated.error.status === 401 || updated.error.code === "session_not_found") return "expired";
      if (!updated.error.status || updated.error.status >= 500) {
        throw new Error("Password update could not be confirmed");
      }
      return "rejected";
    }
    await auth.signOut({ scope: "global" }).catch(() => {});
    return "updated";
  }

  return {
    origin,
    async sendLink(email, redirectTo) {
      const { auth, values } = recoveryClient();
      const { error } = await auth.resetPasswordForEmail(email, { redirectTo });
      if (error) {
        console.warn(
          `[cms-recovery] resetPasswordForEmail failed status=${error.status ?? "unknown"} code=${error.code ?? "unknown"}`,
        );
        if (error.status === 429 || error.code === "over_email_send_rate_limit") {
          throw new RecoveryMailerRateLimitError();
        }
        return null;
      }
      const verifier: unknown = JSON.parse(values.get(verifierKey) ?? "null");
      if (typeof verifier !== "string" || !verifier.endsWith(recoverySuffix)) return null;
      return verifier.slice(0, -recoverySuffix.length);
    },
    async exchange(code, verifier) {
      const { auth } = recoveryClient(verifier);
      const { data, error } = await auth.exchangeCodeForSession(code);
      if (error || !data.session || !data.user) return null;
      const userId = data.user.id;
      const tokens: RecoveryTokens = {
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        userId,
      };

      return {
        tokens,
        updatePassword: (password) => applyPasswordUpdate(auth, userId, password),
      };
    },
    async updatePasswordWithTokens(tokens, password) {
      const { auth } = recoveryClient();
      const { data, error } = await auth.setSession({
        access_token: tokens.accessToken,
        refresh_token: tokens.refreshToken,
      });
      if (error || !data.session || data.user?.id !== tokens.userId) return "expired";
      return applyPasswordUpdate(auth, tokens.userId, password);
    },
  };
}
