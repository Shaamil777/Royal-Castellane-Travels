import { session } from "@/lib/cms/http";
import { cmsRouteDependencies } from "@/lib/cms/server";

export async function GET() {
  const { auth } = await cmsRouteDependencies();
  return session(auth);
}
