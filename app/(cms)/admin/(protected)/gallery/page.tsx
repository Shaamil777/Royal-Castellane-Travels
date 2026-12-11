import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ContentError } from "@/lib/cms/content";
import { readGalleryWorkspace } from "@/lib/cms/gallery-editor";
import { requireAdminPage } from "@/lib/cms/server";
import { GalleryWorkspace } from "./GalleryWorkspace";

export const metadata: Metadata = {
  title: "Travel Gallery | Royal Castellane CMS",
};

export default async function TravelGalleryAdminPage() {
  const path = "/admin/gallery";
  const { directory } = await requireAdminPage("content:write", path);

  let initialData = null;
  let initialError: string | null = null;
  try {
    initialData = await readGalleryWorkspace(directory.content);
  } catch (error) {
    if (error instanceof ContentError && error.code === "unauthenticated") {
      redirect("/admin/login?next=" + encodeURIComponent(path));
    }
    if (error instanceof ContentError && error.code === "forbidden") {
      redirect("/admin/access-denied");
    }
    initialError = "Could not load the Travel Gallery right now. Click Refresh gallery to try again.";
  }

  return (
    <GalleryWorkspace
      initialItems={initialData?.items ?? []}
      initialMediaOptions={initialData?.mediaOptions ?? []}
      initialCounts={initialData?.counts ?? { published: 0, draftNew: 0, draftModified: 0, draftRemoved: 0 }}
      initialError={initialError}
    />
  );
}
