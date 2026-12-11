import { CatalogueEditor } from "../CatalogueEditor";

export default function LeadershipEditor({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <CatalogueEditor catalogue="leadership" searchParams={searchParams} />;
}
