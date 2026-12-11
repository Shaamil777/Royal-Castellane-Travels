import { redirect } from "next/navigation";
import type { DirectoryProfile } from "@/lib/cms/auth/provider";
import { roles } from "@/lib/cms/permissions";
import { requireAdminPage } from "@/lib/cms/server";
import { InviteAdministratorCard } from "./InviteAdministratorCard";
import styles from "../workspace.module.css";

const labels = { super_admin: "Super admin", editor: "Editor", viewer: "Viewer" } as const;

export default async function AdministratorsPage({ searchParams }: {
  searchParams: Promise<{ error?: string; status?: string }>;
}) {
  const { directory } = await requireAdminPage("administrators:manage", "/admin/administrators");
  let profiles: DirectoryProfile[];
  try {
    profiles = await directory.listProfiles();
  } catch {
    redirect("/admin/access-denied?reason=unavailable");
  }
  const { error, status } = await searchParams;
  return (
    <main className={`${styles.overview} ${styles.pageStack}`}>
      <header className={styles.pageHeader}>
        <div>
          <h1>Administrators</h1>
          <p>Manage CMS roles, active access, and automatic session revocation for administrator accounts.</p>
        </div>
      </header>
      {error === "conflict" && (
        <p className={styles.alertBanner} data-tone="error" role="alert">
          The change would remove the last active super administrator, or the profile changed. Review the current settings and try again.
        </p>
      )}
      {status === "revocation-pending" && (
        <p className={styles.alertBanner} data-tone="info" role="status">
          Profile updated, but global session revocation could not be confirmed.
        </p>
      )}
      <InviteAdministratorCard />
      <div className={styles.adminGrid}>
        {profiles.map((profile) => (
          <form key={profile.id + ":" + profile.revision} className={styles.adminCard} action="/api/admin/administrators" method="post">
            <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 600, fontFamily: "var(--rc-font-sans, sans-serif)" }}>{profile.display_name}</h2>
            <input type="hidden" name="id" value={profile.id} />
            <input type="hidden" name="revision" value={profile.revision} />
            <label className={styles.filterField}>
              Role
              <select name="role" defaultValue={profile.role}>
                {roles.map((role) => <option key={role} value={role}>{labels[role]}</option>)}
              </select>
            </label>
            <label className={styles.filterField}>
              Status
              <select name="active" defaultValue={String(profile.is_active)}>
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </label>
            <button type="submit" className={styles.primaryBtn}>Save permissions</button>
          </form>
        ))}
      </div>
    </main>
  );
}
