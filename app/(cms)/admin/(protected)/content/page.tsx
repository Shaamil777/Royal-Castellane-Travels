import { redirect } from "next/navigation";
import { requireAdminPage } from "@/lib/cms/server";

export default async function WebsiteContentIndex() {
  await requireAdminPage("content:write", "/admin/content");
  redirect("/admin/content/home");
}
