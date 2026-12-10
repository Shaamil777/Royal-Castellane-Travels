import type { ReactNode } from "react";
import { mediaServer } from "@/lib/cms/media-server";
import { cloudinaryStorage } from "@/lib/cms/media-storage";
import { listPublishableDrafts } from "@/lib/cms/publish";
import { computePendingSummary } from "@/lib/cms/publish-awareness";
import { requireAdminPage } from "@/lib/cms/server";
import { WorkspaceShell } from "./WorkspaceShell";

export default async function ProtectedLayout({ children }: { children: ReactNode }) {
  const { admin, directory } = await requireAdminPage();
  const canReadEnquiries = admin.permissions.includes("enquiries:read");
  const canWriteContent = admin.permissions.includes("content:write");
  const canUploadMedia = canWriteContent && !!cloudinaryStorage() && !!mediaServer();
  const [counts, draftSummary] = await Promise.all([
    canReadEnquiries
      ? directory.enquiries.unreadCount?.().catch(() => ({ unreadEnquiries: 0, unreadNotifications: 0 }))
      : Promise.resolve(undefined),
    canWriteContent
      ? listPublishableDrafts(directory.content).catch(() => null)
      : Promise.resolve(null),
  ]);
  const pendingSummary = draftSummary ? computePendingSummary(draftSummary.drafts) : undefined;

  return (
    <WorkspaceShell
      userId={admin.id}
      displayName={admin.displayName}
      avatarUrl={admin.avatarUrl}
      needsProfileSetup={admin.needsProfileSetup}
      canUploadMedia={canUploadMedia}
      role={admin.role}
      canWriteContent={canWriteContent}
      canReadEnquiries={canReadEnquiries}
      canManageAdministrators={admin.permissions.includes("administrators:manage")}
      unreadEnquiries={counts?.unreadEnquiries ?? 0}
      unreadNotifications={counts?.unreadNotifications ?? 0}
      pendingPublishSummary={pendingSummary}
    >
      {children}
    </WorkspaceShell>
  );
}
