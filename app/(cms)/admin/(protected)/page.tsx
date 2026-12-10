import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { deriveFirstName } from "@/lib/cms/profile";
import { createPublishServer, getActiveSnapshotStatus, listPublishableDrafts } from "@/lib/cms/publish";
import { requireAdminPage } from "@/lib/cms/server";
import { enquiryStatusLabels } from "@/lib/enquiry";
import { ContentCardsSkeleton, OverviewStatsSkeleton, RecentEnquiriesSkeleton } from "./Skeletons";
import { WorkspaceIcon } from "./workspace-icons";
import styles from "./workspace.module.css";

type Directory = Awaited<ReturnType<typeof requireAdminPage>>["directory"];

const contentTypes = [
  { resource: "media", label: "Media images", icon: "image", href: "/admin/media" },
  { resource: "articles", label: "Blog articles", icon: "book", href: "/admin/blog" },
  { resource: "destinations", label: "Destinations", icon: "map", href: "/admin/destinations" },
  { resource: "leaders", label: "Leadership profiles", icon: "people", href: "/admin/leadership" },
] as const;

const countLimit = 50;

const snapshotClock = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

async function OperationsSummary({
  directory,
  canReadEnquiries,
  canWriteContent,
}: {
  directory: Directory;
  canReadEnquiries: boolean;
  canWriteContent: boolean;
}) {
  const publishServer = createPublishServer();
  const [unread, activeSnapshot, draftSummary] = await Promise.all([
    canReadEnquiries
      ? directory.enquiries.unreadCount?.().catch(() => null) ?? Promise.resolve(null)
      : Promise.resolve(null),
    getActiveSnapshotStatus(directory, publishServer).catch(() => null),
    canWriteContent ? listPublishableDrafts(directory.content).catch(() => null) : Promise.resolve(null),
  ]);

  const draftCount = draftSummary?.drafts.length ?? 0;

  return (
    <ul className={styles.overviewStats}>
      {canReadEnquiries && (
        <li className={styles.stat}>
          <Link
            href="/admin/enquiries"
            prefetch={false}
            className={`${styles.statLink}${unread && unread.unreadEnquiries > 0 ? ` ${styles.statAccent}` : ""}`}
          >
            <span className={styles.iconTile}><WorkspaceIcon name="inbox" /></span>
            <div>
              <span className={styles.statLabel}>Unread enquiries</span>
              {unread ? (
                <strong className={styles.statValue}>{unread.unreadEnquiries}</strong>
              ) : (
                <span className={styles.statUnavailable}>Unavailable</span>
              )}
            </div>
          </Link>
        </li>
      )}
      {canReadEnquiries && (
        <li className={styles.stat}>
          <Link
            href="/admin/notifications"
            prefetch={false}
            className={`${styles.statLink}${unread && unread.unreadNotifications > 0 ? ` ${styles.statAccent}` : ""}`}
          >
            <span className={styles.iconTile}><WorkspaceIcon name="bell" /></span>
            <div>
              <span className={styles.statLabel}>Unread notifications</span>
              {unread ? (
                <strong className={styles.statValue}>{unread.unreadNotifications}</strong>
              ) : (
                <span className={styles.statUnavailable}>Unavailable</span>
              )}
            </div>
          </Link>
        </li>
      )}
      <li className={styles.stat}>
        {canWriteContent ? (
          <Link href="/admin/publish" prefetch={false} className={`${styles.statLink} ${styles.statLinkStack}`}>
            <span className={styles.iconTile}><WorkspaceIcon name="publish" /></span>
            <div>
              <span className={styles.statLabel}>Publishing status</span>
              <strong className={styles.statStatus}>
                {activeSnapshot ? "Live CMS snapshot" : "Static baseline"}
              </strong>
              <span className={styles.statMeta}>
                {activeSnapshot
                  ? `Updated ${snapshotClock.format(new Date(activeSnapshot.publishedAt))} IST`
                  : "No active snapshot published"}
                {draftCount > 0 ? ` · ${draftCount} draft${draftCount === 1 ? "" : "s"} pending` : ""}
              </span>
            </div>
          </Link>
        ) : (
          <div className={`${styles.statLink} ${styles.statLinkStack}`}>
            <span className={styles.iconTile}><WorkspaceIcon name="publish" /></span>
            <div>
              <span className={styles.statLabel}>Publishing status</span>
              <strong className={styles.statStatus}>
                {activeSnapshot ? "Live CMS snapshot" : "Static baseline"}
              </strong>
              <span className={styles.statMeta}>
                {activeSnapshot
                  ? `Updated ${snapshotClock.format(new Date(activeSnapshot.publishedAt))} IST`
                  : "No active snapshot published"}
              </span>
            </div>
          </div>
        )}
      </li>
    </ul>
  );
}

async function ContentCards({ content }: Pick<Directory, "content">) {
  const counts = await Promise.allSettled(contentTypes.map(({ resource }) =>
    content.list(resource, "published", { limit: countLimit })));
  return (
    <ul className={styles.stats}>
      {contentTypes.map(({ label, icon, href }, index) => {
        const count = counts[index];
        return (
          <li className={styles.stat} key={label}>
            <Link href={href} prefetch={false} className={styles.statLink}>
              <span className={styles.iconTile}><WorkspaceIcon name={icon} /></span>
              <div>
                <span className={styles.statLabel}>{label}</span>
                {count.status === "fulfilled" ? (
                  <strong className={styles.statValue}>{count.value.length === countLimit ? "50+" : count.value.length}</strong>
                ) : <span className={styles.statUnavailable}>Unavailable</span>}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

const receivedDate = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium", timeZone: "Asia/Kolkata",
});

async function RecentEnquiries({ enquiries }: Pick<Directory, "enquiries">) {
  try {
    const [result, unread] = await Promise.all([
      enquiries.list({ status: null, from: null, to: null, search: null, page: 1 }),
      enquiries.unreadCount?.().catch(() => ({ unreadEnquiries: 0, unreadNotifications: 0 })),
    ]);
    if (!result.entries.length) {
      return (
        <div className={styles.empty}>
          <span className={styles.iconTile}><WorkspaceIcon name="inbox" /></span>
          <div><strong>No enquiries yet</strong><p>New contact form submissions will appear here.</p></div>
        </div>
      );
    }
    return (
      <>
        {unread && unread.unreadEnquiries > 0 && (
          <p className={styles.message} role="status">
            <strong>{unread.unreadEnquiries} unread</strong> {unread.unreadEnquiries === 1 ? "enquiry" : "enquiries"} waiting for review.
          </p>
        )}
        <ul className={styles.activity}>
          {result.entries.slice(0, 5).map((entry) => (
            <li key={entry.id}>
              <Link prefetch={false} href={"/admin/enquiries/" + entry.id} className={styles.entry}>
                <span className={styles.entryName}>{entry.name}
                  {entry.is_read === false && <span className={styles.unreadPill}>Unread</span>}
                  {entry.destination && <span className={styles.entryDestination}>{entry.destination}</span>}
                </span>
                <span className={styles.status} data-status={entry.status}>{enquiryStatusLabels[entry.status]}</span>
                <time dateTime={entry.received_at}>{receivedDate.format(new Date(entry.received_at))}</time>
              </Link>
            </li>
          ))}
        </ul>
      </>
    );
  } catch {
    return <p className={styles.message} role="status">Recent enquiries could not be loaded. Open the inbox to try again.</p>;
  }
}

export default async function AdminPage() {
  const { admin, directory } = await requireAdminPage();
  if (admin.needsProfileSetup) {
    redirect("/admin/profile?setup=1");
  }
  const firstName = deriveFirstName(admin.displayName);
  const canReadEnquiries = admin.permissions.includes("enquiries:read");
  const canWriteContent = admin.permissions.includes("content:write");
  const canManageUsers = admin.permissions.includes("administrators:manage");

  return (
    <main className={styles.overview}>
      <section className={styles.welcome} aria-labelledby="dashboard-title">
        <div className={styles.welcomeText}>
          <span className={styles.welcomeEyebrow}>Royal Castellane Workspace</span>
          <h1 id="dashboard-title">{firstName ? "Welcome, " + firstName + "." : "Welcome."}</h1>
          <p>Manage enquiries, website content, and live publishing for Royal Castellane Holidays.</p>
        </div>
        <div className={styles.welcomePhoto} aria-hidden="true" />
      </section>

      <section className={styles.contentSection} aria-labelledby="operations-summary-title">
        <div className={styles.sectionHeading}>
          <h2 id="operations-summary-title">Workspace overview</h2><p>Enquiries, alerts, and live publishing</p>
        </div>
        <Suspense fallback={<OverviewStatsSkeleton />}>
          <OperationsSummary
            directory={directory}
            canReadEnquiries={canReadEnquiries}
            canWriteContent={canWriteContent}
          />
        </Suspense>
      </section>

      <section className={styles.contentSection} aria-labelledby="content-summary-title">
        <div className={styles.sectionHeading}>
          <h2 id="content-summary-title">Content summary</h2><p>Published records in the CMS</p>
        </div>
        <Suspense fallback={<ContentCardsSkeleton />}>
          <ContentCards content={directory.content} />
        </Suspense>
      </section>

      <div className={styles.lowerGrid} data-has-inbox={canReadEnquiries ? "true" : undefined}>
        {canReadEnquiries && (
          <section className={styles.panel} aria-labelledby="recent-title">
            <div className={styles.panelHeader}>
              <h2 id="recent-title">Recent enquiries</h2>
              <Link className={styles.textLink} href="/admin/enquiries" prefetch={false}>Open inbox <WorkspaceIcon name="arrow" /></Link>
            </div>
            <Suspense fallback={<RecentEnquiriesSkeleton />}>
              <RecentEnquiries enquiries={directory.enquiries} />
            </Suspense>
          </section>
        )}

        <section className={styles.panel} aria-labelledby="quick-title">
          <div className={styles.panelHeader}><h2 id="quick-title">Quick access</h2></div>
          <ul className={styles.quickLinks}>
            {canWriteContent && (
              <li><Link href="/admin/content/home" prefetch={false}>
                <WorkspaceIcon name="document" /><span>Website Content</span><WorkspaceIcon name="arrow" />
              </Link></li>
            )}
            {canReadEnquiries && (
              <>
                <li><Link href="/admin/enquiries" prefetch={false}>
                  <WorkspaceIcon name="inbox" /><span>Enquiries</span><WorkspaceIcon name="arrow" />
                </Link></li>
                <li><Link href="/admin/notifications" prefetch={false}>
                  <WorkspaceIcon name="bell" /><span>Notifications</span><WorkspaceIcon name="arrow" />
                </Link></li>
              </>
            )}
            {canManageUsers && (
              <li><Link href="/admin/administrators" prefetch={false}>
                <WorkspaceIcon name="shield" /><span>Administrators</span><WorkspaceIcon name="arrow" />
              </Link></li>
            )}
            {canWriteContent && (
              <li><Link href="/admin/publish" prefetch={false}>
                <WorkspaceIcon name="publish" /><span>Publishing</span><WorkspaceIcon name="arrow" />
              </Link></li>
            )}
            <li><a href="/" target="_blank" rel="noopener noreferrer">
              <WorkspaceIcon name="external" /><span>Public website<span className={styles.srOnly}> (opens in a new tab)</span></span><WorkspaceIcon name="arrow" />
            </a></li>
          </ul>
        </section>
      </div>
    </main>
  );
}
