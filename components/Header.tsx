'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import AgencyLogo from "@/components/AgencyLogo";
import { headerCta as defaultHeaderCta, isNavActive, mainNav as defaultMainNav, visibleNav, type NavItem } from "@/content/site";
import { useSiteMenu } from "@/components/SiteMenu";

export default function Header({
  navItems = defaultMainNav,
  cta = defaultHeaderCta,
}: {
  navItems?: readonly NavItem[];
  cta?: { label: string; href: string };
}) {
  const pathname = usePathname();
  const { open, toggle } = useSiteMenu();

  const handleSamePageClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (href.includes('#')) return;
    if (href === pathname) {
      e.preventDefault();
      if (window.location.hash) {
        window.history.replaceState(null, '', pathname);
      }
      const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, left: 0, behavior: prefersReduced ? 'instant' : 'smooth' });
    }
  };

  const menuItems = (
    <ul className="nav_scroll">
      {visibleNav(navItems).map((item) => {
        const active = isNavActive(item, pathname);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? 'page' : undefined}
              onClick={(e) => handleSamePageClick(e, item.href)}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
  const bookArrowSvg = (
    <svg width="16" height="12" viewBox="0 0 16 12" fill="none"
      xmlns="http://www.w3.org/2000/svg">
      <path fillRule="evenodd" clipRule="evenodd"
        d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
        fill="currentColor" />
    </svg>
  );

  // Standard Header
  return (
    <>
      {/*==================================================*/}
      {/* Start travelik Header Area*/}
      {/*==================================================*/}
      <div className="travelik-header-area" id="sticky-header">
        <div className="container-fluid">
          <div className="row header-wrap align-items-center">
            <div className="rc-header__navigation">
              <nav className="header-menu" aria-label="Primary">
                <div className="header-sidbar-button">
                  <button
                    type="button"
                    className="rc-menu-toggle"
                    aria-label="Open site panel"
                    aria-haspopup="dialog"
                    aria-expanded={open === 'sidebar'}
                    aria-controls="rc-sidebar"
                    onClick={() => toggle('sidebar')}
                  >
                    <svg width="30" height="18" viewBox="0 0 30 18" fill="none"
                      xmlns="http://www.w3.org/2000/svg">
                      <line y1="1" x2="30" y2="1" stroke="var(--color-gold)" strokeWidth="2" />
                      <line y1="9" x2="30" y2="9" stroke="var(--color-gold)" strokeWidth="2" />
                      <line y1="17" x2="20" y2="17" stroke="var(--color-gold)" strokeWidth="2" />
                    </svg>
                  </button>
                </div>
                {menuItems}
              </nav>
            </div>
            <div className="rc-header__brand">
              <div className="header-logo">
                <Link href="/" onClick={(e) => handleSamePageClick(e, '/')}><AgencyLogo role="header" /></Link>
              </div>
            </div>
            <div className="rc-header__actions">
              <div className="header-right-wrapper">
                <div className="header-sidebar">
                  <div className="header-btn">
                    <Link href={cta.href}>{cta.label} {bookArrowSvg}</Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      {/*==================================================*/}
      {/* End travelik Header Area*/}
      {/*==================================================*/}
    </>
  );
}
