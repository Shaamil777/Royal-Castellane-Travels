import { handleLiveness } from "@/lib/cms/health";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return handleLiveness();
}
