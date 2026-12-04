'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import AgencyLogo from "@/components/AgencyLogo";
import PhoneLinks from "@/components/PhoneLinks";
import { useFocusTrap, useSiteMenu } from "@/components/SiteMenu";
import { agency } from "@/content/agency";
import { headerCta, isNavActive, mainNav, visibleNav } from "@/content/site";

/**
 * Desktop hamburger panel. At compact desktop widths it also carries the primary navigation.
 */
export default function Sidebar() {
  const { open, close } = useSiteMenu();
  const pathname = usePathname();
  const isOpen = open === 'sidebar';
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useFocusTrap(panelRef, isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const focusCloseButton = () => closeRef.current?.focus();
    const frame = window.requestAnimationFrame(focusCloseButton);
    // When the links move back to the header, keep focus inside the open dialog.
    const inlineNavigation = window.matchMedia('(min-width: 1240px)');
    const onInlineNavigation = (event: MediaQueryListEvent) => {
      if (event.matches) focusCloseButton();
    };
    inlineNavigation.addEventListener('change', onInlineNavigation);
    return () => {
      window.cancelAnimationFrame(frame);
      inlineNavigation.removeEventListener('change', onInlineNavigation);
    };
  }, [isOpen]);

  return (
    <div className="rc-drawer" data-open={isOpen}>
      <button type="button" className="rc-drawer__scrim" tabIndex={-1} aria-hidden="true" onClick={() => close()} />
      <aside
        id="rc-sidebar"
        ref={panelRef}
        className="rc-drawer__panel"
        role="dialog"
        aria-modal="true"
        aria-label="Site navigation and agency information"
        inert={!isOpen}
      >
        <button ref={closeRef} type="button" className="rc-drawer__close" aria-label="Close site panel" onClick={() => close()}>
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true" focusable="false">
            <path d="M2 2l14 14M16 2L2 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
        <div className="rc-drawer__body">
          <Link href="/" className="rc-drawer__logo" onClick={() => close({ restoreFocus: false })}>
            <AgencyLogo role="sidebar" />
          </Link>
          <nav className="rc-drawer__navigation" aria-label="Primary">
            <ul>
              {visibleNav(mainNav).map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isNavActive(item, pathname) ? 'page' : undefined}
                    onClick={() => close({ restoreFocus: false })}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <h2 className="rc-drawer__title">About Us</h2>
          <p className="rc-drawer__text">
            {agency.name} is a travel agency in {agency.location}. {agency.tagline}.
          </p>
          <Link href={headerCta.href} className="rc-drawer__cta" onClick={() => close({ restoreFocus: false })}>
            {headerCta.label}
          </Link>
          <h2 className="rc-drawer__title">Contact Info</h2>
          <ul className="rc-drawer__list">
            <li>
              <span className="rc-drawer__label">Address</span>
              {agency.address}
            </li>
            <li>
              <span className="rc-drawer__label">Phone</span>
              <PhoneLinks separator={<br />} />
            </li>
          </ul>
          {agency.socialLinks.length > 0 && (
            <ul className="rc-drawer__social">
              {agency.socialLinks.map(({ href, label, iconClass }) => (
                <li key={href}>
                  <a href={href} aria-label={label}>
                    <i className={iconClass} aria-hidden="true"></i>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
