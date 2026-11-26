'use client';

import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

/**
 * Fades a block up once, the first time it scrolls into view. Content is fully visible without
 * JavaScript, with reduced motion, and when it is already on screen at load: the block is only
 * hidden after hydration, and only if it starts below the fold.
 */
export default function RevealOnView({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || !('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (element.getBoundingClientRect().top < window.innerHeight * 0.92) return;

    element.setAttribute('data-reveal', 'armed');
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        element.setAttribute('data-reveal', 'in');
        observer.disconnect();
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
