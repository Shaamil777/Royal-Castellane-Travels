import { deleteEnquiryHttp, manageEnquiry } from "@/lib/cms/enquiry-admin-http";
import { cmsRouteDependencies } from "@/lib/cms/server";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const { origin, auth } = await cmsRouteDependencies();
  return manageEnquiry(request, id, { origin, enquiries: auth?.enquiries });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const { origin, auth } = await cmsRouteDependencies();
  return deleteEnquiryHttp(request, id, { origin, auth, enquiries: auth?.enquiries });
}
