import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { uuid } from "@/lib/cms/content-validation";
import { EnquiryError, parseEnquiryPage } from "@/lib/cms/enquiries";
import { requireAdminPage } from "@/lib/cms/server";
import { buildWhatsAppUrl } from "@/lib/cms/whatsapp";
import { enquirySourceLabels, enquiryStatusLabels } from "@/lib/enquiry";
import { EnquiryActions } from "./EnquiryActions";
import styles from "../../workspace.module.css";

const clock = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
const format = (value: string) => clock.format(new Date(value));
const feedback = {
  invalid: "Check the status or note and try again.",
  conflict: "The enquiry changed. Review its current status and try again.",
  unavailable: "The update could not be saved. Please try again.",
};
const wraps = { whiteSpace: "pre-wrap", overflowWrap: "anywhere" } as const;

export default async function EnquiryPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  if (!uuid(id)) notFound();
  const path = "/admin/enquiries/" + id.toLowerCase();
  const { directory, admin } = await requireAdminPage("enquiries:read", path);
  const { page, error, saved } = await searchParams;
  const current = typeof page === "string" ? parseEnquiryPage(page) ?? 1 : 1;
  let detail;
  try {
    detail = await directory.enquiries.detail(id, current);
  } catch (cause) {
    if (cause instanceof EnquiryError && cause.code === "forbidden") redirect("/admin/access-denied");
    if (cause instanceof EnquiryError && cause.code === "unauthenticated") {
      redirect("/admin/login?next=" + encodeURIComponent(path));
    }
    return (
      <section className={styles.pageStack}>
        <div className={styles.pageHeader}>
          <Link className={styles.secondaryBtn} href="/admin/enquiries" prefetch={false}>
            Back to enquiries
          </Link>
        </div>
        <p className={styles.alertBanner} role="alert">The enquiry could not be loaded.</p>
      </section>
    );
  }
  if (!detail) notFound();
  if (saved !== "unread") {
    await directory.enquiries.markRead?.(id, true).catch(() => {});
  }
  const { enquiry, notes, history, more } = detail;
  const write = admin.permissions.includes("enquiries:write");
  const action = "/api/admin/enquiries/" + enquiry.id;
  const message = typeof error === "string" && Object.hasOwn(feedback, error) ? feedback[error as keyof typeof feedback] : "";
  const whatsappGreeting = enquiry.destination
    ? `Hello, thank you for contacting Royal Castellane Holidays regarding your travel enquiry for ${enquiry.destination}. How may we help you plan your trip?`
    : "Hello, thank you for contacting Royal Castellane Holidays regarding your travel enquiry. How may we help you plan your trip?";
  const whatsappHref = buildWhatsAppUrl(enquiry.phone, whatsappGreeting);
  return (
    <main className={`${styles.overview} ${styles.pageStack}`} aria-label="Enquiry details">
      <div className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>Enquiry record</p>
          <h1 style={wraps}>{enquiry.name}</h1>
        </div>
        <Link className={styles.secondaryBtn} href="/admin/enquiries" prefetch={false}>
          Back to enquiries
        </Link>
      </div>

      {message && <p className={styles.alertBanner} role="alert">{message}</p>}
      {saved === "status" && <p className={styles.notice} role="status">Status saved.</p>}
      {saved === "note" && <p className={styles.notice} role="status">Note added.</p>}
      {saved === "unread" && <p className={styles.notice} role="status">Marked as unread.</p>}
      {saved === "read" && <p className={styles.notice} role="status">Marked as read.</p>}

      <section className={styles.panel} aria-label="Customer details">
        <div className={styles.panelHeader}>
          <h2>Customer &amp; trip details</h2>
          <span className={styles.status} data-status={enquiry.status}>{enquiryStatusLabels[enquiry.status]}</span>
        </div>

        <div className={styles.whatsappCard}>
          <div className={styles.whatsappCardInfo}>
            <span className={styles.eyebrow}>WhatsApp mobile number</span>
            <a className={styles.whatsappNumber} href={"tel:" + enquiry.phone}>{enquiry.phone}</a>
            <p className={styles.whatsappHint}>
              Opens WhatsApp in a new tab with a draft greeting. Nothing is sent automatically until you confirm.
            </p>
          </div>
          {whatsappHref ? (
            <a
              className={styles.whatsappBtn}
              target="_blank"
              rel="noopener noreferrer"
              href={whatsappHref}
              aria-label={`Chat with ${enquiry.name} on WhatsApp (opens in a new tab)`}
            >
              <svg viewBox="0 0 32 32" width="20" height="20" aria-hidden="true" focusable="false">
                <path
                  fill="currentColor"
                  d="M16.01 3.2c-7.07 0-12.8 5.73-12.8 12.8 0 2.26.59 4.46 1.71 6.4L3.1 28.9l6.67-1.75a12.75 12.75 0 0 0 6.24 1.62h.01c7.06 0 12.8-5.73 12.8-12.8 0-3.42-1.33-6.64-3.75-9.05a12.72 12.72 0 0 0-9.06-3.72Zm0 23.4h-.01a10.6 10.6 0 0 1-5.4-1.48l-.39-.23-3.96 1.04 1.06-3.86-.25-.4a10.6 10.6 0 0 1-1.63-5.67c0-5.86 4.77-10.63 10.63-10.63 2.84 0 5.51 1.11 7.52 3.12a10.56 10.56 0 0 1 3.11 7.51c0 5.86-4.77 10.6-10.68 10.6Zm5.83-7.96c-.32-.16-1.89-.93-2.18-1.04-.29-.1-.5-.16-.72.16-.21.32-.82 1.04-1.01 1.25-.18.21-.37.24-.69.08-.32-.16-1.35-.5-2.57-1.59-.95-.85-1.59-1.9-1.78-2.22-.18-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.18.21-.32.32-.53.1-.21.05-.4-.03-.56-.08-.16-.72-1.73-.98-2.37-.26-.62-.52-.54-.72-.55h-.61c-.21 0-.56.08-.85.4-.29.32-1.12 1.09-1.12 2.66 0 1.57 1.14 3.09 1.3 3.3.16.21 2.25 3.44 5.45 4.82.76.33 1.36.53 1.82.68.76.24 1.46.21 2.01.13.61-.09 1.89-.77 2.16-1.52.27-.75.27-1.38.19-1.52-.08-.13-.29-.21-.61-.37Z"
                />
              </svg>
              <span>Chat on WhatsApp</span>
            </a>
          ) : (
            <span className={styles.muted}>Number format not eligible for WhatsApp link.</span>
          )}
        </div>

        <dl className={styles.dlGrid} style={wraps}>
          <dt>Status</dt><dd>{enquiryStatusLabels[enquiry.status]}</dd>
          <dt>Received</dt><dd><time dateTime={enquiry.received_at}>{format(enquiry.received_at)} IST</time></dd>
          <dt>Source</dt><dd>{enquirySourceLabels[enquiry.source]}</dd>
          <dt>WhatsApp / Phone</dt><dd><a href={"tel:" + enquiry.phone}>{enquiry.phone}</a></dd>
          {enquiry.email && <><dt>Email (optional)</dt><dd><a href={"mailto:" + encodeURIComponent(enquiry.email).replace("%40", "@")}>{enquiry.email}</a></dd></>}
          {enquiry.destination && <><dt>Destination</dt><dd>{enquiry.destination}</dd></>}
          {enquiry.travel_date && <><dt>Travel date</dt><dd><time dateTime={enquiry.travel_date}>{enquiry.travel_date}</time></dd></>}
          {enquiry.travellers && <><dt>Travelers</dt><dd>{enquiry.travellers}</dd></>}
          {enquiry.message && <><dt>Message</dt><dd>{enquiry.message}</dd></>}
        </dl>
      </section>

      <section className={styles.panel} aria-label="Enquiry actions">
        <div className={styles.panelHeader} style={{ marginBottom: "1rem" }}>
          <h2>Actions</h2>
        </div>
        <EnquiryActions
          id={enquiry.id}
          enquiryName={enquiry.name}
          initialStatus={enquiry.status}
          initialRevision={enquiry.revision}
          initialIsRead={saved !== "unread"}
          canWrite={write}
          canDelete={admin.permissions.includes("administrators:manage")}
        />
      </section>

      <section className={styles.panel} aria-label="Internal notes">
        <h2>Internal notes</h2>
        {write && (
          <form className={styles.pageStack} action={action} method="post">
            <input type="hidden" name="operation" value="note" />
            <input type="hidden" name="requestId" value={randomUUID()} />
            <label className={styles.filterField}>
              Note
              <textarea name="body" required maxLength={2000} rows={4} />
            </label>
            <div>
              <button className={styles.primaryBtn} type="submit">Add note</button>
            </div>
          </form>
        )}
        {notes.length ? (
          <ul className={styles.list}>
            {notes.map((note) => (
              <li key={note.id} className={styles.listItem} style={wraps}>
                <div>
                  <strong>{note.actor_name}</strong>{" · "}<time dateTime={note.created_at}>{format(note.created_at)}</time>
                  <p>{note.body}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : <p className={styles.muted}>No notes on this page.</p>}
      </section>

      <section className={styles.panel} aria-label="Status history">
        <h2>Status history</h2>
        {history.length ? (
          <ul className={styles.list}>
            {history.map((event) => (
              <li key={event.revision} className={styles.listItem}>
                <div>
                  {enquiryStatusLabels[event.previous_status]} to {enquiryStatusLabels[event.status]}{" · "}{event.actor_name}
                  {" · "}<time dateTime={event.created_at}>{format(event.created_at)}</time>
                </div>
              </li>
            ))}
          </ul>
        ) : <p className={styles.muted}>No status changes on this page.</p>}
        <nav className={styles.paginationRow} aria-label="Note and history pages">
          {current > 1 && <Link className={styles.secondaryBtn} href={path + "?page=" + (current - 1)} prefetch={false}>Newer entries</Link>}
          {more && current < 10000 && <Link className={styles.secondaryBtn} href={path + "?page=" + (current + 1)} prefetch={false}>Older entries</Link>}
        </nav>
      </section>
    </main>
  );
}
