import "server-only";

import { checkCmsAccess } from "./access";
import type { AuthProvider } from "./auth/provider";
import type { ContentRepository } from "./content";
import { mediaList } from "./media";
import { validateProfileUpdate } from "./profile";
import { privateJson, sameOrigin } from "./request-security";

type ProfileRouteDeps = {
  origin: string | null;
  auth: (AuthProvider & { content?: ContentRepository }) | null;
};

export async function readSelfProfile({ auth }: Pick<ProfileRouteDeps, "auth">) {
  const access = await checkCmsAccess(auth, "cms:read");
  if (access.status === 401) return privateJson({ code: "unauthenticated" }, 401);
  if (access.status === 403) return privateJson({ code: "forbidden" }, 403);
  if (access.status !== 200) return privateJson({ code: "unavailable" }, 503);

  return privateJson({
    displayName: access.admin.displayName,
    email: access.admin.email,
    role: access.admin.role,
    avatarUrl: access.admin.avatarUrl,
    avatarMediaId: access.admin.avatarMediaId,
    needsProfileSetup: access.admin.needsProfileSetup,
    profileCompletedAt: access.admin.profileCompletedAt,
  });
}

export async function writeSelfProfile(request: Request, { origin, auth }: ProfileRouteDeps) {
  if (!origin || !auth) return privateJson({ code: "unavailable" }, 503);
  if (!sameOrigin(request, origin)) return privateJson({ code: "forbidden" }, 403);

  const access = await checkCmsAccess(auth, "cms:read");
  if (access.status === 401) return privateJson({ code: "unauthenticated" }, 401);
  if (access.status === 403) return privateJson({ code: "forbidden" }, 403);
  if (access.status !== 200) return privateJson({ code: "unavailable" }, 503);

  if (typeof auth.updateSelfProfile !== "function") {
    return privateJson({ code: "unavailable", message: "Profile updates are not available." }, 503);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return privateJson({ code: "invalid", message: "Could not read profile request." }, 400);
  }

  const validated = validateProfileUpdate(body);
  if (!validated.ok) {
    return privateJson({ code: "invalid", message: validated.message }, 400);
  }

  let resolvedAvatarUrl = validated.value.avatarUrl;
  const resolvedMediaId = validated.value.avatarMediaId;

  // If a media ID was provided without an explicit URL, resolve it securely from the media library.
  if (resolvedMediaId && !resolvedAvatarUrl && auth.content) {
    try {
      const [item] = await mediaList(auth.content, {}, resolvedMediaId);
      if (!item || item.deleting) {
        return privateJson({ code: "invalid", message: "Selected profile image is unavailable." }, 400);
      }
      resolvedAvatarUrl = item.url;
    } catch {
      return privateJson({ code: "invalid", message: "Selected profile image is unavailable." }, 400);
    }
  }

  const completedAt = access.admin.profileCompletedAt ?? new Date().toISOString();
  try {
    const ok = await auth.updateSelfProfile({
      displayName: validated.value.displayName,
      avatarUrl: resolvedAvatarUrl,
      avatarMediaId: resolvedMediaId,
      completedAt,
    });
    if (!ok) return privateJson({ code: "unauthenticated" }, 401);
    return privateJson({
      displayName: validated.value.displayName,
      avatarUrl: resolvedAvatarUrl,
      avatarMediaId: resolvedMediaId,
      needsProfileSetup: false,
      profileCompletedAt: completedAt,
    });
  } catch {
    return privateJson({ code: "unavailable", message: "Profile could not be saved. Try again in a moment." }, 503);
  }
}
