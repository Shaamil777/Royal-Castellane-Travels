import { draftMode } from "next/headers";
import { handlePreviewRequest } from "@/lib/cms/preview-http";
import { publishRouteDependencies } from "@/lib/cms/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const [draft, deps] = await Promise.all([draftMode(), publishRouteDependencies()]);
  return handlePreviewRequest(request, {
    origin: deps.origin,
    auth: deps.auth,
    enableDraftMode: () => {
      draft.enable();
    },
    disableDraftMode: () => {
      draft.disable();
    },
  });
}
