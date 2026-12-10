import { CollectionSkeleton } from "../Skeletons";

export default function NotificationsLoading() {
  return <CollectionSkeleton label="Loading notifications…" rows={6} showFilters={false} />;
}
