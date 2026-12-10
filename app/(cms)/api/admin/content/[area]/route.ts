import { cmsRouteDependencies } from "@/lib/cms/server";
import { readWebsiteDraftStatus, writeWebsiteDraft } from "@/lib/cms/website-editor-http";

export async function GET(_request: Request, { params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  return readWebsiteDraftStatus(area, await cmsRouteDependencies());
}

export async function POST(request: Request, { params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  return writeWebsiteDraft(request, area, await cmsRouteDependencies());
}
