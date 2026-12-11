import { login } from "@/lib/cms/http";
import { cmsRouteDependencies } from "@/lib/cms/server";

export async function POST(request: Request) {
  return login(request, await cmsRouteDependencies());
}
