import Link from "next/link";
import { requireAdminPage } from "@/lib/cms/server";
import { enquirySourceLabels, enquiryStatusLabels } from "@/lib/enquiry";
import styles from "../workspace.module.css";

const clock = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { directory } = await requireAdminPage("enquiries:read", "/admin/notifications");
  const params = await searchParams;
  const saved = typeof params.saved === "string" ? params.saved : "";
  const error = typeof params.error === "string" ? params.error : "";

  const [notifications, unread] = await Promise.all([
    directory.enquiries.listNotifications?.({ limit: 50, offset: 0 }).catch(() => []) ?? [],
    directory.enquiries.unreadCount?.().catch(() => ({ unreadEnquiries: 0, unreadNotifications: 0 })) ?? {
      unreadEnquiries: 0,
      unreadNotifications: 0,
    },
  ]);

  return (
    <main className={`${styles.overview} ${styles.pageStack}`}>
      <header className={styles.pageHeader}>
        <div>
          <h1 id="notifications-title">Notifications</h1>
          <p>
            In-app enquiry alerts ({unread.unreadNotifications} unread). Customer contact details remain encrypted inside each enquiry record.
          </p>
        </div>
        {notifications.length > 0 && unread.unreadNotifications > 0 && (
          <form action="/api/admin/notifications" method="post">
            <input type="hidden" name="action" value="mark_all_read" />
            <button type="submit" className={styles.secondaryBtn}>
              Mark all read
            </button>
          </form>
        )}
      </header>

      <section className={styles.panel} aria-labelledby="notifications-title">

        {error && (
          <p className={styles.alertBanner} data-tone="error" role="alert">
            Unable to update notification status. Please try again.
          </p>
        )}
        {saved === "all_read" && (
          <p className={styles.notice} role="status">
            All notifications marked as read.
          </p>
        )}
        {saved === "read" && (
          <p className={styles.notice} role="status">
            Notification status updated.
          </p>
        )}

        {notifications.length === 0 ? (
          <p className={styles.message}>No enquiry notifications yet.</p>
        ) : (
          <ul className={styles.activity}>
            {notifications.map((n) => (
              <li key={n.id} className={styles.notificationRow} data-unread={n.is_read ? undefined : "true"}>
                <Link href={`/admin/enquiries/${n.enquiry_id}`} prefetch={false} className={styles.entry} style={{ flex: "1 1 20rem" }}>
                  <span className={styles.entryName}>
                    {n.reference_code}
                    {!n.is_read && <span className={styles.unreadPill}>Unread</span>}
                    <span className={styles.entryDestination}>{enquirySourceLabels[n.source]}</span>
                  </span>
                  <span className={styles.status} data-status={n.enquiry_status}>
                    {enquiryStatusLabels[n.enquiry_status]}
                  </span>
                  <time dateTime={n.created_at}>{clock.format(new Date(n.created_at))} IST</time>
                </Link>
                <form action="/api/admin/notifications" method="post">
                  <input type="hidden" name="action" value={n.is_read ? "mark_unread" : "mark_read"} />
                  <input type="hidden" name="notificationId" value={n.id} />
                  <button type="submit" className={styles.secondaryBtn}>
                    {n.is_read ? "Mark unread" : "Mark read"}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
