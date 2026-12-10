import { handleNotificationsAction, handleNotificationsUnreadCount } from "@/lib/cms/notifications-http";
import { cmsRouteDependencies } from "@/lib/cms/server";

export const runtime = "nodejs";

export async function GET() {
  const deps = await cmsRouteDependencies();
  return handleNotificationsUnreadCount({
    auth: deps.auth,
    enquiries: deps.auth?.enquiries ?? null,
  });
}

export async function POST(request: Request) {
  const deps = await cmsRouteDependencies();
  return handleNotificationsAction(request, {
    origin: deps.origin,
    auth: deps.auth,
    enquiries: deps.auth?.enquiries ?? null,
  });
}
