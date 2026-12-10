import { readSelfProfile, writeSelfProfile } from "@/lib/cms/profile-http";
import { cmsRouteDependencies } from "@/lib/cms/server";

export async function GET() {
  return readSelfProfile(await cmsRouteDependencies());
}

export async function POST(request: Request) {
  return writeSelfProfile(request, await cmsRouteDependencies());
}
