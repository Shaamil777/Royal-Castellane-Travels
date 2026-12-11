import { mediaServer } from "@/lib/cms/media-server";
import { cloudinaryStorage } from "@/lib/cms/media-storage";
import { requireAdminPage } from "@/lib/cms/server";
import workspace from "../workspace.module.css";
import { ProfileEditor } from "./ProfileEditor";
import styles from "./profile.module.css";

const roleLabels = {
  super_admin: "Super Admin",
  editor: "Editor",
  viewer: "Viewer",
} as const;

export default async function ProfilePage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { admin } = await requireAdminPage("cms:read", "/admin/profile");
  const search = searchParams ? await searchParams : {};
  const isFirstLoginSetup = admin.needsProfileSetup || search.setup === "1";
  const canUploadMedia =
    admin.permissions.includes("content:write") && !!cloudinaryStorage() && !!mediaServer();

  return (
    <main className={`${workspace.overview} ${workspace.pageStack}`}>
      <header className={workspace.pageHeader}>
        <div>
          <h1 id="profile-title">{isFirstLoginSetup ? "Welcome to Royal Castellane" : "My Profile"}</h1>
          <p>
            {isFirstLoginSetup
              ? "Let's set up your administrator profile before you get started."
              : "Manage your display name and optional profile picture for the Royal Castellane workspace."}
          </p>
        </div>
      </header>

      {isFirstLoginSetup && (
        <p className={workspace.alertBanner} role="status">
          Enter your display name below (and optionally upload a profile picture) to complete your administrator profile and continue to the Dashboard.
        </p>
      )}

      <div className={styles.profileGrid}>
        <section className={workspace.panel} aria-labelledby="profile-details-heading">
          <div className={workspace.panelHeader}>
            <h2 id="profile-details-heading">Personal details</h2>
          </div>
          <div style={{ marginTop: "1rem" }}>
            <ProfileEditor
              initialDisplayName={admin.needsProfileSetup ? "" : admin.displayName}
              initialAvatarUrl={admin.avatarUrl}
              initialAvatarMediaId={admin.avatarMediaId}
              canUploadMedia={canUploadMedia}
              redirectAfterSave={admin.needsProfileSetup ? "/admin" : undefined}
            />
          </div>
        </section>

        <section className={workspace.panel} aria-labelledby="account-info-heading">
          <div className={workspace.panelHeader}>
            <h2 id="account-info-heading">Account information</h2>
          </div>
          <dl className={workspace.dlGrid} style={{ marginTop: "1rem", gridTemplateColumns: "1fr" }}>
            <div>
              <dt>Email address</dt>
              <dd>{admin.email ?? "Managed by authentication provider"}</dd>
            </div>
            <div>
              <dt>Administrator role</dt>
              <dd>{roleLabels[admin.role]}</dd>
            </div>
            <div>
              <dt>Access scope</dt>
              <dd>
                {admin.role === "super_admin"
                  ? "Full administrative, content, enquiry, and publishing access."
                  : admin.role === "editor"
                    ? "Content editing, media uploads, enquiry handling, and publishing."
                    : "Read-only access to published CMS records and summaries."}
              </dd>
            </div>
          </dl>
          <p className={workspace.message} style={{ paddingBottom: 0 }}>
            Administrator roles and account permissions are managed separately and cannot be changed from this page.
          </p>
        </section>
      </div>
    </main>
  );
}
