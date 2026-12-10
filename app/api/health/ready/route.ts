import { handleReadiness } from "@/lib/cms/health";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleReadiness({ signal: request.signal });
}
