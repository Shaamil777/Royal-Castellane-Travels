import Link from "next/link";
import { requireAdminPage } from "@/lib/cms/server";
import { enquirySourceLabels, enquiryStatusLabels, type EnquirySource } from "@/lib/enquiry";
import { NotificationActionButton } from "./NotificationActionButton";
import styles from "../workspace.module.css";

const clock = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

function formatNotificationPresentation(kind: string, source: EnquirySource): { title: string; description: string } {
  const sourceLabel = enquirySourceLabels[source] ?? "Website";
  if (kind === "enquiry_received") {
    if (source === "homepage-booking") {
      return {
        title: "New homepage booking enquiry received",
        description: "A visitor submitted a travel enquiry through the Homepage booking form.",
      };
    }
    return {
      title: "New website enquiry received",
      description: `A visitor submitted an enquiry through the ${sourceLabel}.`,
    };
  }

  const normalized = kind.replaceAll("_", " ").trim();
  const title = normalized ? normalized.charAt(0).toUpperCase() + normalized.slice(1) : "Studio notification";
  return {
    title,
    description: `Activity recorded from ${sourceLabel}.`,
  };
}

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
          <NotificationActionButton
            action="mark_all_read"
            label="Mark all read"
            busyLabel="Updating…"
          />
        )}
      </header>

      <section className={styles.panel} aria-labelledby="notifications-title">
        {error && (
          <p className={styles.alertBanner} data-tone="error" role="alert">
            Unable to update notification status. Please try again.
          </p>
        )}
        {saved === "all_read" && (
          <p className={styles.alertBanner} data-tone="success" role="status">
            All notifications marked as read.
          </p>
        )}
        {saved === "read" && (
          <p className={styles.alertBanner} data-tone="success" role="status">
            Notification status updated.
          </p>
        )}

        {notifications.length === 0 ? (
          <p className={styles.message}>No enquiry notifications yet.</p>
        ) : (
          <ul className={styles.activity}>
            {notifications.map((n) => {
              const presentation = formatNotificationPresentation(n.kind, n.source);
              const sourceLabel = enquirySourceLabels[n.source] ?? n.source;
              return (
                <li key={n.id} className={styles.notificationRow} data-unread={n.is_read ? undefined : "true"}>
                  <Link href={`/admin/enquiries/${n.enquiry_id}`} prefetch={false} className={styles.entry} style={{ flex: "1 1 min(100%, 16rem)" }}>
                    <span className={styles.entryName}>
                      {presentation.title}
                      {!n.is_read && <span className={styles.unreadPill}>Unread</span>}
                      <span className={styles.entryDestination}>{presentation.description}</span>
                      <span className={styles.entryDestination}>
                        Reference: {n.reference_code} · Source: {sourceLabel}
                      </span>
                    </span>
                    <span className={styles.status} data-status={n.enquiry_status}>
                      {enquiryStatusLabels[n.enquiry_status]}
                    </span>
                    <time dateTime={n.created_at}>{clock.format(new Date(n.created_at))} IST</time>
                  </Link>
                  <NotificationActionButton
                    action={n.is_read ? "mark_unread" : "mark_read"}
                    notificationId={n.id}
                    label={n.is_read ? "Mark unread" : "Mark read"}
                    busyLabel="Updating…"
                  />
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
