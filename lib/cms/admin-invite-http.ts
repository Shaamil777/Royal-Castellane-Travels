import "server-only";

import { checkCmsAccess } from "./access";
import type { AuthProvider } from "./auth/provider";
import { readTrustedSupabaseOrigin } from "./auth/supabase";
import { recordStructuredSecurityAudit } from "./durable-security";
import { privateJson, sameOrigin } from "./request-security";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INVITABLE_ROLES = new Set(["editor", "viewer"] as const);
type InvitableRole = "editor" | "viewer";

export type InviteProvisioner = (input: {
  email: string;
  role: InvitableRole;
  redirectTo: string;
}) => Promise<{ ok: true } | { ok: false; code: "conflict" | "unavailable"; message?: string }>;

async function defaultSupabaseInviter(input: {
  email: string;
  role: InvitableRole;
  redirectTo: string;
}): Promise<{ ok: true } | { ok: false; code: "conflict" | "unavailable"; message?: string }> {
  const supabaseOrigin = readTrustedSupabaseOrigin();
  const serviceKey = process.env.CMS_ADMIN_SERVICE_KEY?.trim();
  if (!supabaseOrigin || !serviceKey) {
    return {
      ok: false,
      code: "unavailable",
      message: "Administrator invitation service is not configured.",
    };
  }

  const inviteUrl = new URL("/auth/v1/invite", supabaseOrigin);
  inviteUrl.searchParams.set("redirect_to", input.redirectTo);

  const inviteRes = await fetch(inviteUrl, {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
    },
    body: JSON.stringify({
      email: input.email,
      data: { cms_invited_role: input.role },
    }),
  });

  const inviteBody = await inviteRes.json().catch(() => null);
  if (!inviteRes.ok) {
    const rawMsg = typeof inviteBody?.msg === "string" ? inviteBody.msg : typeof inviteBody?.message === "string" ? inviteBody.message : "";
    if (inviteRes.status === 422 || /already.*registered|exists/i.test(rawMsg)) {
      return {
        ok: false,
        code: "conflict",
        message: "An account with this email address already exists.",
      };
    }
    return { ok: false, code: "unavailable", message: "Could not send invitation right now." };
  }

  const invitedUserId = typeof inviteBody?.id === "string" ? inviteBody.id : null;
  if (!invitedUserId) {
    return { ok: false, code: "unavailable", message: "Invitation could not be confirmed." };
  }

  // Provision the corresponding admin_profiles record with placeholder name so first-login setup runs.
  const profileUrl = new URL("/rest/v1/admin_profiles", supabaseOrigin);
  profileUrl.searchParams.set("on_conflict", "id");
  const profileRes = await fetch(profileUrl, {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify({
      id: invitedUserId,
      display_name: "New Admin",
      role: input.role,
      is_active: true,
    }),
  });

  if (!profileRes.ok) {
    return { ok: false, code: "unavailable", message: "Invitation sent, but administrator role could not be provisioned." };
  }

  return { ok: true };
}

export async function inviteAdministrator(
  request: Request,
  {
    origin,
    auth,
    provisioner = defaultSupabaseInviter,
  }: {
    origin: string | null;
    auth: AuthProvider | null;
    provisioner?: InviteProvisioner;
  },
) {
  if (!origin || !auth) return privateJson({ code: "unavailable" }, 503);
  if (!sameOrigin(request, origin)) return privateJson({ code: "forbidden" }, 403);

  const access = await checkCmsAccess(auth, "administrators:manage");
  if (access.status === 401) return privateJson({ code: "unauthenticated" }, 401);
  if (access.status === 403) return privateJson({ code: "forbidden" }, 403);
  if (access.status !== 200) return privateJson({ code: "unavailable" }, 503);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return privateJson({ code: "invalid", message: "Invalid invitation request." }, 400);
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return privateJson({ code: "invalid", message: "Invalid invitation request." }, 400);
  }

  const record = body as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.some((k) => k !== "email" && k !== "role")) {
    return privateJson({ code: "invalid", message: "Unsupported invitation field." }, 400);
  }

  const email = typeof record.email === "string" ? record.email.trim().toLowerCase() : "";
  const role = typeof record.role === "string" ? record.role.trim() : "";

  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return privateJson({ code: "invalid", message: "Enter a valid email address." }, 400);
  }

  if (!INVITABLE_ROLES.has(role as InvitableRole)) {
    return privateJson(
      { code: "invalid", message: "Choose either Editor or Viewer. Additional Super Admin accounts cannot be invited here." },
      400,
    );
  }

  const outcome = await provisioner({
    email,
    role: role as InvitableRole,
    redirectTo: `${origin}/admin/recovery/callback`,
  });

  if (!outcome.ok) {
    return privateJson(
      { code: outcome.code, message: outcome.message ?? "Could not invite administrator." },
      outcome.code === "conflict" ? 409 : 503,
    );
  }

  void recordStructuredSecurityAudit({
    eventType: "admin_invited",
    actorId: access.admin.id,
    targetResource: "admin_profiles",
    outcome: "success",
    sourceContext: "admin_invite",
  });

  return privateJson({ ok: true, email, role, status: "invited" }, 201);
}
