'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import AgencyLogo from "@/components/AgencyLogo";
import { useFocusTrap, useSiteMenu } from "@/components/SiteMenu";
import { agency } from "@/content/agency";
import { isNavActive, mainNav as defaultMainNav, visibleNav, type NavItem } from "@/content/site";

/**
 * Navigation bar for screens below 992px. State lives in React (no cloned markup), links use
 * client-side routing, and the current page is marked with aria-current.
 */
export default function MobileMenu({
  navItems = defaultMainNav,
  agencyName = agency.name,
}: {
  navItems?: readonly NavItem[];
  agencyName?: string;
}) {
  const pathname = usePathname();
  const { open, toggle, close } = useSiteMenu();
  const isOpen = open === 'mobile';
  const rootRef = useRef<HTMLDivElement>(null);

  useFocusTrap(rootRef, isOpen);

  return (
    <div ref={rootRef} className="rc-mnav" data-open={isOpen}>
      <div className="rc-mnav__bar">
        <Link className="rc-mnav__logo" href="/" title={agencyName} onClick={() => close({ restoreFocus: false })}>
          <AgencyLogo role="mobile" />
        </Link>
        <button
          type="button"
          className="rc-mnav__toggle"
          aria-label={isOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={isOpen}
          aria-controls="rc-mobile-nav"
          onClick={() => toggle('mobile')}
        >
          <span aria-hidden="true"></span>
          <span aria-hidden="true"></span>
          <span aria-hidden="true"></span>
        </button>
      </div>
      <nav id="rc-mobile-nav" className="rc-mnav__panel" aria-label="Mobile" inert={!isOpen}>
        <ul>
          {visibleNav(navItems).map((item) => {
            const active = isNavActive(item, pathname);
            return (
              <li key={item.href}>
                <Link href={item.href} aria-current={active ? 'page' : undefined} onClick={() => close({ restoreFocus: false })}>
                  {item.label}
                </Link>
              </li>
            );
          })}
          <li className="rc-mnav__call">
            {agency.phones.map((phone) => (
              <a key={phone.href} href={phone.href} onClick={() => close({ restoreFocus: false })}>
                Call {phone.display}
              </a>
            ))}
          </li>
        </ul>
      </nav>
      <button type="button" className="rc-mnav__scrim" tabIndex={-1} aria-hidden="true" onClick={() => close()} />
    </div>
  );
}
