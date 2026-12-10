import { cmsRouteDependencies } from "@/lib/cms/server";
import { getGalleryHttp, postGalleryHttp } from "@/lib/cms/gallery-editor-http";

export async function GET() {
  return getGalleryHttp(await cmsRouteDependencies());
}

export async function POST(request: Request) {
  return postGalleryHttp(request, await cmsRouteDependencies());
}
