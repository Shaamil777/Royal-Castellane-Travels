/**
 * Staggered inner-image parallax for the public homepage:
 *  - Destinations: vertical ScrollTrigger scrub + Swiper horizontal swipe progress
 *  - About Us: opposing/layered vertical depth between back and front photographs
 *  - Travel Gallery: staggered vertical scrub + interactive horizontal swipe layered
 *    non-destructively over the existing CSS marquee (.gelary-track)
 *
 * Uses CSS custom properties (--rc-px, --rc-py) on dedicated .rc-parallax-layer
 * wrappers so vertical scroll, horizontal swipe, GSAP .reveal, CSS hover, and
 * Swiper slide transforms never overwrite one another.
 */

type GsapLike = {
  matchMedia: () => {
    add: (query: string, cb: () => void | (() => void)) => void;
    revert: () => void;
  };
  fromTo: (target: Element | Element[], fromVars: Record<string, unknown>, toVars: Record<string, unknown>) => unknown;
  set: (target: Element | Element[], vars: Record<string, unknown>) => unknown;
};

type SwiperLike = {
  destroyed?: boolean;
  slides?: ArrayLike<HTMLElement & { progress?: number }>;
  on?: (event: string, handler: (...args: any[]) => void) => void;
  off?: (event: string, handler: (...args: any[]) => void) => void;
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function initStaggeredParallax(
  gsap: GsapLike | undefined,
  ScrollTrigger: unknown,
  destinationSwiper: SwiperLike | null,
): () => void {
  if (typeof window === "undefined" || !gsap || !ScrollTrigger) {
    return () => {};
  }

  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (reducedMotion) {
    return () => {};
  }

  const cleanups: Array<() => void> = [];
  const mm = gsap.matchMedia();

  // 1. Vertical scroll-driven staggered parallax via GSAP ScrollTrigger
  const registerVertical = (
    query: string,
    cfg: {
      destAmp: number;
      aboutBack: number;
      aboutFront: number;
      aboutBackDriftPx: number;
      aboutFrontDriftPx: number;
      galleryAmp: number;
      galleryDriftPx: number;
      scrub: number;
    },
  ) => {
    mm.add(query, () => {
      // A. Homepage Destinations — one-time staggered card entrance (outer card) + intense staggered inner-image parallax
      const destSection = document.getElementById("destinations");
      if (destSection) {
        const cards = Array.from(destSection.querySelectorAll<HTMLElement>(".destination-single-box"));
        if (cards.length) {
          gsap.fromTo(
            cards,
            { y: 46, autoAlpha: 0 },
            {
              y: 0,
              autoAlpha: 1,
              duration: 0.78,
              ease: "power3.out",
              stagger: 0.12,
              clearProps: "transform,opacity,visibility",
              scrollTrigger: {
                trigger: destSection,
                start: "top 82%",
                once: true,
              },
            },
          );
        }

        const layers = Array.from(
          destSection.querySelectorAll<HTMLElement>('[data-parallax-group="destination"]'),
        );
        const multipliers = [1.08, 0.76, 1.16, 0.84, 1.0];
        layers.forEach((layer, idx) => {
          const parsed = Number(layer.dataset.parallaxIndex);
          const slot = Number.isFinite(parsed) ? parsed : idx;
          const mult = multipliers[slot % multipliers.length];
          const amp = Number((cfg.destAmp * mult).toFixed(2));
          // Opposing/staggered phase so adjacent cards glide at visibly different speeds & directions
          const dir = slot % 2 === 0 ? 1 : -0.94;
          const fromY = Number((-amp * dir).toFixed(2));
          const toY = Number((amp * dir).toFixed(2));
          const triggerEl = layer.closest(".destination-single-box") || destSection;
          gsap.fromTo(
            layer,
            { "--rc-py": `${fromY}%` },
            {
              "--rc-py": `${toY}%`,
              ease: "none",
              scrollTrigger: {
                trigger: triggerEl,
                start: "top bottom",
                end: "bottom top",
                scrub: cfg.scrub + (slot % 3) * 0.05,
                invalidateOnRefresh: true,
              },
            },
          );
        });
      }

      // B. Homepage About Us — intense layered photographic depth (opposing back vs front + figure drift)
      const aboutSection = document.querySelector(".about-section-one");
      if (aboutSection) {
        const backLayer = aboutSection.querySelector<HTMLElement>(
          '[data-parallax-group="about"][data-parallax-speed="back"]',
        );
        const frontLayer = aboutSection.querySelector<HTMLElement>(
          '[data-parallax-group="about"][data-parallax-speed="front"]',
        );
        const backFigure = aboutSection.querySelector<HTMLElement>(".rc-about-media__back");
        const frontFigure = aboutSection.querySelector<HTMLElement>(".rc-about-media__front");
        if (backLayer) {
          gsap.fromTo(
            backLayer,
            { "--rc-py": `${-cfg.aboutBack}%` },
            {
              "--rc-py": `${cfg.aboutBack}%`,
              ease: "none",
              scrollTrigger: {
                trigger: aboutSection,
                start: "top bottom",
                end: "bottom top",
                scrub: cfg.scrub + 0.12,
                invalidateOnRefresh: true,
              },
            },
          );
        }
        if (frontLayer) {
          gsap.fromTo(
            frontLayer,
            { "--rc-py": `${cfg.aboutFront}%` },
            {
              "--rc-py": `${-cfg.aboutFront}%`,
              ease: "none",
              scrollTrigger: {
                trigger: aboutSection,
                start: "top bottom",
                end: "bottom top",
                scrub: cfg.scrub,
                invalidateOnRefresh: true,
              },
            },
          );
        }
        if (backFigure && cfg.aboutBackDriftPx > 0) {
          gsap.fromTo(
            backFigure,
            { y: -cfg.aboutBackDriftPx },
            {
              y: cfg.aboutBackDriftPx,
              ease: "none",
              scrollTrigger: {
                trigger: aboutSection,
                start: "top bottom",
                end: "bottom top",
                scrub: cfg.scrub + 0.14,
                invalidateOnRefresh: true,
              },
            },
          );
        }
        if (frontFigure && cfg.aboutFrontDriftPx > 0) {
          gsap.fromTo(
            frontFigure,
            { y: cfg.aboutFrontDriftPx },
            {
              y: -cfg.aboutFrontDriftPx,
              ease: "none",
              scrollTrigger: {
                trigger: aboutSection,
                start: "top bottom",
                end: "bottom top",
                scrub: cfg.scrub + 0.06,
                invalidateOnRefresh: true,
              },
            },
          );
        }
      }

      // C. Travel Gallery — intense 4-lane staggered vertical parallax layered over the running marquee
      const gallerySection = document.querySelector(".photography-sectoin");
      if (gallerySection) {
        const layers = Array.from(
          gallerySection.querySelectorAll<HTMLElement>('[data-parallax-group="gallery"]'),
        );
        const laneSpecs = [
          { mult: 1.08, dir: 1, scrubOffset: 0 },
          { mult: 0.92, dir: -1, scrubOffset: 0.08 },
          { mult: 0.78, dir: 1, scrubOffset: 0.14 },
          { mult: 1.04, dir: -1, scrubOffset: 0.05 },
        ];
        const laneGroups: HTMLElement[][] = [[], [], [], []];
        const evenThumbs: HTMLElement[] = [];
        const oddThumbs: HTMLElement[] = [];
        layers.forEach((layer, idx) => {
          const parsed = Number(layer.dataset.parallaxIndex);
          const slot = Number.isFinite(parsed) ? parsed : idx;
          laneGroups[slot % laneSpecs.length].push(layer);
          const thumb = layer.closest<HTMLElement>(".galary-thumb");
          if (thumb) {
            if (slot % 2 === 0) evenThumbs.push(thumb);
            else oddThumbs.push(thumb);
          }
        });
        laneGroups.forEach((group, laneIdx) => {
          if (!group.length) return;
          const spec = laneSpecs[laneIdx];
          const amp = Number((cfg.galleryAmp * spec.mult).toFixed(2));
          gsap.fromTo(
            group,
            { "--rc-py": `${(-amp * spec.dir).toFixed(2)}%` },
            {
              "--rc-py": `${(amp * spec.dir).toFixed(2)}%`,
              ease: "none",
              scrollTrigger: {
                trigger: gallerySection,
                start: "top bottom",
                end: "bottom top",
                scrub: cfg.scrub + spec.scrubOffset,
                invalidateOnRefresh: true,
              },
            },
          );
        });
        if (cfg.galleryDriftPx > 0) {
          if (evenThumbs.length) {
            gsap.fromTo(
              evenThumbs,
              { y: cfg.galleryDriftPx },
              {
                y: -cfg.galleryDriftPx,
                ease: "none",
                scrollTrigger: {
                  trigger: gallerySection,
                  start: "top bottom",
                  end: "bottom top",
                  scrub: cfg.scrub + 0.06,
                  invalidateOnRefresh: true,
                },
              },
            );
          }
          if (oddThumbs.length) {
            gsap.fromTo(
              oddThumbs,
              { y: -cfg.galleryDriftPx },
              {
                y: cfg.galleryDriftPx,
                ease: "none",
                scrollTrigger: {
                  trigger: gallerySection,
                  start: "top bottom",
                  end: "bottom top",
                  scrub: cfg.scrub + 0.12,
                  invalidateOnRefresh: true,
                },
              },
            );
          }
        }
      }
    });
  };

  // Calibrated responsive amplitudes inside the overscan bleed (--rc-ps: 1.50 desktop, 1.44 tablet, 1.38 mobile)
  registerVertical("(min-width: 1200px) and (prefers-reduced-motion: no-preference)", {
    destAmp: 20.0,
    aboutBack: 19.0,
    aboutFront: 22.0,
    aboutBackDriftPx: 24,
    aboutFrontDriftPx: 42,
    galleryAmp: 20.0,
    galleryDriftPx: 16,
    scrub: 0.32,
  });
  registerVertical("(min-width: 768px) and (max-width: 1199px) and (prefers-reduced-motion: no-preference)", {
    destAmp: 16.5,
    aboutBack: 15.5,
    aboutFront: 18.0,
    aboutBackDriftPx: 14,
    aboutFrontDriftPx: 26,
    galleryAmp: 16.0,
    galleryDriftPx: 10,
    scrub: 0.28,
  });
  registerVertical("(max-width: 767px) and (prefers-reduced-motion: no-preference)", {
    destAmp: 13.5,
    aboutBack: 12.5,
    aboutFront: 15.0,
    aboutBackDriftPx: 0,
    aboutFrontDriftPx: 0,
    galleryAmp: 13.0,
    galleryDriftPx: 0,
    scrub: 0.24,
  });

  cleanups.push(() => mm.revert());

  // 2. Horizontal swipe parallax on the Destination Swiper (reuses existing Swiper instance)
  if (destinationSwiper && !destinationSwiper.destroyed && destinationSwiper.on && destinationSwiper.off) {
    const getHorizAmp = () => (window.innerWidth >= 1200 ? 18.0 : window.innerWidth >= 768 ? 15.0 : 12.5);

    const onProgress = () => {
      if (destinationSwiper.destroyed || !destinationSwiper.slides) return;
      const amp = getHorizAmp();
      const slides = destinationSwiper.slides;
      for (let i = 0; i < slides.length; i++) {
        const slide = slides[i];
        const layer = slide.querySelector<HTMLElement>('[data-parallax-group="destination"]');
        if (!layer) continue;
        const progress = typeof slide.progress === "number" && Number.isFinite(slide.progress) ? slide.progress : 0;
        const stagger = i % 2 === 0 ? 1.0 : 0.78;
        const offset = clamp(progress, -1.15, 1.15) * -amp * stagger;
        layer.style.setProperty("--rc-px", `${offset.toFixed(2)}%`);
      }
    };

    const onSetTransition = (_swiper: unknown, duration: number) => {
      if (destinationSwiper.destroyed || !destinationSwiper.slides) return;
      const slides = destinationSwiper.slides;
      const ms = typeof duration === "number" && duration > 0 ? duration : 0;
      for (let i = 0; i < slides.length; i++) {
        const layer = slides[i].querySelector<HTMLElement>('[data-parallax-group="destination"]');
        if (!layer) continue;
        layer.style.setProperty("--rc-px-dur", `${ms}ms`);
      }
    };

    destinationSwiper.on("progress", onProgress);
    destinationSwiper.on("setTransition", onSetTransition);
    onProgress();

    cleanups.push(() => {
      if (!destinationSwiper.destroyed) {
        destinationSwiper.off?.("progress", onProgress);
        destinationSwiper.off?.("setTransition", onSetTransition);
      }
    });
  }

  // 3. Interactive horizontal swipe parallax on Travel Gallery (preserves .gelary-track CSS marquee)
  const marquee = document.querySelector<HTMLElement>(".gallery-marquee");
  if (marquee) {
    const galleryLayers = Array.from(marquee.querySelectorAll<HTMLElement>('[data-parallax-group="gallery"]'));
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let lockedAxis: "x" | "y" | null = null;
    let pointerId: number | null = null;

    const applyGalleryShift = (normDelta: number, durationMs: number) => {
      const maxAmp = window.innerWidth >= 1200 ? 16.0 : window.innerWidth >= 768 ? 13.5 : 11.0;
      for (let i = 0; i < galleryLayers.length; i++) {
        const layer = galleryLayers[i];
        const slot = Number(layer.dataset.parallaxIndex) || i;
        const stagger = slot % 2 === 0 ? 1.0 : 0.72;
        const shift = clamp(normDelta, -1, 1) * maxAmp * stagger;
        layer.style.setProperty("--rc-px-dur", `${durationMs}ms`);
        layer.style.setProperty("--rc-px", `${shift.toFixed(2)}%`);
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 && event.pointerType === "mouse") return;
      dragging = true;
      lockedAxis = null;
      startX = event.clientX;
      startY = event.clientY;
      pointerId = event.pointerId;
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!dragging || event.pointerId !== pointerId) return;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      if (!lockedAxis) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        lockedAxis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
      }
      if (lockedAxis !== "x") return;
      const norm = clamp(dx / Math.max(180, window.innerWidth * 0.35), -1, 1);
      applyGalleryShift(norm, 0);
    };

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      lockedAxis = null;
      pointerId = null;
      applyGalleryShift(0, 520);
    };

    marquee.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", endDrag, { passive: true });
    window.addEventListener("pointercancel", endDrag, { passive: true });

    cleanups.push(() => {
      marquee.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
      for (const layer of galleryLayers) {
        layer.style.removeProperty("--rc-px");
        layer.style.removeProperty("--rc-px-dur");
      }
    });
  }

  return () => {
    for (const fn of cleanups) {
      try {
        fn();
      } catch {
        // ignore cleanup errors during unmount
      }
    }
  };
}
