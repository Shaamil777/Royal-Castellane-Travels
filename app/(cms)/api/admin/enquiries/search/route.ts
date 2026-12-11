import { searchEnquiries } from "@/lib/cms/enquiry-admin-http";
import { cmsRouteDependencies } from "@/lib/cms/server";

export async function POST(request: Request) {
  const { origin, auth } = await cmsRouteDependencies();
  return searchEnquiries(request, { origin, enquiries: auth?.enquiries });
}
