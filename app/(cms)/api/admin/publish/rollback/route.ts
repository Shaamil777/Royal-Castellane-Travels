import { rollbackContent } from "@/lib/cms/publish-http";
import { publishRouteDependencies } from "@/lib/cms/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return rollbackContent(request, await publishRouteDependencies());
}
