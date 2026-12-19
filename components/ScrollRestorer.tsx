'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Scrolls the window to the top when the pathname changes.
 *
 * Next.js App Router maintains scroll position when a persistent layout
 * remains visible during navigation. This component detects a genuine
 * pathname change (not a hash fragment change, and not a same-path re-render)
 * and scrolls to the top of the page.
 *
 * Hash navigation is intentionally left alone: if the URL gains or loses a
 * hash but the pathname is unchanged, no scroll reset is performed.
 */
export default function ScrollRestorer() {
  const pathname = usePathname();
  const prevPathname = useRef<string | null>(null);

  useEffect(() => {
    const isHome = pathname === '/';

    // On homepage reloads (without a #hash), start cleanly at the hero so
    // GSAP pinned sections and scroll-scrubbed entrances never jump.
    if (prevPathname.current === null) {
      prevPathname.current = pathname;
      if (isHome && !window.location.hash) {
        if ('scrollRestoration' in window.history) {
          window.history.scrollRestoration = 'manual';
        }
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      }
      return;
    }

    // Only scroll when the pathname actually changed.
    if (prevPathname.current === pathname) return;

    prevPathname.current = pathname;

    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = isHome ? 'manual' : 'auto';
    }

    // If the destination URL contains a hash the browser will scroll to that
    // anchor; don't interfere.
    if (window.location.hash) return;

    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);

  return null;
}
