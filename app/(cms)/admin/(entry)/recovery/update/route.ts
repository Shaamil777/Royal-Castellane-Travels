import type { NextRequest } from "next/server";
import { createCmsRecoveryAuth } from "@/lib/cms/auth/recovery";
import { cmsOrigin } from "@/lib/cms/auth/supabase";
import { cmsRecovery } from "@/lib/cms/recovery";

export function POST(request: NextRequest) {
  return cmsRecovery.updatePassword(request, cmsOrigin(), request.cookies, createCmsRecoveryAuth());
}
