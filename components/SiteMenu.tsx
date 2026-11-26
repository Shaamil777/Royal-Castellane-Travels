'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Open/close state for the two site menus: the information sidebar (desktop header) and the
 * mobile navigation. Only one is open at a time. The provider also owns the page-level behaviour
 * both need: Escape closes, route changes close, the page does not scroll while a menu is open,
 * and a menu is closed if the screen grows past its breakpoint.
 */
export type MenuName = 'sidebar' | 'mobile';

type SiteMenuContextValue = {
  open: MenuName | null;
  toggle: (name: MenuName) => void;
  /** Closes the open menu. Focus returns to the control that opened it unless `restoreFocus` is false. */
  close: (options?: { restoreFocus?: boolean }) => void;
};

const SiteMenuContext = createContext<SiteMenuContextValue | null>(null);

/** Matches the template breakpoint where the desktop header gives way to the mobile bar. */
const DESKTOP_QUERY = '(min-width: 992px)';

export function useSiteMenu(): SiteMenuContextValue {
  const value = useContext(SiteMenuContext);
  if (!value) throw new Error('useSiteMenu must be used inside <SiteMenuProvider>.');
  return value;
}

export function SiteMenuProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<MenuName | null>(null);
  const pathname = usePathname();
  const openerRef = useRef<HTMLElement | null>(null);

  const close = useCallback((options?: { restoreFocus?: boolean }) => {
    setOpen(null);
    if (options?.restoreFocus !== false) {
      const opener = openerRef.current;
      if (opener?.isConnected) window.requestAnimationFrame(() => opener.focus());
    }
    openerRef.current = null;
  }, []);

  const toggle = useCallback(
    (name: MenuName) => {
      if (open === name) {
        close();
        return;
      }
      openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setOpen(name);
    },
    [open, close],
  );

  // A finished navigation closes whatever is open (the link handlers close it too, for same-page hash links).
  // It also scrolls to a `#section` in the new URL: client-side navigation from another page to
  // "/#destinations" otherwise lands at the top of the homepage.
  useEffect(() => {
    setOpen(null);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let attempts = 0;
    // The URL is updated just after the route renders, so read the hash on a later frame.
    const seek = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id) return;
      const target = document.getElementById(id);
      if (target) target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      else if (attempts++ < 30) frame = window.requestAnimationFrame(seek);
    };
    frame = window.requestAnimationFrame(() => {
      frame = window.requestAnimationFrame(seek);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pathname]);

  // Escape closes the open menu.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, close]);

  // Lock page scroll while a menu is open and keep the layout from jumping when the scrollbar disappears.
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const scrollbar = window.innerWidth - root.clientWidth;
    root.classList.add('rc-menu-open');
    if (scrollbar > 0) root.style.setProperty('--rc-scrollbar', `${scrollbar}px`);
    return () => {
      root.classList.remove('rc-menu-open');
      root.style.removeProperty('--rc-scrollbar');
    };
  }, [open]);

  // Close a menu that no longer fits the screen (rotation, window resize).
  useEffect(() => {
    if (!open) return;
    const media = window.matchMedia(DESKTOP_QUERY);
    const onChange = () => {
      if (media.matches === (open === 'mobile')) close({ restoreFocus: false });
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [open, close]);

  const value = useMemo(() => ({ open, toggle, close }), [open, toggle, close]);
  return <SiteMenuContext.Provider value={value}>{children}</SiteMenuContext.Provider>;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** Keeps Tab and Shift+Tab inside `ref` while `active`. */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    const container = ref.current;
    if (!active || !container) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const items = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const current = document.activeElement;
      if (event.shiftKey && (current === first || !container.contains(current))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (current === last || !container.contains(current))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [ref, active]);
}
