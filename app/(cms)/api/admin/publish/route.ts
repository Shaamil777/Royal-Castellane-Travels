import { publishContent, readPublishState } from "@/lib/cms/publish-http";
import { publishRouteDependencies } from "@/lib/cms/server";

export const runtime = "nodejs";

export async function GET(request?: Request) {
  const scope =
    request?.url && new URL(request.url).searchParams.get("scope") === "drafts" ? "drafts" : "full";
  return readPublishState(await publishRouteDependencies(), { scope });
}

export async function POST(request: Request) {
  return publishContent(request, await publishRouteDependencies());
}
