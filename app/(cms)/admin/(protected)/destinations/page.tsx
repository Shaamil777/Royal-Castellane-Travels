import { CatalogueEditor } from "../CatalogueEditor";

export default function DestinationsEditor({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <CatalogueEditor catalogue="destinations" searchParams={searchParams} />;
}
