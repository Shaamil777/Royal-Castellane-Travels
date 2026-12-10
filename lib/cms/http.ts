import "server-only";
import { checkCmsAccess } from "./access";
import type { AdminDirectory, AuthProvider } from "./auth/provider";
import { logCmsLoginDiagnostic } from "./login-diagnostics";
import { isCmsRole } from "./permissions";
import { checkDurableRateLimit, recordStructuredSecurityAudit } from "./durable-security";
import { revokeUserSessions } from "./session-revocation";
import { adminRedirect, privateJson, readAdminForm, safeAdminPath, sameOrigin } from "./request-security";

type Dependencies = {
  origin: string | null;
  auth: (AuthProvider & AdminDirectory) | null;
};
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const denied = () => adminRedirect("/admin/login?error=credentials");
const unavailable = () => privateJson({ error: "Service unavailable" }, 503);

export async function login(
  request: Request,
  { auth, origin }: Dependencies,
  allowLogin?: (email: string) => boolean | Promise<boolean>,
): Promise<Response> {
  const wantsJson = request.headers.get("accept")?.includes("application/json") ?? false;
  const respondDenied = () =>
    wantsJson
      ? privateJson({ ok: false, code: "credentials", message: "Unable to sign in with those credentials." }, 401)
      : denied();
  const respondUnavailable = () =>
    wantsJson
      ? privateJson({ ok: false, code: "unavailable", message: "Sign-in is temporarily unavailable. Please try again shortly." }, 503)
      : unavailable();
  const respondRateLimited = () =>
    wantsJson
      ? privateJson({ ok: false, code: "rate_limited", message: "Too many sign-in attempts. Please wait a few minutes and try again." }, 429)
      : privateJson({ error: "Try again later" }, 429);

  if (!origin) {
    logCmsLoginDiagnostic("auth_provider_unavailable");
    return respondUnavailable();
  }
  if (!sameOrigin(request, origin)) return privateJson({ error: "Forbidden" }, 403);
  if (!auth) {
    logCmsLoginDiagnostic("auth_provider_unavailable");
    return respondUnavailable();
  }
  const form = await readAdminForm(request);
  if (!form) {
    logCmsLoginDiagnostic("form_validation_failed");
    return privateJson({ error: "Invalid request" }, 400);
  }
  const email = form.get("email")?.trim().toLowerCase() ?? "";
  const password = form.get("password") ?? "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || !password || password.length > 1024) {
    logCmsLoginDiagnostic("form_validation_failed");
    return respondDenied();
  }
  if (allowLogin) {
    if (!(await allowLogin(email))) return respondRateLimited();
  } else {
    const [acctLimit, globalLimit] = await Promise.all([
      checkDurableRateLimit("login_account", email, 300, 8),
      checkDurableRateLimit("login_global", "all", 300, 100),
    ]);
    if (!acctLimit.allowed || !globalLimit.allowed) {
      if ((acctLimit as { unavailable?: boolean }).unavailable || (globalLimit as { unavailable?: boolean }).unavailable) {
        logCmsLoginDiagnostic("rate_limit_unavailable");
        return respondUnavailable();
      }
      return respondRateLimited();
    }
  }

  try {
    if (!await auth.signIn(email, password)) {
      void recordStructuredSecurityAudit({
        eventType: "login_failed",
        targetResource: "session",
        outcome: "failed",
        reasonCode: "invalid_credentials",
        sourceContext: "admin_login",
      });
      return respondDenied();
    }
    const access = await checkCmsAccess(auth);
    if (access.status === 200) {
      logCmsLoginDiagnostic("server_session_established");
      void recordStructuredSecurityAudit({
        eventType: "login_succeeded",
        actorId: access.admin.id,
        targetUserId: access.admin.id,
        targetResource: "session",
        outcome: "success",
        sourceContext: "admin_login",
      });
      const nextPath = safeAdminPath(form.get("next"));
      if (wantsJson) {
        const redirectTo = access.admin.needsProfileSetup ? "/admin/profile?setup=1" : nextPath;
        return privateJson({ ok: true, redirectTo }, 200);
      }
      return adminRedirect(nextPath);
    }
    if (access.status === 403) logCmsLoginDiagnostic(access.reason);
    if (access.status === 503) logCmsLoginDiagnostic("access_check_unavailable");
    await auth.signOut("local");
    return access.status === 503 ? respondUnavailable() : respondDenied();
  } catch {
    logCmsLoginDiagnostic("login_unavailable");
    return respondUnavailable();
  }
}

export async function logout(request: Request, { auth, origin }: Dependencies): Promise<Response> {
  if (!origin) {
    logCmsLoginDiagnostic("auth_provider_unavailable");
    return unavailable();
  }
  if (!sameOrigin(request, origin)) return privateJson({ error: "Forbidden" }, 403);
  if (!auth) {
    logCmsLoginDiagnostic("auth_provider_unavailable");
    return unavailable();
  }
  let actorId: string | null = null;
  try {
    actorId = (await auth.identify())?.id ?? null;
  } catch {
    actorId = null;
  }
  try {
    await auth.signOut("global");
    if (actorId) {
      void recordStructuredSecurityAudit({
        eventType: "session_revoked",
        actorId,
        targetUserId: actorId,
        targetResource: "session",
        outcome: "success",
        sourceContext: "admin_logout",
      });
    }
  } catch {
    // The adapter clears local cookies even if provider revocation fails.
    console.warn("CMS logout could not confirm remote session revocation");
  }
  return adminRedirect("/admin/login");
}

function accessError(status: 401 | 403 | 503) {
  if (status === 503) return unavailable();
  return privateJson({ error: status === 401 ? "Unauthorized" : "Forbidden" }, status);
}

export async function session(auth: Dependencies["auth"]): Promise<Response> {
  const access = await checkCmsAccess(auth);
  if (access.status !== 200) return accessError(access.status);
  const { displayName, role, permissions } = access.admin;
  return privateJson({ displayName, role, permissions });
}

export async function changeAdministrator(
  request: Request,
  { auth, origin, revokeSessions = revokeUserSessions }: Dependencies & { revokeSessions?: (userId: string) => Promise<boolean> },
): Promise<Response> {
  if (!origin) {
    logCmsLoginDiagnostic("auth_provider_unavailable");
    return unavailable();
  }
  if (!sameOrigin(request, origin)) return privateJson({ error: "Forbidden" }, 403);
  if (!auth) {
    logCmsLoginDiagnostic("auth_provider_unavailable");
    return unavailable();
  }
  const access = await checkCmsAccess(auth, "administrators:manage");
  if (access.status !== 200) return accessError(access.status);
  const form = await readAdminForm(request);
  const id = form?.get("id");
  const role = form?.get("role");
  const active = form?.get("active");
  const revision = form?.get("revision") ?? "";
  if (!id || !uuid.test(id) || !isCmsRole(role) || !/^(true|false)$/.test(active ?? "") ||
      !/^\d{1,10}$/.test(revision) || Number(revision) > 2147483647) {
    return privateJson({ error: "Invalid administrator change" }, 400);
  }
  try {
    const isActive = active === "true";
    const result = await auth.changeProfile({ id, role, active: isActive, revision: Number(revision) });
    switch (result) {
      case "changed": {
        let revocationWarning = false;
        if (!isActive || role !== "super_admin") {
          const revoked = await revokeSessions(id).catch(() => false);
          if (!revoked) {
            revocationWarning = true;
            console.warn("CMS administrator change could not confirm global session revocation");
          }
          await recordStructuredSecurityAudit({
            actorId: access.admin.id,
            targetUserId: id,
            targetResource: "admin_profile",
            eventType: !isActive ? "admin_deactivated" : "admin_role_changed",
            outcome: revoked ? "success" : "failed",
            reasonCode: !isActive ? "deactivated" : role,
            sourceContext: "admin_api",
          });
        }
        return adminRedirect(revocationWarning ? "/admin/administrators?status=revocation-pending" : "/admin/administrators");
      }
      case "conflict": return adminRedirect("/admin/administrators?error=conflict");
      case "forbidden": return accessError(403);
      case "missing": return privateJson({ error: "Administrator not found" }, 404);
    }
  } catch {
    return unavailable();
  }
}
