import { CollectionSkeleton } from "../Skeletons";

export default function BlogLoading() {
  return <CollectionSkeleton label="Loading blog…" rows={5} />;
}
