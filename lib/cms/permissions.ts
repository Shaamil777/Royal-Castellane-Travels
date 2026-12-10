import "server-only";

export const roles = ["super_admin", "editor", "viewer"] as const;
export type CmsRole = (typeof roles)[number];

const editorPermissions = ["cms:read", "content:write", "enquiries:read", "enquiries:write"] as const;
export const permissions = {
  viewer: ["cms:read"],
  editor: editorPermissions,
  super_admin: [...editorPermissions, "administrators:manage", "content:delete"],
} as const;

export type Permission = (typeof permissions)[CmsRole][number];

export function isCmsRole(value: unknown): value is CmsRole {
  return roles.some((role) => role === value);
}
