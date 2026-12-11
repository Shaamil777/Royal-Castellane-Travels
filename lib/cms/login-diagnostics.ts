import "server-only";

// Temporary local diagnostics. Log only a fixed stage and an explicitly allowed code.
type LoginDiagnosticStage =
  | "form_validation_failed"
  | "supabase_sign_in_error"
  | "supabase_no_session"
  | "authenticated_uuid_mismatch"
  | "profile_uuid_mismatch"
  | "profile_missing"
  | "profile_inactive"
  | "profile_role_invalid"
  | "profile_permission_denied"
  | "session_cookie_write_failed"
  | "session_identity_unavailable"
  | "auth_provider_unavailable"
  | "rate_limit_unavailable"
  | "access_check_unavailable"
  | "login_unavailable"
  | "server_session_established";

const safeAuthCodes = new Set([
  "invalid_credentials",
  "email_not_confirmed",
  "user_banned",
  "user_not_found",
  "bad_jwt",
  "session_expired",
  "session_not_found",
  "refresh_token_not_found",
  "refresh_token_already_used",
]);

export function logCmsLoginDiagnostic(stage: LoginDiagnosticStage, code?: string) {
  if (process.env.NODE_ENV !== "development") return;
  const safeCode = code && safeAuthCodes.has(code) ? ` code=${code}` : "";
  console.warn(`[CMS login] stage=${stage}${safeCode}`);
}
