"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { WorkspaceIcon, type WorkspaceIconName } from "./workspace-icons";
import { buildWorkspaceNavigation } from "@/lib/cms/navigation";
import {
  computePendingSummary,
  formatPendingBreakdown,
  subscribeDraftsChanged,
  type PendingDraftLike,
  type PendingSummary,
} from "@/lib/cms/publish-awareness";
import { subscribeBadgeCountsChanged } from "@/lib/cms/badge-sync";
import { deriveInitials } from "@/lib/cms/profile";
import styles from "./workspace.module.css";

const roles = { super_admin: "Super Admin", editor: "Editor", viewer: "Viewer" } as const;

export function WorkspaceShell({
  children,
  displayName,
  avatarUrl = null,
  needsProfileSetup = false,
  role,
  canReadEnquiries,
  canManageAdministrators,
  canWriteContent,
  unreadEnquiries = 0,
  unreadNotifications = 0,
  pendingPublishSummary,
}: {
  children: ReactNode;
  userId?: string;
  displayName: string;
  avatarUrl?: string | null;
  needsProfileSetup?: boolean;
  canUploadMedia?: boolean;
  role: keyof typeof roles;
  canReadEnquiries: boolean;
  canManageAdministrators: boolean;
  canWriteContent: boolean;
  unreadEnquiries?: number;
  unreadNotifications?: number;
  pendingPublishSummary?: PendingSummary;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [pendingDrawerOpen, setPendingDrawerOpen] = useState(false);
  const [liveDisplayName, setLiveDisplayName] = useState(displayName);
  const [liveAvatarUrl, setLiveAvatarUrl] = useState<string | null>(avatarUrl);
  const [liveUnreadEnquiries, setLiveUnreadEnquiries] = useState(unreadEnquiries);
  const [liveUnreadNotifications, setLiveUnreadNotifications] = useState(unreadNotifications);
  const [livePending, setLivePending] = useState<PendingSummary>(
    pendingPublishSummary ?? { total: 0, additions: 0, updates: 0, removals: 0, affectedSections: [] },
  );
  const toggle = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const prevPathnameRef = useRef<string | null>(null);
  const lastBadgeSyncAtRef = useRef<number>(0);

  useEffect(() => {
    setLiveDisplayName(displayName);
    setLiveAvatarUrl(avatarUrl);
  }, [displayName, avatarUrl]);

  useEffect(() => {
    if (needsProfileSetup && pathname !== "/admin/profile") {
      router.replace("/admin/profile?setup=1");
    }
  }, [needsProfileSetup, pathname, router]);

  useEffect(() => {
    setLiveUnreadEnquiries(unreadEnquiries);
    setLiveUnreadNotifications(unreadNotifications);
  }, [unreadEnquiries, unreadNotifications]);

  useEffect(() => {
    if (pendingPublishSummary) {
      setLivePending(pendingPublishSummary);
    }
  }, [pendingPublishSummary]);

  useEffect(() => {
    if (!canWriteContent) return;
    let active = true;
    let controller: AbortController | null = null;
    const refreshPending = async () => {
      controller?.abort();
      controller = new AbortController();
      try {
        const res = await fetch("/api/admin/publish?scope=drafts", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });
        if (!active || !res.ok) return;
        const data = (await res.json()) as { drafts?: PendingDraftLike[] };
        if (active && Array.isArray(data.drafts)) {
          setLivePending(computePendingSummary(data.drafts));
        }
      } catch {
        // Ignore transient network errors or aborted requests.
      }
    };
    const unsubscribeDrafts = subscribeDraftsChanged((drafts) => {
      if (!active) return;
      if (drafts) {
        controller?.abort();
        setLivePending(computePendingSummary(drafts));
      } else {
        void refreshPending();
      }
    });
    return () => {
      active = false;
      controller?.abort();
      unsubscribeDrafts();
    };
  }, [canWriteContent]);

  useEffect(() => {
    if (!canReadEnquiries) return;
    let active = true;
    let controller: AbortController | null = null;

    const refreshCounts = async () => {
      if (!active || document.visibilityState === "hidden") return;
      controller?.abort();
      controller = new AbortController();
      try {
        const response = await fetch("/api/admin/notifications", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
        });
        if (!active || !response.ok) return;
        const data = (await response.json()) as {
          unreadEnquiries?: unknown;
          unreadNotifications?: unknown;
        };
        if (typeof data.unreadEnquiries === "number" && Number.isFinite(data.unreadEnquiries)) {
          setLiveUnreadEnquiries(Math.max(0, data.unreadEnquiries));
        }
        if (typeof data.unreadNotifications === "number" && Number.isFinite(data.unreadNotifications)) {
          setLiveUnreadNotifications(Math.max(0, data.unreadNotifications));
        }
      } catch {
        // Ignore transient network errors or aborted polls.
      }
    };

    const interval = window.setInterval(() => {
      void refreshCounts();
    }, 30_000);

    const onVisibility = () => {
      if (document.visibilityState === "visible") void refreshCounts();
    };
    document.addEventListener("visibilitychange", onVisibility);

    const unsubscribeCounts = subscribeBadgeCountsChanged((counts) => {
      if (!active) return;
      if (counts) {
        lastBadgeSyncAtRef.current = Date.now();
        setLiveUnreadEnquiries(counts.unreadEnquiries);
        setLiveUnreadNotifications(counts.unreadNotifications);
      } else {
        void refreshCounts();
      }
    });

    // Only re-fetch counts on route transitions when entering or leaving Enquiries/Notifications
    // and we didn't just receive authoritative counts from an inline mutation (< 5s ago).
    const prevPath = prevPathnameRef.current;
    prevPathnameRef.current = pathname;
    const isEnquiryRoute = (p: string | null) =>
      Boolean(p && (p === "/admin/enquiries" || p.startsWith("/admin/enquiries/") || p === "/admin/notifications"));
    if (
      prevPath !== null &&
      prevPath !== pathname &&
      (isEnquiryRoute(prevPath) || isEnquiryRoute(pathname)) &&
      Date.now() - lastBadgeSyncAtRef.current > 5_000
    ) {
      void refreshCounts();
    }

    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      unsubscribeCounts();
      controller?.abort();
    };
  }, [canReadEnquiries, pathname]);

  useEffect(() => {
    if (menuOpen) sidebar.current?.querySelector<HTMLAnchorElement>("nav a")?.focus();
  }, [menuOpen]);

  const isInbox = pathname === "/admin/enquiries" || pathname?.startsWith("/admin/enquiries/");
  const isNotifications = pathname === "/admin/notifications";
  const isSettings = pathname === "/admin/content/settings";
  const isContent = !isSettings && (pathname === "/admin/content" || pathname?.startsWith("/admin/content/"));
  const isBlog = pathname === "/admin/blog" || pathname?.startsWith("/admin/blog/");
  const isProfile = pathname === "/admin/profile";
  const title = isProfile
    ? "My Profile"
    : isInbox
      ? "Enquiries"
      : isNotifications
        ? "Notifications"
        : pathname === "/admin/administrators"
          ? "Administrators"
          : pathname === "/admin/gallery"
            ? "Travel Gallery"
            : pathname === "/admin/destinations"
              ? "Destinations"
              : pathname === "/admin/leadership"
                ? "Leadership"
                : isBlog
                  ? "Blog"
                  : pathname === "/admin/media"
                    ? "Media Library"
                    : pathname === "/admin/publish"
                      ? "Publishing"
                      : isSettings
                        ? "Website Settings"
                        : isContent
                          ? "Website Content"
                          : "Dashboard";
  const initials = deriveInitials(liveDisplayName);

  function navigationLink(href: string, label: string, icon: WorkspaceIconName, active: boolean, badge?: number) {
    return (
      <Link
        key={href}
        href={href}
        prefetch={false}
        className={styles.navLink}
        aria-current={active ? (href === pathname ? "page" : "location") : undefined}
        onClick={() => setMenuOpen(false)}
      >
        <WorkspaceIcon name={icon} />
        <span>{label}</span>
        {typeof badge === "number" && badge > 0 && (
          <span aria-label={`${badge} unread`} className={styles.navBadge}>
            {badge > 99 ? "99+" : badge}
          </span>
        )}
      </Link>
    );
  }

  const isActive = (href: string) => {
    if (href === "/admin") return pathname === "/admin";
    if (href === "/admin/enquiries") return Boolean(isInbox);
    if (href === "/admin/notifications") return Boolean(isNotifications);
    if (href === "/admin/content/home") return Boolean(isContent);
    if (href === "/admin/content/settings") return isSettings;
    if (href === "/admin/blog") return Boolean(isBlog);
    return pathname === href;
  };
  const navSections = buildWorkspaceNavigation({
    canReadEnquiries,
    canWriteContent,
    canManageAdministrators,
  });

  return (
    <div
      className={styles.shell}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          if (pendingDrawerOpen) {
            setPendingDrawerOpen(false);
          } else if (menuOpen) {
            setMenuOpen(false);
            toggle.current?.focus();
          }
        }
      }}
    >
      <a className={styles.skipLink} href="#workspace-content">
        Skip to content
      </a>

      {/* Original Topbar Structure */}
      <header className={styles.topbar}>
        <div className={styles.topbarLead}>
          <button
            type="button"
            className={styles.menuToggle}
            ref={toggle}
            aria-controls="workspace-sidebar"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <WorkspaceIcon name={menuOpen ? "close" : "menu"} />
            <span>Menu</span>
          </button>
          <Link href="/admin" prefetch={false} onClick={() => setMenuOpen(false)} className={styles.mobileBrand}>
            <img src="/assets/images/royal-castellane/logo-640.webp" width="640" height="253" alt="Royal Castellane Holidays CMS" />
          </Link>
          <span className={styles.location}>{title}</span>
        </div>
        <div className={styles.account}>
          {canWriteContent && livePending.total > 0 && (
            <button
              type="button"
              className={styles.pendingPill}
              aria-expanded={pendingDrawerOpen}
              aria-controls="pending-changes-drawer"
              onClick={() => setPendingDrawerOpen((open) => !open)}
              title="Review unpublished changes waiting to go live"
            >
              <span className={styles.pendingDot} aria-hidden="true" />
              <span>{livePending.total} unpublished</span>
            </button>
          )}
          {canReadEnquiries && (
            <Link
              href="/admin/notifications"
              prefetch={false}
              className={styles.navBell}
              aria-label={
                liveUnreadNotifications > 0
                  ? `Notifications, ${liveUnreadNotifications} unread`
                  : "Notifications"
              }
              aria-current={isNotifications ? "page" : undefined}
              onClick={() => setMenuOpen(false)}
            >
              <WorkspaceIcon name="bell" />
              {liveUnreadNotifications > 0 && (
                <span className={styles.navBellBadge} aria-hidden="true">
                  {liveUnreadNotifications > 9 ? "9+" : liveUnreadNotifications}
                </span>
              )}
            </Link>
          )}
          <Link
            href="/admin/profile"
            prefetch={false}
            className={styles.profileLink}
            aria-current={isProfile ? "page" : undefined}
            title="My Profile"
            onClick={() => setMenuOpen(false)}
          >
            <span className={styles.avatar} aria-hidden="true">
              {liveAvatarUrl ? (
                <img src={liveAvatarUrl} alt="" referrerPolicy="no-referrer" />
              ) : (
                initials
              )}
            </span>
            <div className={styles.identity}>
              <span className={styles.accountName} title={liveDisplayName}>
                {liveDisplayName}
              </span>
              <span className={styles.accountRole}>{roles[role]}</span>
            </div>
          </Link>
          <form action="/api/admin/auth/logout" method="post">
            <button className={styles.signOut} type="submit">
              <WorkspaceIcon name="logout" />
              <span>Sign out</span>
            </button>
          </form>
        </div>
      </header>

      {/* Restored Exact Original Sidebar from f1da195 */}
      <aside id="workspace-sidebar" ref={sidebar} className={styles.sidebar} data-open={menuOpen ? "true" : undefined}>
        <Link href="/admin" prefetch={false} onClick={() => setMenuOpen(false)} className={styles.brand}>
          <img src="/assets/images/royal-castellane/logo-640.webp" width="640" height="253" alt="Royal Castellane Holidays" />
          <span>Content management</span>
        </Link>
        <nav aria-label="CMS navigation" className={styles.navigation}>
          {navSections.map((section) => (
            <section key={section.label} aria-label={section.label}>
              <p className={styles.navHeading}>{section.label}</p>
              {section.items.map((item) =>
                navigationLink(
                  item.href,
                  item.label,
                  item.icon,
                  isActive(item.href),
                  item.badgeKey === "enquiries"
                    ? liveUnreadEnquiries
                    : item.badgeKey === "notifications"
                      ? liveUnreadNotifications
                      : item.badgeKey === "publish"
                        ? livePending.total
                        : undefined,
                ),
              )}
            </section>
          ))}
        </nav>
        <div style={{ marginTop: "auto", display: "grid", gap: "0.25rem", paddingTop: "0.75rem", borderTop: "1px solid #596451" }}>
          {navigationLink("/admin/profile", "My Profile", "people", isProfile)}
          <a
            className={styles.publicLink}
            style={{ marginTop: 0, borderTop: "none", borderRadius: ".5rem" }}
            href="/"
            target="_blank"
            rel="noopener noreferrer"
          >
            <WorkspaceIcon name="external" /> View public website{" "}
            <span className={styles.srOnly}>(opens in a new tab)</span>
          </a>
        </div>
      </aside>

      {/* Redesigned Right-Hand Content Workspace */}
      <div className={styles.workspace} id="workspace-content" tabIndex={-1}>
        {canWriteContent && livePending.total > 0 && pathname !== "/admin/publish" && (
          <div role="status" aria-live="polite" data-pending-publish-banner="true" className={styles.pendingBar}>
            <div className={styles.pendingBarLead}>
              <span className={styles.pendingCountBadge}>
                {livePending.total} unpublished {livePending.total === 1 ? "change" : "changes"}
              </span>
              <span className={styles.pendingBarCopy}>
                Saved as draft ({formatPendingBreakdown(livePending)})
                {livePending.affectedSections.length > 0 ? ` in ${livePending.affectedSections.join(", ")}` : ""}
                {" — not live on your website yet."}
              </span>
            </div>
            <div className={styles.pendingBarActions}>
              <button
                type="button"
                className={styles.pendingBarSecondary}
                onClick={() => setPendingDrawerOpen(true)}
              >
                Quick summary
              </button>
              <Link href="/admin/publish" prefetch={false} className={styles.pendingBarCta}>
                <span>Review &amp; Publish</span>
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path
                    d="M3.5 8h9m0 0-3.5-3.5M12.5 8 9 11.5"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </Link>
            </div>
          </div>
        )}
        {children}
      </div>

      {/* Global Slide-Over Pending Publication Drawer */}
      {canWriteContent && pendingDrawerOpen && (
        <div
          className={styles.drawerBackdrop}
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setPendingDrawerOpen(false);
          }}
        >
          <aside
            id="pending-changes-drawer"
            className={styles.pendingDrawer}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pending-drawer-heading"
          >
            <div className={styles.drawerHeader}>
              <div>
                <span className={styles.drawerEyebrow}>Pending Publication</span>
                <h2 id="pending-drawer-heading">Ready to Publish</h2>
                <p>
                  Draft edits stay private inside the CMS. Publish a snapshot when you are ready to update your live website.
                </p>
              </div>
              <button
                type="button"
                className={styles.drawerClose}
                onClick={() => setPendingDrawerOpen(false)}
                aria-label="Close pending changes summary"
              >
                <WorkspaceIcon name="close" />
              </button>
            </div>

            <div className={styles.drawerMetrics}>
              <div className={styles.drawerMetric} data-tone={livePending.additions > 0 ? "success" : undefined}>
                <strong>{livePending.additions}</strong>
                <span>Additions</span>
              </div>
              <div className={styles.drawerMetric} data-tone={livePending.updates > 0 ? "info" : undefined}>
                <strong>{livePending.updates}</strong>
                <span>Updates</span>
              </div>
              <div className={styles.drawerMetric} data-tone={livePending.removals > 0 ? "danger" : undefined}>
                <strong>{livePending.removals}</strong>
                <span>Removals</span>
              </div>
            </div>

            {livePending.affectedSections.length > 0 && (
              <div className={styles.drawerSections}>
                <h3>Affected website areas</h3>
                <ul>
                  {livePending.affectedSections.map((section) => (
                    <li key={section}>{section}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className={styles.drawerNote}>
              <strong>Safe publishing:</strong> Every publish creates a verified, restorable snapshot so you can roll back at any time.
            </div>

            <div className={styles.drawerFooter}>
              <Link
                href="/admin/publish"
                prefetch={false}
                className={styles.drawerPublishCta}
                onClick={() => setPendingDrawerOpen(false)}
              >
                <span>Open Publishing Workspace</span>
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path
                    d="M3.5 8h9m0 0-3.5-3.5M12.5 8 9 11.5"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </Link>
              <button
                type="button"
                className={styles.drawerCancel}
                onClick={() => setPendingDrawerOpen(false)}
              >
                Continue editing drafts
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
