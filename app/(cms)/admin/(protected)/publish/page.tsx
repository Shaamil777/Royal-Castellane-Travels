import {
  createPublishServer,
  getActiveSnapshotStatus,
  listPublishableDrafts,
  listSnapshotHistory,
  PublishError,
  type DraftSummaryItem,
  type PublicSnapshotSummary,
} from "@/lib/cms/publish";
import { requireAdminPage } from "@/lib/cms/server";
import { PublishWorkspace } from "./PublishWorkspace";

export default async function PublishPage() {
  const { admin, directory } = await requireAdminPage("cms:read", "/admin/publish");
  const canPublish = admin.permissions.includes("content:write");
  const server = createPublishServer();

  let initialActive: PublicSnapshotSummary | null = null;
  let initialHistory: PublicSnapshotSummary[] = [];
  let initialDrafts: DraftSummaryItem[] = [];
  let initialError: string | null = null;

  try {
    initialActive = await getActiveSnapshotStatus(directory, server);
    if (canPublish) {
      const [history, draftSummary] = await Promise.all([
        listSnapshotHistory(directory, server),
        listPublishableDrafts(directory.content),
      ]);
      initialHistory = history;
      initialDrafts = draftSummary.drafts;
    }
  } catch (error) {
    if (error instanceof PublishError && error.code === "unavailable") {
      initialError = error.detail ?? "The publishing service is temporarily unavailable.";
    } else {
      initialError = "Could not load snapshot status. Try refreshing in a moment.";
    }
  }

  return (
    <PublishWorkspace
      initialActive={initialActive}
      initialHistory={initialHistory}
      initialDrafts={initialDrafts}
      initialError={initialError}
      canPublish={canPublish}
    />
  );
}
