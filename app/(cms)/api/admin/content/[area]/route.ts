import { cmsRouteDependencies } from "@/lib/cms/server";
import { writeWebsiteDraft } from "@/lib/cms/website-editor-http";

export async function POST(request: Request, { params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  return writeWebsiteDraft(request, area, await cmsRouteDependencies());
}
