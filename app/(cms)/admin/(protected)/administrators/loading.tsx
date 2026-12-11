import { CollectionSkeleton } from "../Skeletons";

export default function AdministratorsLoading() {
  return <CollectionSkeleton label="Loading administrators…" rows={4} showFilters={false} />;
}
