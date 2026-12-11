import "server-only";
import type { AuthProvider } from "./auth/provider";
import { isCmsRole, permissions, type CmsRole, type Permission } from "./permissions";
import { resolveAdminProfile } from "./profile";

export type CmsAdmin = {
  id: string;
  displayName: string;
  role: CmsRole;
  permissions: readonly Permission[];
  email: string | null;
  avatarUrl: string | null;
  avatarMediaId: string | null;
  needsProfileSetup: boolean;
  profileCompletedAt: string | null;
};

export type CmsAccess =
  | { status: 200; admin: CmsAdmin }
  | { status: 401 | 503 }
  | {
      status: 403;
      reason:
        | "profile_missing"
        | "profile_uuid_mismatch"
        | "profile_inactive"
        | "profile_role_invalid"
        | "profile_permission_denied";
      role?: CmsRole;
    };

export async function checkCmsAccess(
  auth: Pick<AuthProvider, "identify" | "findProfile"> | null,
  permission: Permission = "cms:read",
): Promise<CmsAccess> {
  if (!auth) return { status: 503 };
  try {
    const identity = await auth.identify();
    if (!identity) return { status: 401 };
    const profile = await auth.findProfile(identity.id);
    if (!profile) return { status: 403, reason: "profile_missing" };
    if (profile.id !== identity.id) return { status: 403, reason: "profile_uuid_mismatch" };
    if (profile.is_active !== true) return { status: 403, reason: "profile_inactive" };
    if (!isCmsRole(profile.role)) return { status: 403, reason: "profile_role_invalid" };
    const granted: readonly Permission[] = permissions[profile.role];
    if (!granted.includes(permission)) return { status: 403, reason: "profile_permission_denied" };
    const resolved = resolveAdminProfile(profile.display_name, identity);
    return {
      status: 200,
      admin: {
        id: identity.id,
        displayName: resolved.displayName,
        role: profile.role,
        permissions: granted,
        email: resolved.email,
        avatarUrl: resolved.avatarUrl,
        avatarMediaId: resolved.avatarMediaId,
        needsProfileSetup: resolved.needsProfileSetup,
        profileCompletedAt: resolved.profileCompletedAt,
      },
    };
  } catch {
    return { status: 503 };
  }
}
