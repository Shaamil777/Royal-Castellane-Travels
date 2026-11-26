export type NavItem = Readonly<{
  label: string;
  /** Target URL. A `#hash` link (for example `/#destinations`) points at a section of a page. */
  href: string;
  /** Set to false to hide the item everywhere (header, mobile menu, footer) until its page is ready. */
  visible?: boolean;
  /** Path prefixes that mark this item as current, replacing the exact match (for example `/blog` covers `/blog-details`). */
  match?: readonly string[];
  /** Label used in the footer when it differs from the main menu. */
  footerLabel?: string;
}>;

/**
 * Site navigation, the single source for the desktop header, the mobile menu and the footer.
 * Only pages that exist and carry real content belong here. Order in this array is menu order.
 * A CMS can later return the same shape, including `visible` and the order of the items.
 */
export const mainNav: readonly NavItem[] = [
  { label: "Home", href: "/" },
  { label: "About Us", href: "/about" },
  { label: "Destinations", href: "/#destinations" },
  // Hidden until the Blog has real articles. Set `visible: true` (or remove the flag) to publish it.
  { label: "Blog", href: "/blog", match: ["/blog"], visible: false },
  { label: "Contact", href: "/contact", footerLabel: "Contact Us" },
];

/** The primary call to action in the header and the sidebar. */
export const headerCta: Readonly<{ label: string; href: string }> = { label: "Book Now", href: "/contact" };

export const visibleNav = (items: readonly NavItem[]): readonly NavItem[] => items.filter((item) => item.visible !== false);

/** Footer quick links: the visible main navigation without the home link. */
export const footerNav: readonly NavItem[] = visibleNav(mainNav)
  .filter((item) => item.href !== "/")
  .map((item) => ({ ...item, label: item.footerLabel ?? item.label }));

/**
 * Whether `item` is the page the visitor is on. Links that point at a section of a page
 * (`/#destinations`) are never marked, because the path alone cannot tell which section is in view.
 */
export const isNavActive = (item: NavItem, pathname: string): boolean => {
  if (item.href.includes("#")) return false;
  if (item.href === "/") return pathname === "/";
  if (item.match) return item.match.some((prefix) => pathname.startsWith(prefix));
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
};
