import { createCmsRecoveryAuth } from "@/lib/cms/auth/recovery";
import { cmsRecovery } from "@/lib/cms/recovery";

export function POST(request: Request) {
  return cmsRecovery.requestLink(request, createCmsRecoveryAuth());
}
