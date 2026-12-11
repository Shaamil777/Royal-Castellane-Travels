import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { deriveFirstName } from "@/lib/cms/profile";
import { createPublishServer, getActiveSnapshotStatus, listPublishableDrafts } from "@/lib/cms/publish";
import { computePendingSummary, formatPendingBreakdown } from "@/lib/cms/publish-awareness";
import { requireAdminPage } from "@/lib/cms/server";
import { enquiryStatusLabels } from "@/lib/enquiry";
import { ContentCardsSkeleton, OverviewStatsSkeleton, RecentEnquiriesSkeleton } from "./Skeletons";
import { WorkspaceIcon } from "./workspace-icons";
import styles from "./workspace.module.css";

type Directory = Awaited<ReturnType<typeof requireAdminPage>>["directory"];

const contentTypes = [
  {
    resource: "destinations",
    label: "Destinations",
    description: "Curated holiday destinations and featured cards on the homepage.",
    icon: "map",
    href: "/admin/destinations",
  },
  {
    resource: "articles",
    label: "Blog Journal",
    description: "Travel stories, editorial articles, and destination guides.",
    icon: "book",
    href: "/admin/blog",
  },
  {
    resource: "leaders",
    label: "Leadership",
    description: "Directors and leadership team profiles on the About page.",
    icon: "people",
    href: "/admin/leadership",
  },
  {
    resource: "media",
    label: "Media Studio",
    description: "Uploaded photographs and background videos across your site.",
    icon: "image",
    href: "/admin/media",
  },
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

  const pending = draftSummary
    ? computePendingSummary(draftSummary.drafts)
    : { total: 0, additions: 0, updates: 0, removals: 0, affectedSections: [] };
  const draftCount = pending.total;

  return (
    <ul className={styles.overviewStats}>
      <li className={styles.stat}>
        {canWriteContent ? (
          <Link
            href="/admin/publish"
            prefetch={false}
            className={`${styles.statLink}${draftCount > 0 ? ` ${styles.statAccent}` : ""}`}
          >
            <span className={styles.iconTile}>
              <WorkspaceIcon name="publish" />
            </span>
            <div>
              <span className={styles.statLabel}>Website publication</span>
              <strong className={styles.statStatus}>
                {draftCount > 0
                  ? `${draftCount} unpublished ${draftCount === 1 ? "change" : "changes"}`
                  : activeSnapshot
                    ? "Live & up to date"
                    : "Static baseline live"}
              </strong>
              <span className={styles.statMeta}>
                {draftCount > 0
                  ? `${formatPendingBreakdown(pending)} — click to review and publish`
                  : activeSnapshot
                    ? `Last published ${snapshotClock.format(new Date(activeSnapshot.publishedAt))} IST`
                    : "Publish a snapshot to activate CMS edits"}
              </span>
            </div>
          </Link>
        ) : (
          <div className={styles.statLink}>
            <span className={styles.iconTile}>
              <WorkspaceIcon name="publish" />
            </span>
            <div>
              <span className={styles.statLabel}>Website publication</span>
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

      {canReadEnquiries && (
        <li className={styles.stat}>
          <Link
            href="/admin/enquiries"
            prefetch={false}
            className={`${styles.statLink}${unread && unread.unreadEnquiries > 0 ? ` ${styles.statAccent}` : ""}`}
          >
            <span className={styles.iconTile}>
              <WorkspaceIcon name="inbox" />
            </span>
            <div>
              <span className={styles.statLabel}>Unread enquiries</span>
              {unread ? (
                <strong className={styles.statValue}>{unread.unreadEnquiries}</strong>
              ) : (
                <span className={styles.statUnavailable}>Unavailable</span>
              )}
              <span className={styles.statMeta}>Customer travel requests from the website</span>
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
            <span className={styles.iconTile}>
              <WorkspaceIcon name="bell" />
            </span>
            <div>
              <span className={styles.statLabel}>Unread alerts</span>
              {unread ? (
                <strong className={styles.statValue}>{unread.unreadNotifications}</strong>
              ) : (
                <span className={styles.statUnavailable}>Unavailable</span>
              )}
              <span className={styles.statMeta}>New enquiries and studio activity alerts</span>
            </div>
          </Link>
        </li>
      )}
    </ul>
  );
}

async function ContentCards({
  content,
  canWriteContent,
}: Pick<Directory, "content"> & { canWriteContent: boolean }) {
  const counts = await Promise.allSettled(
    contentTypes.map(({ resource }) => content.list(resource, "published", { limit: countLimit })),
  );

  return (
    <div className={styles.studioGrid}>
      {canWriteContent && (
        <>
          <Link href="/admin/content/home" prefetch={false} className={styles.studioTile}>
            <div className={styles.studioTileHead}>
              <span className={styles.studioTileTitle}>Website Content &amp; Hero</span>
              <span className={styles.studioTileCount}>Pages</span>
            </div>
            <p className={styles.studioTileDesc}>
              Edit homepage hero image or video, section copy, About Us, Contact details, and site settings.
            </p>
          </Link>
          <Link href="/admin/gallery" prefetch={false} className={styles.studioTile}>
            <div className={styles.studioTileHead}>
              <span className={styles.studioTileTitle}>Travel Gallery</span>
              <span className={styles.studioTileCount}>Photos</span>
            </div>
            <p className={styles.studioTileDesc}>
              Curate, reorder, add captions, or replace photographs in the homepage Travel Gallery strip.
            </p>
          </Link>
        </>
      )}

      {contentTypes.map(({ label, description, href }, index) => {
        const count = counts[index];
        const countLabel =
          count.status === "fulfilled"
            ? `${count.value.length === countLimit ? "50+" : count.value.length} live`
            : "Unavailable";
        return (
          <Link href={href} prefetch={false} className={styles.studioTile} key={label}>
            <div className={styles.studioTileHead}>
              <span className={styles.studioTileTitle}>{label}</span>
              <span className={styles.studioTileCount}>{countLabel}</span>
            </div>
            <p className={styles.studioTileDesc}>{description}</p>
          </Link>
        );
      })}
    </div>
  );
}

const receivedDate = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeZone: "Asia/Kolkata",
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
          <span className={styles.iconTile}>
            <WorkspaceIcon name="inbox" />
          </span>
          <div>
            <strong>No enquiries yet</strong>
            <p>New contact form submissions from your website will appear here.</p>
          </div>
        </div>
      );
    }
    return (
      <>
        {unread && unread.unreadEnquiries > 0 && (
          <p className={styles.message} role="status">
            <strong>{unread.unreadEnquiries} unread</strong>{" "}
            {unread.unreadEnquiries === 1 ? "enquiry" : "enquiries"} waiting for your review.
          </p>
        )}
        <ul className={styles.activity}>
          {result.entries.slice(0, 5).map((entry) => (
            <li key={entry.id}>
              <Link prefetch={false} href={"/admin/enquiries/" + entry.id} className={styles.entry}>
                <span className={styles.entryName}>
                  {entry.name}
                  {entry.is_read === false && <span className={styles.unreadPill}>Unread</span>}
                  {entry.destination && <span className={styles.entryDestination}>{entry.destination}</span>}
                </span>
                <span className={styles.status} data-status={entry.status}>
                  {enquiryStatusLabels[entry.status]}
                </span>
                <time dateTime={entry.received_at}>{receivedDate.format(new Date(entry.received_at))}</time>
              </Link>
            </li>
          ))}
        </ul>
      </>
    );
  } catch {
    return (
      <p className={styles.message} role="status">
        Recent enquiries could not be loaded. Open the inbox to try again.
      </p>
    );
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
      {/* Editorial Studio Masthead */}
      <section className={styles.welcome} aria-labelledby="dashboard-title">
        <div className={styles.welcomeText}>
          <span className={styles.welcomeEyebrow}>Royal Castellane Holidays · CMS</span>
          <h1 id="dashboard-title">{firstName ? `Welcome back, ${firstName}.` : "Welcome back."}</h1>
          <p>
            Manage your live travel website, curate destinations and photography, respond to customer enquiries, and
            publish verified updates with full rollback safety.
          </p>
          <div className={styles.welcomeActions}>
            {canWriteContent && (
              <Link href="/admin/publish" prefetch={false} className={styles.welcomePrimaryCta}>
                <WorkspaceIcon name="publish" />
                <span>Open Publishing Centre</span>
              </Link>
            )}
            {canWriteContent && (
              <Link href="/admin/content/home" prefetch={false} className={styles.welcomeSecondaryCta}>
                <WorkspaceIcon name="document" />
                <span>Edit Website Content</span>
              </Link>
            )}
          </div>
        </div>
        <div className={styles.welcomePhoto} aria-hidden="true" />
      </section>

      {/* Studio Status Overview */}
      <section className={styles.contentSection} aria-labelledby="operations-summary-title">
        <div className={styles.sectionHeading}>
          <h2 id="operations-summary-title">Live status &amp; activity</h2>
          <p>Current publication state and customer enquiries</p>
        </div>
        <Suspense fallback={<OverviewStatsSkeleton />}>
          <OperationsSummary
            directory={directory}
            canReadEnquiries={canReadEnquiries}
            canWriteContent={canWriteContent}
          />
        </Suspense>
      </section>

      {/* Content Workspaces */}
      <section className={styles.contentSection} aria-labelledby="content-summary-title">
        <div className={styles.sectionHeading}>
          <h2 id="content-summary-title">Content studios</h2>
          <p>Select any area below to edit drafts or upload media</p>
        </div>
        <Suspense fallback={<ContentCardsSkeleton />}>
          <ContentCards content={directory.content} canWriteContent={canWriteContent} />
        </Suspense>
      </section>

      {/* Plain-Language Publishing Guide */}
      {canWriteContent && (
        <section className={styles.contentSection} aria-labelledby="workflow-guide-title">
          <div className={styles.sectionHeading}>
            <h2 id="workflow-guide-title">How website updates work</h2>
            <p>Safe draft-and-publish workflow — nothing goes live by accident</p>
          </div>
          <div className={styles.workflowGuide}>
            <div className={styles.workflowStep}>
              <span className={styles.workflowStepNum}>1</span>
              <strong>Edit &amp; save as draft</strong>
              <p>Update text, photos, destinations, or gallery items. Drafts stay private inside this studio.</p>
            </div>
            <div className={styles.workflowStep}>
              <span className={styles.workflowStepNum}>2</span>
              <strong>Review pending changes</strong>
              <p>Open the Publishing Centre to inspect all additions, updates, and removals in one place.</p>
            </div>
            <div className={styles.workflowStep}>
              <span className={styles.workflowStepNum}>3</span>
              <strong>Publish snapshot to go live</strong>
              <p>Publish creates a verified snapshot and updates your public website immediately. Roll back anytime.</p>
            </div>
          </div>
        </section>
      )}

      {/* Lower Split: Recent Enquiries & Quick Links */}
      <div className={styles.lowerGrid} data-has-inbox={canReadEnquiries ? "true" : undefined}>
        {canReadEnquiries && (
          <section className={styles.panel} aria-labelledby="recent-title">
            <div className={styles.panelHeader}>
              <h2 id="recent-title">Recent enquiries</h2>
              <Link className={styles.textLink} href="/admin/enquiries" prefetch={false}>
                Open inbox <WorkspaceIcon name="arrow" />
              </Link>
            </div>
            <Suspense fallback={<RecentEnquiriesSkeleton />}>
              <RecentEnquiries enquiries={directory.enquiries} />
            </Suspense>
          </section>
        )}

        <section className={styles.panel} aria-labelledby="quick-title">
          <div className={styles.panelHeader}>
            <h2 id="quick-title">Quick navigation</h2>
          </div>
          <ul className={styles.quickLinks}>
            {canWriteContent && (
              <>
                <li>
                  <Link href="/admin/content/settings" prefetch={false}>
                    <WorkspaceIcon name="settings" />
                    <span>Website Settings &amp; Contacts</span>
                    <WorkspaceIcon name="arrow" />
                  </Link>
                </li>
                <li>
                  <Link href="/admin/publish" prefetch={false}>
                    <WorkspaceIcon name="publish" />
                    <span>Publishing Centre &amp; History</span>
                    <WorkspaceIcon name="arrow" />
                  </Link>
                </li>
              </>
            )}
            {canManageUsers && (
              <li>
                <Link href="/admin/administrators" prefetch={false}>
                  <WorkspaceIcon name="shield" />
                  <span>Manage Administrators</span>
                  <WorkspaceIcon name="arrow" />
                </Link>
              </li>
            )}
            <li>
              <Link href="/admin/profile" prefetch={false}>
                <WorkspaceIcon name="people" />
                <span>My Profile &amp; Photo</span>
                <WorkspaceIcon name="arrow" />
              </Link>
            </li>
            <li>
              <a href="/" target="_blank" rel="noopener noreferrer">
                <WorkspaceIcon name="external" />
                <span>
                  Open Live Public Website<span className={styles.srOnly}> (opens in a new tab)</span>
                </span>
                <WorkspaceIcon name="arrow" />
              </a>
            </li>
          </ul>
        </section>
      </div>
    </main>
  );
}
