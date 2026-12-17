'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { initStaggeredParallax } from '@/lib/staggered-parallax';
import { initSiteScrollAnimations } from '@/lib/scroll-animations';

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
    let cleanupParallax: (() => void) | undefined;
    let cleanupScrollAnimations: (() => void) | undefined;

    const loadSequential = async () => {
      for (const src of scripts) {
        if (isCancelled) break;
        const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
        if (!existing) {
          await new Promise<void>((resolve) => {
            const script = document.createElement('script');
            script.src = src;
            script.async = false;
            script.onload = () => {
              script.dataset.rcLoaded = 'true';
              resolve();
            };
            script.onerror = () => {
              script.dataset.rcLoaded = 'error';
              resolve();
            };
            document.body.appendChild(script);
          });
        } else if (existing.dataset.rcLoaded !== 'true' && existing.dataset.rcLoaded !== 'error') {
          await new Promise<void>((resolve) => {
            const done = () => resolve();
            existing.addEventListener('load', done, { once: true });
            existing.addEventListener('error', done, { once: true });
          });
        }
      }

      if (isCancelled) return;

      if (typeof window !== 'undefined') {
        const w = window as any;

        // ScriptLoader is the single owner of .destination__swiper initialization
        // and cleanup across initial load and client-side navigations.
        const swiperEl = document.querySelector('.destination__swiper') as (HTMLElement & { swiper?: any }) | null;
        if (swiperEl && w.Swiper) {
          if (swiperRef.current && !swiperRef.current.destroyed) {
            swiperRef.current.destroy(true, true);
          }
          if (swiperEl.swiper && !swiperEl.swiper.destroyed) {
            swiperEl.swiper.destroy(true, true);
          }
          swiperRef.current = null;

          const isHome = Boolean(document.querySelector('.agency-home-hero'));
          const breakpoints = isHome
            ? {
                1920: { slidesPerView: 3.35, spaceBetween: 28 },
                1400: { slidesPerView: 3.35, spaceBetween: 28 },
                1200: { slidesPerView: 3.2, spaceBetween: 24 },
                992:  { slidesPerView: 2.5, spaceBetween: 22 },
                768:  { slidesPerView: 2.1, spaceBetween: 18 },
                576:  { slidesPerView: 1.25, spaceBetween: 16 },
                0:    { slidesPerView: 1.2, spaceBetween: 14 },
              }
            : {
                1920: { slidesPerView: 4, spaceBetween: 30 },
                1400: { slidesPerView: 4, spaceBetween: 30 },
                1200: { slidesPerView: 4, spaceBetween: 30 },
                992:  { slidesPerView: 3, spaceBetween: 24 },
                768:  { slidesPerView: 2, spaceBetween: 20 },
                576:  { slidesPerView: 1, spaceBetween: 16 },
                0:    { slidesPerView: 1, spaceBetween: 16 },
              };
          const slidesPerGroup = 1;
          const maxSlidesPerView = Math.max(
            3,
            ...Object.values(breakpoints).map((bp) => bp.slidesPerView),
          );
          const slideCount = swiperEl.querySelectorAll('.swiper-wrapper > .swiper-slide').length;
          // On the homepage, horizontal motion is scrubbed by GSAP ScrollTrigger (loop: false
          // keeps minTranslate/maxTranslate stable without loopFix jumps).
          const canLoop = !isHome && slideCount >= maxSlidesPerView + slidesPerGroup;

          swiperRef.current = new w.Swiper(swiperEl, {
            speed: 750,
            slidesPerView: isHome ? 3.2 : 3,
            slidesPerGroup,
            spaceBetween: 28,
            loop: canLoop,
            watchOverflow: true,
            watchSlidesProgress: true,
            autoplay: false,
            allowTouchMove: true,
            simulateTouch: true,
            grabCursor: true,
            threshold: 6,
            touchAngle: 45,
            shortSwipes: true,
            longSwipesRatio: 0.25,
            preventClicks: true,
            preventClicksPropagation: true,
            mousewheel: isHome
              ? false
              : {
                  forceToAxis: true,
                  releaseOnEdges: true,
                  sensitivity: 1,
                },
            // Do not enable MutationObserver (observer / observeParents / observeSlideChildren):
            // GSAP .reveal and WOW fadeInUp animate inline styles inside slides during scroll,
            // which would otherwise trigger repeated swiper.update() / loopFix() calls.
            breakpoints,
            ...(isHome
              ? {}
              : { navigation: { nextEl: '.slider-prev', prevEl: '.slider-next' } }),
          });
          // Force a remeasure after the browser has had a chance to complete layout.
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
        if (w.gsap && w.ScrollTrigger) {
          try {
            w.gsap.registerPlugin(w.ScrollTrigger);
            cleanupParallax = initStaggeredParallax(w.gsap, w.ScrollTrigger, swiperRef.current);
            cleanupScrollAnimations = initSiteScrollAnimations(w.gsap, w.ScrollTrigger, swiperRef.current);
          } catch {
            // ignore
          }
        }
        if (w.ScrollTrigger) {
          try {
            w.ScrollTrigger.refresh();
            requestAnimationFrame(() => {
              if (!isCancelled) {
                try {
                  w.ScrollTrigger.refresh();
                } catch {
                  // ignore
                }
              }
            });
          } catch {
            // ignore
          }
        }
      }
    };

    loadSequential();

    return () => {
      isCancelled = true;
      cleanupScrollAnimations?.();
      cleanupParallax?.();
      cleanupTestimonialScroll?.();
      if (swiperRef.current && !swiperRef.current.destroyed) {
        swiperRef.current.destroy(true, true);
      }
      swiperRef.current = null;
    };
  }, [pathname]);

  return null;
}
