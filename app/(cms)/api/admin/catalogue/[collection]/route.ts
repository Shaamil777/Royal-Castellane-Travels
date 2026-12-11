import { writeCatalogueDraft } from "@/lib/cms/catalogue-editor-http";
import { cmsRouteDependencies } from "@/lib/cms/server";

export async function POST(request: Request, { params }: { params: Promise<{ collection: string }> }) {
  const { collection } = await params;
  return writeCatalogueDraft(request, collection, await cmsRouteDependencies());
}
