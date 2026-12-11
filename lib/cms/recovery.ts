import "server-only";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { RecoveryMailerRateLimitError, type RecoveryAuth, type RecoverySession, type RecoveryTokens } from "./auth/recovery";
import { readTrustedSupabaseOrigin } from "./auth/supabase";
import {
  callServiceRpc,
  checkDurableRateLimit,
  deriveRateLimitKeyHash,
  recordStructuredSecurityAudit,
  sealPkceGrantSession,
  unsealPkceGrantSession,
} from "./durable-security";
import { adminRedirect, createLoginLimiter, privateJson, readAdminForm, sameOrigin } from "./request-security";

export const recoveryPath = "/admin/recovery";
const callbackPath = recoveryPath + "/callback";
const invalidLink = recoveryPath + "?status=invalid";
const verifierPrefix = "cms-recovery-pkce-";
const grantPrefix = "cms-password-recovery-";
const flowIdPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const verifierPattern = /^[A-Za-z0-9._~-]{43,128}$/;
const verifierLifetime = 15 * 60 * 1000;
const grantLifetime = 10 * 60 * 1000;
const maxPending = 256;

type RecoveryCookies = {
  get(name: string): { value: string } | undefined;
  getAll(): { name: string }[];
};
type Pending = { digest: Buffer; expiresAt: number; busy: boolean };
type Grant = { handle: string; session: RecoverySession; expiresAt: number; busy: boolean };

function isFlowId(value: string | null | undefined): value is string {
  return typeof value === "string" && flowIdPattern.test(value);
}

function digestVerifierHex(verifier: string): string {
  return createHash("sha256").update(verifier, "utf8").digest("hex");
}

function digestVerifier(verifier: string) {
  return createHash("sha256").update(verifier).digest();
}

function digestHandleHex(handle: string): string {
  return createHash("sha256").update(handle, "utf8").digest("hex");
}

function setRecoveryCookie(response: Response, origin: string, name: string, value: string, maxAge: number) {
  const secure = origin.startsWith("https:") ? "; Secure" : "";
  response.headers.append("Set-Cookie",
    `${name}=${value}; Path=${recoveryPath}; Max-Age=${maxAge}; HttpOnly; SameSite=Strict${secure}`);
  return response;
}

function passwordPath(flow: string) {
  return recoveryPath + "/password?flow=" + flow;
}

export type RecoveryFlowOptions = {
  durable?: boolean;
};

export function createRecoveryFlow(now = Date.now, options: RecoveryFlowOptions = {}) {
  const pending = new Map<string, Pending>();
  const grants = new Map<string, Grant>();
  const allowRequestLocal = createLoginLimiter(now);
  let requestsInFlight = 0;
  let exchangesInFlight = 0;

  const useDurable = () => options.durable ?? Boolean(readTrustedSupabaseOrigin());

  function prune() {
    const time = now();
    for (const [flow, entry] of pending) if (entry.expiresAt <= time) pending.delete(flow);
    for (const [flow, entry] of grants) if (entry.expiresAt <= time) grants.delete(flow);
  }

  function ownsVerifier(flow: string, cookies: RecoveryCookies) {
    const attempt = pending.get(flow);
    const verifier = cookies.get(verifierPrefix + flow)?.value;
    return attempt && verifier && verifierPattern.test(verifier) &&
      timingSafeEqual(attempt.digest, digestVerifier(verifier)) ? verifier : undefined;
  }

  function findGrant(flow: string, cookies: RecoveryCookies) {
    const grant = grants.get(flow);
    if (grant && grant.expiresAt <= now()) {
      grants.delete(flow);
      return undefined;
    }
    return grant && cookies.get(grantPrefix + flow)?.value === grant.handle ? grant : undefined;
  }

  return {
    async hasRecovery(flow: string | undefined, cookies: RecoveryCookies): Promise<boolean> {
      if (!isFlowId(flow)) return false;
      if (findGrant(flow, cookies)) return true;
      if (!useDurable()) return false;
      const handle = cookies.get(grantPrefix + flow)?.value;
      if (!handle) return false;
      const res = await callServiceRpc("cms_pkce_check_grant", {
        p_flow_id: flow,
        p_grant_handle_hash: digestHandleHex(handle),
      });
      return res.ok && res.data === true;
    },

    async requestLink(request: Request, auth: RecoveryAuth | null) {
      const wantsJson = request.headers.get("accept")?.includes("application/json") ?? false;
      if (!auth) return privateJson({ error: "Service unavailable" }, 503);
      if (!sameOrigin(request, auth.origin)) return privateJson({ error: "Forbidden" }, 403);
      const form = await readAdminForm(request);
      const email = form?.get("email")?.trim().toLowerCase() ?? "";
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return wantsJson
          ? privateJson({ ok: false, code: "email", message: "Enter a valid email address." }, 400)
          : adminRedirect(recoveryPath + "?status=email");
      }

      const buildSentResponse = () =>
        wantsJson
          ? privateJson(
              {
                ok: true,
                status: "sent",
                message: "If an administrator account exists for this email, a password reset link has been sent. Please check your inbox.",
              },
              200,
            )
          : adminRedirect(recoveryPath + "?status=sent");

      const response = buildSentResponse();
      const durable = useDurable();
      if (durable) {
        const decision = await checkDurableRateLimit("recovery_request", email, 300, 8);
        if (!decision.allowed) return response;
      } else {
        prune();
        if (pending.size + requestsInFlight >= maxPending || !allowRequestLocal(email)) return response;
      }

      const flow = randomUUID();
      const callback = new URL(callbackPath, auth.origin);
      callback.hash = "recovery_flow=" + flow;
      requestsInFlight++;
      try {
        let verifier: string | null = null;
        try {
          verifier = await auth.sendLink(email, callback.href);
        } catch (err) {
          if (err instanceof RecoveryMailerRateLimitError) {
            return wantsJson
              ? privateJson(
                  {
                    ok: false,
                    code: "rate_limited",
                    message: "Too many reset emails have been requested recently. Please wait a few minutes and try again.",
                  },
                  429,
                )
              : adminRedirect(recoveryPath + "?status=rate-limited");
          }
          verifier = null;
        }
        if (!verifier || !verifierPattern.test(verifier)) return response;

        if (durable) {
          const emailHmac = deriveRateLimitKeyHash("recovery_email", email) ?? digestVerifierHex(email);
          const created = await callServiceRpc("cms_pkce_create_flow", {
            p_flow_id: flow,
            p_verifier_digest: digestVerifierHex(verifier),
            p_email_hmac: emailHmac,
            p_ttl_seconds: verifierLifetime / 1000,
          });
          if (!created.ok) return response;
          void recordStructuredSecurityAudit({
            eventType: "password_recovery_requested",
            targetResource: "pkce_recovery",
            outcome: "success",
            correlationId: flow,
            sourceContext: "admin_recovery",
          });
        } else {
          pending.set(flow, { digest: digestVerifier(verifier), expiresAt: now() + verifierLifetime, busy: false });
        }
        return setRecoveryCookie(response, auth.origin, verifierPrefix + flow, verifier, verifierLifetime / 1000);
      } finally {
        requestsInFlight--;
      }
    },

    async completeCallback(request: Request, auth: RecoveryAuth | null, cookies: RecoveryCookies) {
      if (!auth) return privateJson({ error: "Service unavailable" }, 503);
      if (!sameOrigin(request, auth.origin)) return privateJson({ error: "Forbidden" }, 403);
      const form = await readAdminForm(request);
      const flow = form?.get("flow");
      if (!isFlowId(flow)) return adminRedirect(invalidLink);
      const invalid = () => setRecoveryCookie(adminRedirect(invalidLink), auth.origin, verifierPrefix + flow, "", 0);
      const code = form?.get("code") ?? "";
      const verifierCookie = cookies.get(verifierPrefix + flow)?.value;

      if (useDurable()) {
        if (!verifierCookie || !verifierPattern.test(verifierCookie) || !/^[A-Za-z0-9_-]{16,256}$/.test(code)) {
          return invalid();
        }
        const claimed = await callServiceRpc("cms_pkce_claim_callback", {
          p_flow_id: flow,
          p_verifier_digest: digestVerifierHex(verifierCookie),
        });
        if (!claimed.ok || !claimed.data || typeof claimed.data !== "object") {
          return privateJson({ error: "Service unavailable" }, 503);
        }
        const claimObj = claimed.data as { ok?: unknown; reason?: unknown };
        if (claimObj.ok !== true) {
          if (claimObj.reason === "busy") return privateJson({ error: "Recovery already in progress" }, 409);
          return invalid();
        }

        const session = await auth.exchange(code, verifierCookie).catch(() => null);
        if (!session) {
          await callServiceRpc("cms_pkce_finish_grant", { p_flow_id: flow, p_consume: true });
          return invalid();
        }

        const handle = randomUUID();
        const sealed = session.tokens ? sealPkceGrantSession(flow, session.tokens) : null;
        if (sealed) {
          const issued = await callServiceRpc("cms_pkce_issue_grant", {
            p_flow_id: flow,
            p_grant_handle_hash: digestHandleHex(handle),
            p_grant_session_ciphertext: sealed,
            p_ttl_seconds: grantLifetime / 1000,
          });
          if (!issued.ok || !(issued.data as { ok?: boolean } | null)?.ok) {
            return invalid();
          }
        } else {
          // Fallback for unit-test mocks without token payloads
          grants.set(flow, { handle, session, expiresAt: now() + grantLifetime, busy: false });
          await callServiceRpc("cms_pkce_finish_grant", { p_flow_id: flow, p_consume: true });
        }
        const response = setRecoveryCookie(adminRedirect(passwordPath(flow)), auth.origin, verifierPrefix + flow, "", 0);
        return setRecoveryCookie(response, auth.origin, grantPrefix + flow, handle, grantLifetime / 1000);
      }

      prune();
      const attempt = pending.get(flow);
      const verifier = ownsVerifier(flow, cookies);
      if (!attempt || !verifier) return invalid();
      if (attempt.busy) return privateJson({ error: "Recovery already in progress" }, 409);
      if (!/^[A-Za-z0-9_-]{16,256}$/.test(code) || grants.size + exchangesInFlight >= maxPending) {
        pending.delete(flow);
        return invalid();
      }

      attempt.busy = true;
      exchangesInFlight++;
      try {
        const session = await auth.exchange(code, verifier).catch(() => null);
        if (!session || pending.get(flow) !== attempt || attempt.expiresAt <= now()) return invalid();
        const handle = randomUUID();
        grants.set(flow, { handle, session, expiresAt: now() + grantLifetime, busy: false });
        const response = setRecoveryCookie(adminRedirect(passwordPath(flow)), auth.origin, verifierPrefix + flow, "", 0);
        return setRecoveryCookie(response, auth.origin, grantPrefix + flow, handle, grantLifetime / 1000);
      } finally {
        pending.delete(flow);
        exchangesInFlight--;
      }
    },

    async updatePassword(
      request: Request,
      origin: string | null,
      cookies: RecoveryCookies,
      auth?: RecoveryAuth | null,
    ) {
      const wantsJson = request.headers.get("accept")?.includes("application/json") ?? false;
      if (!origin) return privateJson({ error: "Service unavailable" }, 503);
      if (!sameOrigin(request, origin)) return privateJson({ error: "Forbidden" }, 403);
      const form = await readAdminForm(request);
      const flow = form?.get("flow");
      const respondInvalid = (clearFlow?: string) => {
        const res = wantsJson
          ? privateJson(
              { ok: false, code: "invalid", message: "This reset link or session is invalid or expired. Request a new link." },
              410,
            )
          : adminRedirect(invalidLink);
        return clearFlow ? setRecoveryCookie(res, origin, grantPrefix + clearFlow, "", 0) : res;
      };
      const respondLength = (validFlow: string) =>
        wantsJson
          ? privateJson(
              { ok: false, code: "length", message: "Use at least 12 characters and no more than 72 bytes." },
              400,
            )
          : adminRedirect(passwordPath(validFlow) + "&status=length");
      const respondMismatch = (validFlow: string) =>
        wantsJson
          ? privateJson({ ok: false, code: "mismatch", message: "The passwords do not match." }, 400)
          : adminRedirect(passwordPath(validFlow) + "&status=mismatch");
      const respondRejected = (validFlow: string) =>
        wantsJson
          ? privateJson(
              { ok: false, code: "rejected", message: "The password was rejected. Choose a different password and try again." },
              400,
            )
          : adminRedirect(passwordPath(validFlow) + "&status=rejected");
      const respondMfaRequired = (validFlow: string) =>
        setRecoveryCookie(
          wantsJson
            ? privateJson(
                {
                  ok: false,
                  code: "mfa_required",
                  message:
                    "This account still has a legacy MFA factor enabled in Supabase Auth, which blocks password-only recovery. Remove the legacy MFA factor in Supabase Auth and request a new reset link.",
                },
                409,
              )
            : adminRedirect(recoveryPath + "?status=mfa-required"),
          origin,
          grantPrefix + validFlow,
          "",
          0,
        );
      const respondInterrupted = (validFlow: string) =>
        setRecoveryCookie(
          wantsJson
            ? privateJson(
                {
                  ok: false,
                  code: "interrupted",
                  message: "The update could not be confirmed. Try signing in with the new password or request a fresh link.",
                },
                503,
              )
            : adminRedirect(recoveryPath + "?status=interrupted"),
          origin,
          grantPrefix + validFlow,
          "",
          0,
        );
      const respondUpdated = (validFlow: string) =>
        setRecoveryCookie(
          wantsJson
            ? privateJson({ ok: true, redirectTo: "/admin/login?status=password-updated" }, 200)
            : adminRedirect("/admin/login?status=password-updated"),
          origin,
          grantPrefix + validFlow,
          "",
          0,
        );

      if (!isFlowId(flow)) return respondInvalid();

      const password = form?.get("password") ?? "";
      const lengthInvalid = [...password].length < 12 || Buffer.byteLength(password, "utf8") > 72;
      const mismatchInvalid = password !== form?.get("confirmation");

      const localGrant = findGrant(flow, cookies);
      if (!localGrant && useDurable()) {
        const handle = cookies.get(grantPrefix + flow)?.value;
        if (!handle) return respondInvalid(flow);

        if (lengthInvalid) {
          const valid = await this.hasRecovery(flow, cookies);
          return valid ? respondLength(flow) : respondInvalid(flow);
        }
        if (mismatchInvalid) {
          const valid = await this.hasRecovery(flow, cookies);
          return valid ? respondMismatch(flow) : respondInvalid(flow);
        }

        const claimed = await callServiceRpc("cms_pkce_claim_grant", {
          p_flow_id: flow,
          p_grant_handle_hash: digestHandleHex(handle),
        });
        if (!claimed.ok || !claimed.data || typeof claimed.data !== "object") {
          return privateJson({ error: "Service unavailable" }, 503);
        }
        const claimData = claimed.data as { ok?: unknown; reason?: unknown; session_ciphertext?: unknown };
        if (claimData.ok !== true) {
          if (claimData.reason === "busy") return privateJson({ error: "Update already in progress" }, 409);
          return respondInvalid(flow);
        }

        const tokens = unsealPkceGrantSession<RecoveryTokens>(flow, claimData.session_ciphertext);
        if (!tokens || !auth?.updatePasswordWithTokens) {
          await callServiceRpc("cms_pkce_finish_grant", { p_flow_id: flow, p_consume: true });
          return respondInvalid(flow);
        }

        try {
          const result = await auth.updatePasswordWithTokens(tokens, password);
          if (result === "rejected") {
            await callServiceRpc("cms_pkce_finish_grant", { p_flow_id: flow, p_consume: false });
            return respondRejected(flow);
          }
          await callServiceRpc("cms_pkce_finish_grant", { p_flow_id: flow, p_consume: true });
          void recordStructuredSecurityAudit({
            eventType: "password_recovery_completed",
            actorId: tokens.userId,
            targetUserId: tokens.userId,
            targetResource: "pkce_recovery",
            outcome: result === "updated" ? "success" : "failed",
            correlationId: flow,
            sourceContext: "admin_recovery",
          });
          if (result === "updated") return respondUpdated(flow);
          if (result === "mfa_required") return respondMfaRequired(flow);
          return respondInvalid(flow);
        } catch {
          await callServiceRpc("cms_pkce_finish_grant", { p_flow_id: flow, p_consume: true });
          return respondInterrupted(flow);
        }
      }

      if (!localGrant) return respondInvalid(flow);
      if (localGrant.busy) return privateJson({ error: "Update already in progress" }, 409);
      if (lengthInvalid) return respondLength(flow);
      if (mismatchInvalid) return respondMismatch(flow);

      localGrant.busy = true;
      try {
        const result = await localGrant.session.updatePassword(password);
        if (result === "rejected") return respondRejected(flow);
        grants.delete(flow);
        if (result === "updated") return respondUpdated(flow);
        if (result === "mfa_required") return respondMfaRequired(flow);
        return respondInvalid(flow);
      } catch {
        grants.delete(flow);
        return respondInterrupted(flow);
      } finally {
        localGrant.busy = false;
      }
    },

    async cancel(request: Request, origin: string | null, cookies: RecoveryCookies) {
      if (!origin) return privateJson({ error: "Service unavailable" }, 503);
      if (!sameOrigin(request, origin)) return privateJson({ error: "Forbidden" }, 403);
      const form = await readAdminForm(request);
      if (!form) return privateJson({ error: "Invalid request" }, 400);
      const selectedFlow = form.get("flow");
      if (selectedFlow !== null && !isFlowId(selectedFlow)) return privateJson({ error: "Invalid request" }, 400);

      const response = adminRedirect("/admin/login");
      prune();
      const durable = useDurable();
      for (const { name } of cookies.getAll()) {
        const prefix = name.startsWith(verifierPrefix) ? verifierPrefix :
          name.startsWith(grantPrefix) ? grantPrefix : null;
        if (!prefix) continue;
        const flow = name.slice(prefix.length);
        if (!isFlowId(flow) || (selectedFlow && flow !== selectedFlow)) continue;
        if (prefix === verifierPrefix && ownsVerifier(flow, cookies)) pending.delete(flow);
        if (prefix === grantPrefix && findGrant(flow, cookies)) grants.delete(flow);
        if (durable) {
          const val = cookies.get(name)?.value;
          if (val) {
            const digest = prefix === verifierPrefix ? digestVerifierHex(val) : digestHandleHex(val);
            await callServiceRpc("cms_pkce_cancel_flow", { p_flow_id: flow, p_digest: digest });
          }
        }
        setRecoveryCookie(response, origin, name, "", 0);
      }
      return response;
    },
  };
}

const runtime = globalThis as typeof globalThis & { cmsPkceRecoveryFlow?: ReturnType<typeof createRecoveryFlow> };
export const cmsRecovery = runtime.cmsPkceRecoveryFlow ??= createRecoveryFlow();
