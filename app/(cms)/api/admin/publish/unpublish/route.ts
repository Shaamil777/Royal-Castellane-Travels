import { unpublishContent } from "@/lib/cms/publish-http";
import { publishRouteDependencies } from "@/lib/cms/server";

export async function POST(request: Request) {
  return unpublishContent(request, await publishRouteDependencies());
}
