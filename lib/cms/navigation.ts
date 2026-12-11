export interface WorkspaceNavItem {
  href: string;
  label: string;
  icon: "dashboard" | "inbox" | "bell" | "document" | "map" | "people" | "book" | "image" | "publish" | "shield" | "settings";
  badgeKey?: "enquiries" | "notifications" | "publish";
}

export interface WorkspaceNavSection {
  label: string;
  items: WorkspaceNavItem[];
}

export interface WorkspaceNavPermissions {
  canReadEnquiries: boolean;
  canWriteContent: boolean;
  canManageAdministrators: boolean;
}

/**
 * Builds the sidebar navigation sections for a CMS user based on effective permissions.
 * Empty sections are omitted so no role ever sees an empty navigation heading.
 */
export function buildWorkspaceNavigation(permissions: WorkspaceNavPermissions): WorkspaceNavSection[] {
  const sections: WorkspaceNavSection[] = [
    {
      label: "Operations",
      items: [
        { href: "/admin", label: "Dashboard", icon: "dashboard" },
        ...(permissions.canReadEnquiries
          ? [
              { href: "/admin/enquiries", label: "Enquiries", icon: "inbox" as const, badgeKey: "enquiries" as const },
              { href: "/admin/notifications", label: "Notifications", icon: "bell" as const, badgeKey: "notifications" as const },
            ]
          : []),
      ],
    },
    {
      label: "Content",
      items: [
        ...(permissions.canWriteContent
          ? [
              { href: "/admin/content/home", label: "Website Content", icon: "document" as const },
              { href: "/admin/gallery", label: "Travel Gallery", icon: "image" as const },
              { href: "/admin/destinations", label: "Destinations", icon: "map" as const },
              { href: "/admin/leadership", label: "Leadership", icon: "people" as const },
            ]
          : []),
        { href: "/admin/blog", label: "Blog", icon: "book" as const },
        { href: "/admin/media", label: "Media Library", icon: "image" as const },
      ],
    },
    ...(permissions.canWriteContent
      ? [
          {
            label: "Release",
            items: [{ href: "/admin/publish", label: "Publishing", icon: "publish" as const, badgeKey: "publish" as const }],
          },
        ]
      : []),
    ...(permissions.canManageAdministrators || permissions.canWriteContent
      ? [
          {
            label: "System",
            items: [
              ...(permissions.canManageAdministrators
                ? [{ href: "/admin/administrators", label: "Administrators", icon: "shield" as const }]
                : []),
              ...(permissions.canWriteContent
                ? [{ href: "/admin/content/settings", label: "Web Settings", icon: "settings" as const }]
                : []),
            ],
          },
        ]
      : []),
  ];

  return sections.filter((section) => section.items.length > 0);
}
