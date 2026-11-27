'use client';

import { useEffect, useRef } from 'react';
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
  const swiperRef = useRef<any>(null);

  useEffect(() => {
    let isCancelled = false;
    let cleanupTestimonialScroll: (() => void) | undefined;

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

      if (isCancelled) return;

      if (typeof window !== 'undefined') {
        const w = window as any;

        // Reinitialise the destination carousel on every navigation to a page
        // that contains it. The script-tag guard above means main.js is only
        // evaluated once (first visit), so its one-time Swiper constructor call
        // leaves the carousel broken on subsequent client-side navigations.
        // We destroy the stale instance (if any) and create a fresh one here.
        const swiperEl = document.querySelector('.destination__swiper');
        if (swiperEl && w.Swiper) {
          swiperRef.current?.destroy(true, true);
          const isHome = document.querySelector('.agency-home-hero');
          const arrowNav = isHome
            ? { nextEl: '.slider-next', prevEl: '.slider-prev' }
            : { nextEl: '.slider-prev', prevEl: '.slider-next' };
          swiperRef.current = new w.Swiper('.destination__swiper', {
            speed: 800,
            slidesPerView: 3,
            spaceBetween: 30,
            loop: true,
            autoplay: false,
            touchStartPreventDefault: false,
            simulateTouch: true,
            // Auto-update when the DOM or container dimensions change.
            // Catches the case where Swiper initialises before layout settles
            // (common on first mobile load after main.js runs and ScriptLoader
            // immediately destroys+recreates the instance).
            observer: true,
            observeParents: true,
            observeSlideChildren: true,
            breakpoints: {
              1920: { slidesPerView: 4 },
              1400: { slidesPerView: 4 },
              1200: { slidesPerView: 4 },
              992:  { slidesPerView: 3 },
              768:  { slidesPerView: 2 },
              576:  { slidesPerView: 1 },
              0:    { slidesPerView: 1 },
            },
            navigation: arrowNav,
          });
          // Force a remeasure after the browser has had a chance to complete
          // layout. Without this, Swiper may capture a zero or stale container
          // width when the instance is created synchronously right after destroy.
          const sw = swiperRef.current;
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              if (!isCancelled && sw && !sw.destroyed) {
                sw.update();
              }
            });
          });
        }

        let wow;
        if (w.WOW) {
          try {
            wow = new w.WOW();
            wow.init();
          } catch {
            // ignore
          }
        }
        const testimonial = document.querySelector('.testimonial-sectoin.tp-panel-pin-area');
        if (testimonial && w.initTestimonialScroll) {
          await document.fonts.ready;
          if (isCancelled) return;
          cleanupTestimonialScroll = w.initTestimonialScroll(testimonial, wow);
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
      cleanupTestimonialScroll?.();
      swiperRef.current?.destroy(true, true);
      swiperRef.current = null;
    };
  }, [pathname]);

  return null;
}
