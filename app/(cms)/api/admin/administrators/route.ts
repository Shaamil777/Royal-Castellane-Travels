import { changeAdministrator } from "@/lib/cms/http";
import { cmsRouteDependencies } from "@/lib/cms/server";

export async function POST(request: Request) {
  return changeAdministrator(request, await cmsRouteDependencies());
}
