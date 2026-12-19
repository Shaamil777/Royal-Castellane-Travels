'use client';

import { useEffect, useRef, useState } from 'react';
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
  const [scrolled, setScrolled] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useFocusTrap(rootRef, isOpen);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [pathname]);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    close({ restoreFocus: false });
    if (!href.includes('#') && href === pathname) {
      e.preventDefault();
      if (window.location.hash) {
        window.history.replaceState(null, '', pathname);
      }
      const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, left: 0, behavior: prefersReduced ? 'instant' : 'smooth' });
    }
  };

  return (
    <div ref={rootRef} className="rc-mnav" data-open={isOpen} data-scrolled={scrolled}>
      <div className="rc-mnav__bar">
        <Link className="rc-mnav__logo" href="/" title={agencyName} onClick={(e) => handleLinkClick(e, '/')}>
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
                <Link href={item.href} aria-current={active ? 'page' : undefined} onClick={(e) => handleLinkClick(e, item.href)}>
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
