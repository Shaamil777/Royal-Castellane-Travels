import "server-only";
import type { CmsRole } from "../permissions";

export type AdminProfile = {
  id: string;
  display_name: string;
  role: string;
  is_active: boolean;
};

export type ProfileChange = {
  id: string;
  role: CmsRole;
  active: boolean;
  revision: number;
};

export type DirectoryProfile = AdminProfile & { revision: number };

export type AuthIdentity = {
  id: string;
  email?: string;
  userMetadata?: Record<string, unknown>;
};

export type SelfProfileUpdate = {
  displayName: string;
  avatarUrl: string | null;
  avatarMediaId: string | null;
  completedAt: string;
};

export interface AuthProvider {
  identify(): Promise<AuthIdentity | null>;
  findProfile(id: string): Promise<AdminProfile | null>;
  signIn(email: string, password: string): Promise<boolean>;
  signOut(scope?: "local" | "global"): Promise<void>;
  updateSelfProfile?(input: SelfProfileUpdate): Promise<boolean>;
  /** Clears any request-scoped identity/profile memoization so the next check hits live upstream state. */
  clearAuthCache?(): void;
}

export interface AdminDirectory {
  listProfiles(): Promise<DirectoryProfile[]>;
  changeProfile(change: ProfileChange): Promise<"changed" | "forbidden" | "missing" | "conflict">;
}
