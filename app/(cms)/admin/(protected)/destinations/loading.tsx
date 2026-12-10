import { CataloguePageSkeleton } from "../Skeletons";

export default function DestinationsLoading() {
  return <CataloguePageSkeleton label="Loading destinations…" previewCount={5} rowCount={5} />;
}
