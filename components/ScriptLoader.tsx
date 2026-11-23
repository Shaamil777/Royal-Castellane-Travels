'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

const scripts = [
  '/assets/js/jquery.js',
  '/assets/js/bootstrap.min.js',
  '/assets/js/waypoints.js',
  '/assets/js/jquery.counterup.min.js',
  '/assets/js/jquery.magnific-popup.min.js',
  '/assets/js/parallaxie.js',
  '/assets/js/gsap.min.js',
  '/assets/js/ScrollToPlugin.min.js',
  '/assets/js/ScrollTrigger.min.js',
  '/assets/js/SplitText.min.js',
  '/assets/js/hover.js',
  '/assets/js/three.min.js',
  '/assets/js/wow.js',
  '/assets/js/jquery.meanmenu.js',
  '/assets/js/jquery.scrollUp.js',
  '/assets/js/jquery.barfiller.js',
  '/assets/js/animation-text.js',
  '/assets/js/swiper-bundle.min.js',
  '/assets/js/main.js',
];

export default function ScriptLoader() {
  const pathname = usePathname();

  useEffect(() => {
    let isCancelled = false;

    const loadSequential = async () => {
      for (const src of scripts) {
        if (isCancelled) break;
        const existing = document.querySelector(`script[src="${src}"]`);
        if (!existing) {
          await new Promise<void>((resolve) => {
            const script = document.createElement('script');
            script.src = src;
            script.async = false;
            script.onload = () => resolve();
            script.onerror = () => resolve();
            document.body.appendChild(script);
          });
        }
      }

      if (typeof window !== 'undefined') {
        const w = window as any;
        if (w.WOW) {
          try {
            new w.WOW().init();
          } catch {
            // ignore
          }
        }
        if (w.ScrollTrigger) {
          try {
            w.ScrollTrigger.refresh();
          } catch {
            // ignore
          }
        }
      }
    };

    loadSequential();

    return () => {
      isCancelled = true;
    };
  }, [pathname]);

  return null;
}
