import { inviteAdministrator } from "@/lib/cms/admin-invite-http";
import { cmsRouteDependencies } from "@/lib/cms/server";

export async function POST(request: Request) {
  return inviteAdministrator(request, await cmsRouteDependencies());
}
