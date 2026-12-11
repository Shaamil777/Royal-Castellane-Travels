import { writeBlogDraft } from "@/lib/cms/blog-editor-http";
import { cmsRouteDependencies } from "@/lib/cms/server";

export async function POST(request: Request, { params }: { params: Promise<{ resource: string }> }) {
  const { resource } = await params;
  return writeBlogDraft(request, resource, await cmsRouteDependencies());
}
