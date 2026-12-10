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
      galleryAmp: number;
      scrub: number;
    },
  ) => {
    mm.add(query, () => {
      // A. Homepage Destinations — continuous staggered vertical scroll parallax strictly on inner .rc-parallax-layer
      //    (outer .destination-single-box stays completely stationary)
      const destSection = document.getElementById("destinations");
      if (destSection) {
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

      // B. Homepage About Us — layered opposing scroll parallax strictly on inner image layers
      const aboutSection = document.querySelector(".about-section-one");
      if (aboutSection) {
        const backLayer = aboutSection.querySelector<HTMLElement>(
          '[data-parallax-group="about"][data-parallax-speed="back"]',
        );
        const frontLayer = aboutSection.querySelector<HTMLElement>(
          '[data-parallax-group="about"][data-parallax-speed="front"]',
        );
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
      }

      // C. Travel Gallery — 4-lane staggered inner-image vertical parallax only (outer .galary-thumb stays perfectly aligned)
      const gallerySection = document.querySelector(".photography-sectoin");
      if (gallerySection) {
        const galleryTrigger = gallerySection.querySelector(".gallery-marquee") || gallerySection;
        const layers = Array.from(
          gallerySection.querySelectorAll<HTMLElement>('[data-parallax-group="gallery"]'),
        );
        const laneSpecs = [
          { mult: 1.08, dir: 1, scrubOffset: 0 },
          { mult: 0.92, dir: -1, scrubOffset: 0.06 },
          { mult: 0.78, dir: 1, scrubOffset: 0.1 },
          { mult: 1.04, dir: -1, scrubOffset: 0.04 },
        ];
        const laneGroups: HTMLElement[][] = [[], [], [], []];
        layers.forEach((layer, idx) => {
          const parsed = Number(layer.dataset.parallaxIndex);
          const slot = Number.isFinite(parsed) ? parsed : idx;
          laneGroups[slot % laneSpecs.length].push(layer);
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
                trigger: galleryTrigger,
                start: "top bottom",
                end: "bottom top",
                scrub: cfg.scrub + spec.scrubOffset,
                invalidateOnRefresh: true,
              },
            },
          );
        });
      }
    });
  };

  // Calibrated responsive amplitudes inside the overscan bleed (--rc-ps: 1.50 desktop, 1.44 tablet/mobile)
  registerVertical("(min-width: 1200px) and (prefers-reduced-motion: no-preference)", {
    destAmp: 20.0,
    aboutBack: 21.0,
    aboutFront: 22.0,
    galleryAmp: 20.0,
    scrub: 0.22,
  });
  registerVertical("(min-width: 768px) and (max-width: 1199px) and (prefers-reduced-motion: no-preference)", {
    destAmp: 17.5,
    aboutBack: 17.5,
    aboutFront: 19.5,
    galleryAmp: 17.0,
    scrub: 0.2,
  });
  registerVertical("(max-width: 767px) and (prefers-reduced-motion: no-preference)", {
    destAmp: 16.5,
    aboutBack: 15.5,
    aboutFront: 18.0,
    galleryAmp: 16.0,
    scrub: 0.18,
  });

  cleanups.push(() => mm.revert());

  // Recalibrate ScrollTrigger safely: Bootstrap 5 sets `:root { scroll-behavior: smooth; }`,
  // which causes ScrollTrigger 3.12.5's synchronous scrollTo(0, 0) during refresh() to animate
  // asynchronously and compute negative start/end offsets after a browser reload while scrolled.
  // Force instant scroll-behavior during refreshInit -> refresh and re-measure on load/images/orientation.
  const st = ScrollTrigger as {
    refresh?: (safe?: boolean) => void;
    addEventListener?: (event: string, cb: () => void) => void;
    removeEventListener?: (event: string, cb: () => void) => void;
  };
  if (typeof st?.refresh === "function") {
    let savedScrollBehavior: string | null = null;
    const onRefreshInit = () => {
      savedScrollBehavior = document.documentElement.style.scrollBehavior;
      document.documentElement.style.scrollBehavior = "auto";
    };
    const onRefreshDone = () => {
      if (savedScrollBehavior !== null) {
        document.documentElement.style.scrollBehavior = savedScrollBehavior;
        savedScrollBehavior = null;
      }
    };
    st.addEventListener?.("refreshInit", onRefreshInit);
    st.addEventListener?.("refresh", onRefreshDone);
    cleanups.push(() => {
      st.removeEventListener?.("refreshInit", onRefreshInit);
      st.removeEventListener?.("refresh", onRefreshDone);
      onRefreshDone();
    });

    let refreshQueued = false;
    const queueRefresh = () => {
      if (refreshQueued) return;
      refreshQueued = true;
      window.requestAnimationFrame(() => {
        refreshQueued = false;
        st.refresh?.();
      });
    };

    const onOrientationChange = () => {
      window.setTimeout(() => st.refresh?.(), 120);
    };
    window.addEventListener("orientationchange", onOrientationChange, { passive: true });
    cleanups.push(() => window.removeEventListener("orientationchange", onOrientationChange));

    if (document.readyState !== "complete") {
      window.addEventListener("load", queueRefresh, { once: true });
      cleanups.push(() => window.removeEventListener("load", queueRefresh));
    }

    const trackedImages = Array.from(
      document.querySelectorAll<HTMLImageElement>(
        "#destinations img, .about-section-one img, .photography-sectoin img",
      ),
    ).filter((img) => !img.complete);
    for (const img of trackedImages) {
      img.addEventListener("load", queueRefresh, { once: true });
    }
    cleanups.push(() => {
      for (const img of trackedImages) {
        img.removeEventListener("load", queueRefresh);
      }
    });
  }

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

    const onTransitionEnd = () => {
      onSetTransition(destinationSwiper, 0);
    };

    destinationSwiper.on("progress", onProgress);
    destinationSwiper.on("sliderMove", onProgress);
    destinationSwiper.on("slideChangeTransitionStart", onProgress);
    destinationSwiper.on("setTransition", onSetTransition);
    destinationSwiper.on("transitionEnd", onTransitionEnd);
    onProgress();

    cleanups.push(() => {
      if (!destinationSwiper.destroyed) {
        destinationSwiper.off?.("progress", onProgress);
        destinationSwiper.off?.("sliderMove", onProgress);
        destinationSwiper.off?.("slideChangeTransitionStart", onProgress);
        destinationSwiper.off?.("setTransition", onSetTransition);
        destinationSwiper.off?.("transitionEnd", onTransitionEnd);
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

    let dragResetTimer: number | null = null;
    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      lockedAxis = null;
      pointerId = null;
      applyGalleryShift(0, 520);
      if (dragResetTimer !== null) window.clearTimeout(dragResetTimer);
      dragResetTimer = window.setTimeout(() => {
        dragResetTimer = null;
        for (const layer of galleryLayers) {
          layer.style.setProperty("--rc-px-dur", "0ms");
        }
      }, 540);
    };

    marquee.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", endDrag, { passive: true });
    window.addEventListener("pointercancel", endDrag, { passive: true });

    cleanups.push(() => {
      if (dragResetTimer !== null) window.clearTimeout(dragResetTimer);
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

  // 4. Homepage-only pointer-responsive hover parallax (Destinations, Homepage Blog, Travel Gallery)
  //    Strictly gated to hover-capable fine-pointer devices and non-reduced-motion.
  const hasFineHover = window.matchMedia?.("(hover: hover) and (pointer: fine)").matches;
  const isHomepage = Boolean(document.querySelector(".agency-home-hero"));
  if (hasFineHover && isHomepage) {
    type HoverEntry = {
      card: HTMLElement;
      img: HTMLElement;
      maxShift: number;
      hoverScale: number;
      isGallery: boolean;
      tx: number;
      ty: number;
      ts: number;
      cx: number;
      cy: number;
      cs: number;
    };

    const entries: HoverEntry[] = [];
    const addCards = (selector: string, imgSelector: string, maxShift: number, hoverScale: number, isGallery: boolean) => {
      const cards = Array.from(document.querySelectorAll<HTMLElement>(selector));
      for (const card of cards) {
        const img = card.querySelector<HTMLElement>(imgSelector);
        if (!img) continue;
        entries.push({
          card,
          img,
          maxShift,
          hoverScale,
          isGallery,
          tx: 0,
          ty: 0,
          ts: 1,
          cx: 0,
          cy: 0,
          cs: 1,
        });
      }
    };

    addCards("#destinations .destination-single-box", ".destination-thumb img", 11, 1.045, false);
    addCards(".latest-blog-section .single-blog-box, .latest-blog-section .blog-single-box", ".blog-thumb img", 10, 1.045, false);
    addCards(".photography-sectoin .galary-thumb", "img", 10, 1.05, true);

    if (entries.length > 0) {
      const activeSet = new Set<HoverEntry>();
      let rafId: number | null = null;
      let galleryResumeTimer: number | null = null;
      let activeGalleryCards = 0;

      const setGalleryPaused = (paused: boolean) => {
        if (!marquee) return;
        if (paused) {
          if (galleryResumeTimer !== null) {
            window.clearTimeout(galleryResumeTimer);
            galleryResumeTimer = null;
          }
          marquee.dataset.galleryPaused = "true";
        } else {
          if (galleryResumeTimer !== null) window.clearTimeout(galleryResumeTimer);
          galleryResumeTimer = window.setTimeout(() => {
            galleryResumeTimer = null;
            if (activeGalleryCards <= 0 && marquee) {
              delete marquee.dataset.galleryPaused;
            }
          }, 140);
        }
      };

      const step = () => {
        rafId = null;
        let stillMoving = false;
        const lerp = 0.14;
        for (const entry of Array.from(activeSet)) {
          entry.cx += (entry.tx - entry.cx) * lerp;
          entry.cy += (entry.ty - entry.cy) * lerp;
          entry.cs += (entry.ts - entry.cs) * lerp;

          const done =
            Math.abs(entry.tx - entry.cx) < 0.08 &&
            Math.abs(entry.ty - entry.cy) < 0.08 &&
            Math.abs(entry.ts - entry.cs) < 0.0008;

          if (done) {
            entry.cx = entry.tx;
            entry.cy = entry.ty;
            entry.cs = entry.ts;
            if (entry.tx === 0 && entry.ty === 0 && entry.ts === 1) {
              entry.img.style.removeProperty("--rc-hx");
              entry.img.style.removeProperty("--rc-hy");
              entry.img.style.removeProperty("--rc-hs");
              activeSet.delete(entry);
              continue;
            }
            activeSet.delete(entry);
          } else {
            stillMoving = true;
          }

          entry.img.style.setProperty("--rc-hx", `${entry.cx.toFixed(2)}px`);
          entry.img.style.setProperty("--rc-hy", `${entry.cy.toFixed(2)}px`);
          entry.img.style.setProperty("--rc-hs", entry.cs.toFixed(4));
        }

        if (stillMoving && activeSet.size > 0) {
          rafId = window.requestAnimationFrame(step);
        }
      };

      const schedule = (entry: HoverEntry) => {
        activeSet.add(entry);
        if (rafId === null) {
          rafId = window.requestAnimationFrame(step);
        }
      };

      const listenerCleanups: Array<() => void> = [];
      for (const entry of entries) {
        let hovered = false;

        const updateFromEvent = (event: PointerEvent) => {
          const rect = entry.card.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) return;
          const nx = clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
          const ny = clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
          // Subtle opposing movement creates a restrained luxury depth effect
          entry.tx = -nx * entry.maxShift;
          entry.ty = -ny * entry.maxShift;
          entry.ts = entry.hoverScale;
          schedule(entry);
        };

        const onEnter = (event: PointerEvent) => {
          if (event.pointerType === "touch") return;
          if (!hovered) {
            hovered = true;
            entry.card.dataset.hoverActive = "true";
            if (entry.isGallery) {
              activeGalleryCards += 1;
              setGalleryPaused(true);
            }
          }
          updateFromEvent(event);
        };

        const onMove = (event: PointerEvent) => {
          if (event.pointerType === "touch") return;
          if (!hovered) {
            hovered = true;
            entry.card.dataset.hoverActive = "true";
            if (entry.isGallery) {
              activeGalleryCards += 1;
              setGalleryPaused(true);
            }
          }
          updateFromEvent(event);
        };

        const onLeave = (event: PointerEvent) => {
          if (event.pointerType === "touch") return;
          if (hovered) {
            hovered = false;
            delete entry.card.dataset.hoverActive;
            if (entry.isGallery) {
              activeGalleryCards = Math.max(0, activeGalleryCards - 1);
              if (activeGalleryCards === 0) setGalleryPaused(false);
            }
          }
          entry.tx = 0;
          entry.ty = 0;
          entry.ts = 1;
          schedule(entry);
        };

        entry.card.addEventListener("pointerenter", onEnter, { passive: true });
        entry.card.addEventListener("pointermove", onMove, { passive: true });
        entry.card.addEventListener("pointerleave", onLeave, { passive: true });
        entry.card.addEventListener("pointercancel", onLeave, { passive: true });

        listenerCleanups.push(() => {
          entry.card.removeEventListener("pointerenter", onEnter);
          entry.card.removeEventListener("pointermove", onMove);
          entry.card.removeEventListener("pointerleave", onLeave);
          entry.card.removeEventListener("pointercancel", onLeave);
          delete entry.card.dataset.hoverActive;
          entry.img.style.removeProperty("--rc-hx");
          entry.img.style.removeProperty("--rc-hy");
          entry.img.style.removeProperty("--rc-hs");
        });
      }

      cleanups.push(() => {
        if (rafId !== null) window.cancelAnimationFrame(rafId);
        if (galleryResumeTimer !== null) window.clearTimeout(galleryResumeTimer);
        if (marquee) delete marquee.dataset.galleryPaused;
        for (const fn of listenerCleanups) fn();
      });
    }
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
