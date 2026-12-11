import { writeMedia } from "@/lib/cms/media-http";
import { mediaServer } from "@/lib/cms/media-server";
import { cloudinaryStorage } from "@/lib/cms/media-storage";
import { cmsRouteDependencies } from "@/lib/cms/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return writeMedia(request, { ...await cmsRouteDependencies(), storage: cloudinaryStorage(), server: mediaServer() });
}
