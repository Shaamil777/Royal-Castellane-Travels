const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuid = (value: unknown): value is string => typeof value === "string" && UUID_RE.test(value);

const PLACEHOLDER_NAMES = new Set([
  "admin",
  "administrator",
  "super admin",
  "super_admin",
  "editor",
  "viewer",
  "user",
  "new admin",
  "new user",
  "staff",
  "cms admin",
  "unnamed",
]);

export function safeAvatarUrl(url: unknown): string | null {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 2048 || /[\s\\<>]/.test(trimmed)) return null;
  if (/^\/assets\/[a-zA-Z0-9._/@%+-]+$/.test(trimmed) && !/(^|\/)\.\.(\/|$)/.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" && !parsed.username && !parsed.password) {
      return trimmed;
    }
  } catch {
    return null;
  }
  return null;
}

export function sanitizeDisplayName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().replace(/\s+/g, " ");
  if (trimmed.length < 1 || trimmed.length > 120) return null;
  if (/[\u0000-\u001f\u007f<>]/.test(trimmed)) return null;
  return trimmed;
}

export function isPlaceholderDisplayName(name: string | null | undefined, email?: string): boolean {
  const normalized = (name ?? "").trim().toLowerCase();
  if (!normalized) return true;
  if (PLACEHOLDER_NAMES.has(normalized)) return true;
  if (email && normalized === email.trim().toLowerCase()) return true;
  return false;
}

export function fallbackNameFromEmail(email?: string): string {
  if (!email) return "Administrator";
  const local = email.split("@")[0]?.replace(/[._-]+/g, " ").trim() ?? "";
  if (!local) return "Administrator";
  return local
    .split(/\s+/)
    .slice(0, 3)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function deriveFirstName(displayName: string): string {
  const trimmed = displayName.trim();
  if (!trimmed || PLACEHOLDER_NAMES.has(trimmed.toLowerCase())) return "";
  return trimmed.split(/\s+/)[0] ?? "";
}

export function deriveInitials(displayName: string): string {
  const words = displayName.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "AD";
  if (words.length === 1) return Array.from(words[0]).slice(0, 2).join("").toUpperCase();
  return words.slice(0, 2).map((word) => Array.from(word)[0]).join("").toUpperCase();
}

export type ResolvedAdminProfile = {
  displayName: string;
  email: string | null;
  avatarUrl: string | null;
  avatarMediaId: string | null;
  needsProfileSetup: boolean;
  profileCompletedAt: string | null;
};

export function resolveAdminProfile(
  profileDisplayName: string,
  identity: { email?: string; userMetadata?: Record<string, unknown> },
): ResolvedAdminProfile {
  const meta = identity.userMetadata ?? {};
  const savedName = sanitizeDisplayName(meta.cms_display_name);
  const avatarUrl = safeAvatarUrl(meta.cms_avatar_url);
  const avatarMediaId = typeof meta.cms_avatar_media_id === "string" && uuid(meta.cms_avatar_media_id)
    ? meta.cms_avatar_media_id
    : null;
  const profileCompletedAt =
    typeof meta.cms_profile_completed_at === "string" && Number.isFinite(Date.parse(meta.cms_profile_completed_at))
      ? meta.cms_profile_completed_at
      : null;

  const profileNameClean = sanitizeDisplayName(profileDisplayName);
  const displayName =
    savedName ??
    (profileNameClean && !isPlaceholderDisplayName(profileNameClean, identity.email)
      ? profileNameClean
      : profileNameClean ?? fallbackNameFromEmail(identity.email));

  const needsProfileSetup =
    !profileCompletedAt &&
    !savedName &&
    isPlaceholderDisplayName(profileNameClean, identity.email);

  return {
    displayName,
    email: typeof identity.email === "string" && identity.email.trim() ? identity.email.trim() : null,
    avatarUrl,
    avatarMediaId,
    needsProfileSetup,
    profileCompletedAt,
  };
}

const ALLOWED_PROFILE_KEYS = new Set(["displayName", "avatarUrl", "avatarMediaId"]);

export type ValidatedProfileUpdate = {
  displayName: string;
  avatarUrl: string | null;
  avatarMediaId: string | null;
};

export function validateProfileUpdate(raw: unknown): { ok: true; value: ValidatedProfileUpdate } | { ok: false; message: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, message: "Invalid profile payload." };
  }
  const data = raw as Record<string, unknown>;
  for (const key of Object.keys(data)) {
    if (!ALLOWED_PROFILE_KEYS.has(key)) {
      return { ok: false, message: "Unsupported profile field." };
    }
  }

  const displayName = sanitizeDisplayName(data.displayName);
  if (!displayName) {
    return { ok: false, message: "Enter a valid display name (1 to 120 characters, without angle brackets)." };
  }

  let avatarUrl: string | null = null;
  if (data.avatarUrl !== undefined && data.avatarUrl !== null && data.avatarUrl !== "") {
    const valid = safeAvatarUrl(data.avatarUrl);
    if (!valid) {
      return { ok: false, message: "Profile picture must use a valid HTTPS or local asset URL." };
    }
    avatarUrl = valid;
  }

  let avatarMediaId: string | null = null;
  if (data.avatarMediaId !== undefined && data.avatarMediaId !== null && data.avatarMediaId !== "") {
    if (typeof data.avatarMediaId !== "string" || !uuid(data.avatarMediaId)) {
      return { ok: false, message: "Invalid media reference for profile picture." };
    }
    avatarMediaId = data.avatarMediaId;
  }

  return { ok: true, value: { displayName, avatarUrl, avatarMediaId } };
}
