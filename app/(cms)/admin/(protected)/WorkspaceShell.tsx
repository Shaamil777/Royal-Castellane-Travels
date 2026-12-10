"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { WorkspaceIcon, type WorkspaceIconName } from "./workspace-icons";
import { buildWorkspaceNavigation } from "@/lib/cms/navigation";
import { deriveInitials } from "@/lib/cms/profile";
import styles from "./workspace.module.css";

const roles = { super_admin: "Super Admin", editor: "Editor", viewer: "Viewer" } as const;

export function WorkspaceShell({
  children,
  userId,
  displayName,
  avatarUrl = null,
  needsProfileSetup = false,
  canUploadMedia = false,
  role,
  canReadEnquiries,
  canManageAdministrators,
  canWriteContent,
  unreadEnquiries = 0,
  unreadNotifications = 0,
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
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [liveDisplayName, setLiveDisplayName] = useState(displayName);
  const [liveAvatarUrl, setLiveAvatarUrl] = useState<string | null>(avatarUrl);
  const [liveUnreadEnquiries, setLiveUnreadEnquiries] = useState(unreadEnquiries);
  const [liveUnreadNotifications, setLiveUnreadNotifications] = useState(unreadNotifications);
  const toggle = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);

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

    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      controller?.abort();
    };
  }, [canReadEnquiries, pathname]);

  useEffect(() => {
    if (menuOpen) sidebar.current?.querySelector<HTMLAnchorElement>('nav a')?.focus();
  }, [menuOpen]);
  const isInbox = pathname === "/admin/enquiries" || pathname?.startsWith("/admin/enquiries/");
  const isNotifications = pathname === "/admin/notifications";
  const isSettings = pathname === "/admin/content/settings";
  const isContent = !isSettings && (pathname === "/admin/content" || pathname?.startsWith("/admin/content/"));
  const isBlog = pathname === "/admin/blog" || pathname?.startsWith("/admin/blog/");
  const isProfile = pathname === "/admin/profile";
  const title = isProfile ? "My Profile" : isInbox ? "Enquiries" : isNotifications ? "Notifications" : pathname === "/admin/administrators" ? "Administrators" :
    pathname === "/admin/gallery" ? "Travel Gallery" :
    pathname === "/admin/destinations" ? "Destinations" : pathname === "/admin/leadership" ? "Leadership" :
    isBlog ? "Blog" : pathname === "/admin/media" ? "Media Library" : pathname === "/admin/publish" ? "Publishing" : isSettings ? "Website Settings" : isContent ? "Website Content" : "Dashboard";
  const initials = deriveInitials(liveDisplayName);

  function navigationLink(href: string, label: string, icon: WorkspaceIconName, active: boolean, badge?: number) {
    return (
      <Link key={href} href={href} prefetch={false} className={styles.navLink}
        aria-current={active ? (href === pathname ? "page" : "location") : undefined} onClick={() => setMenuOpen(false)}>
        <WorkspaceIcon name={icon} /><span>{label}</span>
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
    <div className={styles.shell} onKeyDown={(event) => {
      if (event.key === "Escape" && menuOpen) {
        setMenuOpen(false);
        toggle.current?.focus();
      }
    }}>
      <a className={styles.skipLink} href="#workspace-content">Skip to content</a>
      <header className={styles.topbar}>
        <div className={styles.topbarLead}>
          <button type="button" className={styles.menuToggle} ref={toggle} aria-controls="workspace-sidebar"
            aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
            <WorkspaceIcon name={menuOpen ? "close" : "menu"} /><span>Menu</span>
          </button>
          <Link href="/admin" prefetch={false} onClick={() => setMenuOpen(false)} className={styles.mobileBrand}>
            <img src="/assets/images/royal-castellane/logo-640.webp" width="640" height="253" alt="Royal Castellane Holidays CMS" />
          </Link>
          <span className={styles.location}>{title}</span>
        </div>
        <div className={styles.account}>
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
              <span className={styles.accountName} title={liveDisplayName}>{liveDisplayName}</span>
              <span className={styles.accountRole}>{roles[role]}</span>
            </div>
          </Link>
          <form action="/api/admin/auth/logout" method="post">
            <button className={styles.signOut} type="submit"><WorkspaceIcon name="logout" /><span>Sign out</span></button>
          </form>
        </div>
      </header>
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
                      : undefined,
                ),
              )}
            </section>
          ))}
        </nav>
        <div style={{ marginTop: "auto", display: "grid", gap: "0.25rem", paddingTop: "0.75rem", borderTop: "1px solid #596451" }}>
          {navigationLink("/admin/profile", "My Profile", "people", isProfile)}
          <a className={styles.publicLink} style={{ marginTop: 0, borderTop: "none", borderRadius: ".5rem" }} href="/" target="_blank" rel="noopener noreferrer">
            <WorkspaceIcon name="external" /> View public website <span className={styles.srOnly}>(opens in a new tab)</span>
          </a>
        </div>
      </aside>
      <div className={styles.workspace} id="workspace-content" tabIndex={-1}>{children}</div>
    </div>
  );
}
