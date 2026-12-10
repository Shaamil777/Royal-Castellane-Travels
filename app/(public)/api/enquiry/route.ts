import { receiveEnquiry } from "@/lib/cms/enquiry-intake";
import { publicEnquiryOrigin, submitEnquiryToDatabase } from "@/lib/cms/enquiry-submit";

export async function POST(request: Request) {
  return receiveEnquiry(request, {
    origin: publicEnquiryOrigin(),
    submit: submitEnquiryToDatabase,
    trustVercel: process.env.VERCEL === "1",
  });
}
