import { EnquiryError, type EnquiryPage } from "@/lib/cms/enquiries";
import { requireAdminPage } from "@/lib/cms/server";
import { redirect } from "next/navigation";
import styles from "../workspace.module.css";
import EnquiryInbox from "./EnquiryInbox";

export default async function EnquiriesPage() {
  const { directory } = await requireAdminPage("enquiries:read", "/admin/enquiries");
  let initial: EnquiryPage | null = null;
  try {
    initial = await directory.enquiries.list({ status: null, search: null, from: null, to: null, page: 1 });
  } catch (error) {
    if (error instanceof EnquiryError && error.code === "forbidden") redirect("/admin/access-denied");
    if (error instanceof EnquiryError && error.code === "unauthenticated") redirect("/admin/login?next=%2Fadmin%2Fenquiries");
  }

  return (
    <main className={`${styles.overview} ${styles.pageStack}`}>
      <header className={styles.pageHeader}>
        <div>
          <h1>Enquiries</h1>
          <p>Search encrypted customer submissions, update status, and coordinate via WhatsApp or email.</p>
        </div>
      </header>
      <EnquiryInbox initial={initial} />
    </main>
  );
}
