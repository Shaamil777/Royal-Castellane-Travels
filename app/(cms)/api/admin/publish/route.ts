import { publishContent, readPublishState } from "@/lib/cms/publish-http";
import { publishRouteDependencies } from "@/lib/cms/server";

export const runtime = "nodejs";

export async function GET() {
  return readPublishState(await publishRouteDependencies());
}

export async function POST(request: Request) {
  return publishContent(request, await publishRouteDependencies());
}
