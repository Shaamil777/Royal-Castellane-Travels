import type { NextRequest } from "next/server";
import { cmsOrigin } from "@/lib/cms/auth/supabase";
import { cmsRecovery } from "@/lib/cms/recovery";

export function POST(request: NextRequest) {
  return cmsRecovery.cancel(request, cmsOrigin(), request.cookies);
}
