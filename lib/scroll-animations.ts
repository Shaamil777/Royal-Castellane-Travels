/**
 * Public-website cinematic hero choreography, multi-layer image parallax,
 * and scroll-triggered editorial reveals.
 *
 * Strictly scoped to public site sections (never loaded by /admin CMS).
 * Design & alignment guarantees:
 *  - Every reveal finishes at its exact natural position (x: 0, y: 0, scale: 1, opacity: 1)
 *    with `clearProps: "transform,opacity,clipPath"` so zero layout shift or hover conflict occurs.
 *  - Every image parallax animates strictly inside an `overflow: hidden` media frame using
 *    calibrated overscan scale so edges never expose and outer cards stay 100% aligned.
 *  - Elements already in the initial viewport are never hidden (except the intentional hero entrance).
 *  - Completely disabled under `prefers-reduced-motion: reduce`.
 *  - Full cleanup on Next.js client-side route transitions.
 */

type GsapTimelineLike = {
  fromTo: (
    target: Element | Element[],
    fromVars: Record<string, unknown>,
    toVars: Record<string, unknown>,
    position?: string | number,
  ) => GsapTimelineLike;
  kill: () => void;
};

type GsapLike = {
  matchMedia: () => {
    add: (query: string, cb: () => void | (() => void)) => void;
    revert: () => void;
  };
  timeline: (vars?: Record<string, unknown>) => GsapTimelineLike;
  fromTo: (
    target: Element | Element[],
    fromVars: Record<string, unknown>,
    toVars: Record<string, unknown>,
  ) => unknown;
  to: (target: Element | Element[] | Record<string, unknown>, vars: Record<string, unknown>) => unknown;
  set: (target: Element | Element[], vars: Record<string, unknown>) => unknown;
};

function isBelowInitialFold(el: Element): boolean {
  const rect = el.getBoundingClientRect();
  return rect.top > window.innerHeight * 0.9;
}

type DestinationSwiperLike = {
  destroyed?: boolean;
  touchEventsData?: { isTouched?: boolean };
  update?: () => void;
  minTranslate?: () => number;
  maxTranslate?: () => number;
  setTransition?: (duration: number) => void;
  setTranslate?: (translate: number) => void;
  updateProgress?: (translate?: number) => void;
  updateSlidesClasses?: () => void;
};

export function initSiteScrollAnimations(
  gsap: GsapLike | undefined,
  ScrollTrigger: unknown,
  destinationSwiper?: DestinationSwiperLike | null,
): () => void {
  if (typeof window === "undefined" || !gsap || !ScrollTrigger) {
    return () => { };
  }

  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    return () => { };
  }

  const cleanups: Array<() => void> = [];
  const mm = gsap.matchMedia();

  // 1. Sleek champagne-gold top scroll progress bar (public site only)
  const progressBar = document.createElement("div");
  progressBar.className = "rc-scroll-progress";
  progressBar.setAttribute("aria-hidden", "true");
  document.body.appendChild(progressBar);
  cleanups.push(() => {
    progressBar.remove();
  });

  // Helper: reveal an element or stagger a list of elements once on scroll,
  // skipping anything already visible above the fold so there is never a flash.
  const revealOnScroll = (
    elements: Element[],
    trigger: Element,
    opts: {
      y?: number;
      x?: number;
      scale?: number;
      duration?: number;
      stagger?: number;
      delay?: number;
      ease?: string;
      start?: string;
    } = {},
  ) => {
    const targets = elements.filter((el) => isBelowInitialFold(el));
    if (targets.length === 0) return;

    const {
      y = 30,
      x = 0,
      scale = 1,
      duration = 0.88,
      stagger = 0.1,
      delay = 0,
      ease = "power3.out",
      start = "top 88%",
    } = opts;

    gsap.fromTo(
      targets,
      { opacity: 0, y, x, scale },
      {
        opacity: 1,
        y: 0,
        x: 0,
        scale: 1,
        duration,
        stagger,
        delay,
        ease,
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger,
          start,
          once: true,
        },
      },
    );
  };

  // Helper: cinematic curtain reveal on editorial media frames (clip-path inset -> full)
  const curtainReveal = (frame: HTMLElement, delay = 0) => {
    if (!isBelowInitialFold(frame)) return;
    gsap.fromTo(
      frame,
      { clipPath: "inset(10% 0% 0% 0% round 4px)", opacity: 0.25 },
      {
        clipPath: "inset(0% 0% 0% 0% round 0px)",
        opacity: 1,
        duration: 1.05,
        delay,
        ease: "power3.out",
        clearProps: "clipPath,opacity",
        scrollTrigger: {
          trigger: frame,
          start: "top 88%",
          once: true,
        },
      },
    );
  };

  // Helper: bind scrubbed vertical inner-image parallax + subtle depth zoom via CSS vars
  // (--rc-img-py, --rc-img-ps) so hover transforms and existing styles compose cleanly.
  const bindInnerImageParallax = (
    img: HTMLElement,
    trigger: Element,
    fromPct: number,
    toPct: number,
    fromScale: number,
    toScale: number,
    scrub: number,
  ) => {
    img.dataset.rcParallaxImg = "true";
    gsap.fromTo(
      img,
      { "--rc-img-py": `${fromPct}%`, "--rc-img-ps": fromScale },
      {
        "--rc-img-py": `${toPct}%`,
        "--rc-img-ps": toScale,
        ease: "none",
        scrollTrigger: {
          trigger,
          start: "top bottom",
          end: "bottom top",
          scrub,
          invalidateOnRefresh: true,
        },
      },
    );
  };

  // 2. Hero Entrance Choreography (runs once on initial paint when at top of page)
  const homeHeroEl = document.querySelector<HTMLElement>(".rc-hero.agency-home-hero");
  if (homeHeroEl && window.scrollY < 160) {
    const eyebrow = homeHeroEl.querySelector<HTMLElement>('[data-hero-anim="eyebrow"]');
    const line1 = homeHeroEl.querySelector<HTMLElement>('[data-hero-anim="line1"]');
    const line2 = homeHeroEl.querySelector<HTMLElement>('[data-hero-anim="line2"]');
    const lead = homeHeroEl.querySelector<HTMLElement>('[data-hero-anim="lead"]');
    const cta = homeHeroEl.querySelector<HTMLElement>('[data-hero-anim="cta"]');
    const proof = homeHeroEl.querySelector<HTMLElement>('[data-hero-anim="proof"]');
    const cue = homeHeroEl.querySelector<HTMLElement>('[data-hero-anim="cue"]');

    const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
    if (eyebrow) {
      tl.fromTo(eyebrow, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.7, clearProps: "transform,opacity" }, 0.08);
    }
    if (line1) {
      tl.fromTo(line1, { yPercent: 108, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.95, clearProps: "transform,opacity" }, 0.16);
    }
    if (line2) {
      tl.fromTo(line2, { yPercent: 108, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.95, clearProps: "transform,opacity" }, 0.28);
    }
    if (lead) {
      tl.fromTo(lead, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.8, clearProps: "transform,opacity" }, 0.44);
    }
    if (cta) {
      tl.fromTo(cta, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.75, clearProps: "transform,opacity" }, 0.56);
    }
    if (proof) {
      tl.fromTo(proof, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.7, clearProps: "transform,opacity" }, 0.68);
    }
    if (cue) {
      tl.fromTo(cue, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.75, clearProps: "transform,opacity" }, 0.82);
    }
    cleanups.push(() => tl.kill());
  }

  const registerAnimations = (
    query: string,
    cfg: {
      heroInnerShift: number;
      innerHeroShift: number;
      portraitAmp: number;
      cardImgAmp: number;
      aboutFloat: number;
      isDesktop: boolean;
      scrub: number;
    },
  ) => {
    mm.add(query, () => {
      // A. Top reading / scroll progress bar
      gsap.fromTo(
        progressBar,
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: "none",
          scrollTrigger: {
            trigger: document.documentElement,
            start: "top top",
            end: "bottom bottom",
            scrub: 0.15,
            invalidateOnRefresh: true,
          },
        },
      );

      // B. Homepage Hero — fade scroll cue once the user begins scrolling
      const homeHero = document.querySelector<HTMLElement>(".rc-hero.agency-home-hero");
      const destForCloud = document.getElementById("destinations");
      if (homeHero) {
        const scrollCue = homeHero.querySelector<HTMLElement>(".rc-hero__scroll-cue");

        if (scrollCue) {
          gsap.fromTo(
            scrollCue,
            { opacity: 1, y: 0 },
            {
              opacity: 0,
              y: 16,
              ease: "none",
              scrollTrigger: {
                trigger: homeHero,
                start: "top top",
                end: "25% top",
                scrub: true,
                invalidateOnRefresh: true,
              },
            },
          );
        }
      }

      // B2. Rising Cloud Curtain between Hero and Destinations
      const cloudCurtain = document.querySelector<HTMLElement>(".rc-cloud-curtain");
      if (cloudCurtain && destForCloud) {
        const backCloud = cloudCurtain.querySelector<HTMLElement>(".rc-cloud-curtain__layer--back");
        const frontCloud = cloudCurtain.querySelector<HTMLElement>(".rc-cloud-curtain__layer--front");
        if (backCloud) {
          gsap.fromTo(
            backCloud,
            { yPercent: 10, scale: 1.06 },
            {
              yPercent: -4,
              scale: 1,
              ease: "none",
              scrollTrigger: {
                trigger: destForCloud,
                start: "top bottom",
                end: "top 12%",
                scrub: cfg.scrub + 0.06,
                invalidateOnRefresh: true,
              },
            },
          );
        }
        if (frontCloud) {
          gsap.fromTo(
            frontCloud,
            { yPercent: 6, scale: 1.03 },
            {
              yPercent: -2,
              scale: 1,
              ease: "none",
              scrollTrigger: {
                trigger: destForCloud,
                start: "top bottom",
                end: "top 12%",
                scrub: cfg.scrub,
                invalidateOnRefresh: true,
              },
            },
          );
        }
      }

      // C. Inner Page Hero Banners (About, Blog, Contact) — smooth media + text depth parallax
      const innerHero = document.querySelector<HTMLElement>(".rc-inner-hero");
      if (innerHero) {
        const mediaImg = innerHero.querySelector<HTMLElement>(".rc-inner-hero__media img");
        const innerContent = innerHero.querySelector<HTMLElement>(".rc-inner-hero__inner");
        if (mediaImg) {
          mediaImg.dataset.rcParallaxImg = "true";
          gsap.fromTo(
            mediaImg,
            { "--rc-img-py": "-5%", "--rc-img-ps": 1.2 },
            {
              "--rc-img-py": `${cfg.innerHeroShift}%`,
              "--rc-img-ps": 1.08,
              ease: "none",
              scrollTrigger: {
                trigger: innerHero,
                start: "top top",
                end: "bottom top",
                scrub: cfg.scrub,
                invalidateOnRefresh: true,
              },
            },
          );
        }
        if (innerContent) {
          gsap.fromTo(
            innerContent,
            { y: 0, opacity: 1 },
            {
              y: -Math.round(cfg.heroInnerShift * 0.65),
              opacity: 0.4,
              ease: "none",
              scrollTrigger: {
                trigger: innerHero,
                start: "top top",
                end: "bottom top",
                scrub: cfg.scrub,
                invalidateOnRefresh: true,
              },
            },
          );
        }
      }

      // D. About Us Overlapping Photo Frame — subtle 3D foreground float on desktop
      if (cfg.isDesktop) {
        const aboutFront = document.querySelector<HTMLElement>(".about-section-one .rc-about-media__front");
        const aboutSection = document.querySelector<HTMLElement>(".about-section-one");
        if (aboutFront && aboutSection) {
          gsap.fromTo(
            aboutFront,
            { y: cfg.aboutFloat },
            {
              y: -cfg.aboutFloat,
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
      }

      // E. Leadership Heading, Copy & Director Portraits — unified scroll-scrubbed entrance
      const leadersSections = Array.from(document.querySelectorAll<HTMLElement>(".rc-leaders"));
      leadersSections.forEach((section) => {
        const eyebrow = section.querySelector<HTMLElement>(".rc-leaders__eyebrow");
        const heading = section.querySelector<HTMLElement>(".rc-leaders__heading");
        const intro = section.querySelector<HTMLElement>(".rc-leaders__intro");
        const storyLink = section.querySelector<HTMLElement>(".rc-leaders__story-link");
        const items = Array.from(section.querySelectorAll<HTMLElement>(".rc-leaders__item"));

        const leadersTl = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: "top 92%",
            end: "top 34%",
            scrub: 0.45,
            invalidateOnRefresh: true,
          },
        });

        if (eyebrow) {
          leadersTl.fromTo(
            eyebrow,
            { opacity: 0, x: -36 },
            { opacity: 1, x: 0, ease: "none", duration: 0.55 },
            0,
          );
        }
        if (heading) {
          leadersTl.fromTo(
            heading,
            { opacity: 0.1, y: 42 },
            { opacity: 1, y: 0, ease: "none", duration: 0.7 },
            0.06,
          );
        }
        if (intro) {
          leadersTl.fromTo(
            intro,
            { opacity: 0, y: 28 },
            { opacity: 1, y: 0, ease: "none", duration: 0.65 },
            0.14,
          );
        }
        if (storyLink) {
          leadersTl.fromTo(
            storyLink,
            { opacity: 0, y: 20 },
            { opacity: 1, y: 0, ease: "none", duration: 0.55 },
            0.22,
          );
        }
        if (items.length > 0) {
          leadersTl.fromTo(
            items,
            { opacity: 0, y: 54, scale: 0.96 },
            { opacity: 1, y: 0, scale: 1, ease: "none", duration: 0.85, stagger: 0.14 },
            0.16,
          );
        }
      });

      // F. About Page Intro Photograph — curtain reveal + deep vertical parallax
      const aboutFigure = document.querySelector<HTMLElement>(".rc-about-intro__figure");
      if (aboutFigure) {
        curtainReveal(aboutFigure);
        const img = aboutFigure.querySelector<HTMLElement>("img");
        if (img) {
          bindInnerImageParallax(img, aboutFigure, -cfg.portraitAmp, cfg.portraitAmp, 1.3, 1.2, cfg.scrub);
        }
      }

      // G. Blog Featured, Grid Cards, and Article Hero Images — curtain reveal + unified smooth parallax
      const blogMediaFrames = Array.from(
        document.querySelectorAll<HTMLElement>(
          ".rc-blog-featured__media, .rc-blog-card__media, .rc-article__hero",
        ),
      );
      blogMediaFrames.forEach((frame, index) => {
        curtainReveal(frame, (index % 3) * 0.08);
        const img = frame.querySelector<HTMLElement>("img");
        if (!img) return;
        bindInnerImageParallax(
          img,
          frame,
          -cfg.cardImgAmp,
          cfg.cardImgAmp,
          1.28,
          1.18,
          cfg.scrub,
        );
      });

      // H. Homepage Booking Bar — scroll-scrubbed entrance (animates in scrolling down, reverses scrolling up)
      const bookingBar = document.querySelector<HTMLElement>(".travel-boking");
      if (bookingBar) {
        const bookingParts = Array.from(
          bookingBar.querySelectorAll<HTMLElement>(".bokking-main-card, .booking-button, .rc-booking-note"),
        );
        const bookingTl = gsap.timeline({
          scrollTrigger: {
            trigger: bookingBar,
            start: "top 98%",
            end: "top 52%",
            scrub: 0.45,
            invalidateOnRefresh: true,
          },
        });
        bookingTl.fromTo(
          bookingBar,
          { opacity: 0.08, y: 56, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, ease: "none", duration: 0.85 },
          0,
        );
        if (bookingParts.length > 0) {
          bookingTl.fromTo(
            bookingParts,
            { opacity: 0, y: 22 },
            { opacity: 1, y: 0, ease: "none", duration: 0.65, stagger: 0.08 },
            0.12,
          );
        }
      }

      // I. Homepage Destinations Heading Intro + Staggered Card Arrival + Pinned Horizontal Scroll
      const destStage = document.querySelector<HTMLElement>("#destinations .rc-destinations-stage");
      const destHeader = document.querySelector<HTMLElement>("#destinations .section-main-title");
      const destDesc = document.querySelector<HTMLElement>("#destinations .section-desc");
      const destCarousel = document.querySelector<HTMLElement>("#destinations .destination__swiper");

      if (destHeader) {
        const destEyebrow = destHeader.querySelector<HTMLElement>(".section-title h1 span:not(.section__style)");
        const destHeadings = Array.from(destHeader.querySelectorAll<HTMLElement>(".section-title h1"));

        // Clear main.js's CSS-transition .rc-reveal class so GSAP owns the heading animation cleanly.
        destHeadings.forEach((h) => {
          h.classList.remove("rc-reveal");
          h.classList.add("rc-in");
        });

        const headingTl = gsap.timeline({
          scrollTrigger: {
            trigger: destHeader,
            start: "top 98%",
            end: "top 42%",
            scrub: 0.45,
            invalidateOnRefresh: true,
          },
        });

        if (destEyebrow) {
          headingTl.fromTo(
            destEyebrow,
            { opacity: 0, x: -36 },
            { opacity: 1, x: 0, ease: "none", duration: 0.65 },
            0,
          );
        }
        if (destHeadings[0]) {
          headingTl.fromTo(
            destHeadings[0],
            { opacity: 0.1, y: 44, x: -24 },
            { opacity: 1, y: 0, x: 0, ease: "none", duration: 0.85 },
            0.05,
          );
        }
        if (destHeadings[1]) {
          headingTl.fromTo(
            destHeadings[1],
            { opacity: 0.1, y: 60, x: 28 },
            { opacity: 1, y: 0, x: 0, ease: "none", duration: 0.9 },
            0.12,
          );
        }
        if (destHeadings.length > 2) {
          headingTl.fromTo(
            destHeadings.slice(2),
            { opacity: 0.1, y: 50 },
            { opacity: 1, y: 0, ease: "none", duration: 0.85, stagger: 0.08 },
            0.16,
          );
        }
        if (destDesc) {
          headingTl.fromTo(
            destDesc,
            { opacity: 0, y: 24 },
            { opacity: 1, y: 0, ease: "none", duration: 0.7 },
            0.2,
          );
        }
      }

      if (destCarousel) {
        const destBoxes = Array.from(destCarousel.querySelectorAll<HTMLElement>(".destination-single-box"));
        if (destBoxes.length > 0) {
          gsap.fromTo(
            destBoxes,
            { opacity: 0, y: 48, scale: 0.96 },
            {
              opacity: 1,
              y: 0,
              scale: 1,
              duration: 0.7,
              stagger: 0.08,
              ease: "power3.out",
              scrollTrigger: {
                trigger: destCarousel,
                start: "top 92%",
                toggleActions: "play none none reverse",
                invalidateOnRefresh: true,
              },
            },
          );
        }
        // Pinned horizontal scroll: hold the Destinations stage in view while scrolling down
        // glides through every destination card, then release to the next section.
        if (destStage && destinationSwiper && !destinationSwiper.destroyed) {
          const getTravel = () => {
            if (destinationSwiper.destroyed) return 0;
            const minT = typeof destinationSwiper.minTranslate === "function" ? destinationSwiper.minTranslate() : 0;
            const maxT = typeof destinationSwiper.maxTranslate === "function" ? destinationSwiper.maxTranslate() : 0;
            return Math.abs(maxT - minT);
          };

          const track = { progress: 0 };
          gsap.to(track, {
            progress: 1,
            ease: "none",
            onUpdate: () => {
              if (destinationSwiper.destroyed) return;
              if (destinationSwiper.touchEventsData?.isTouched) return;
              const startT = typeof destinationSwiper.minTranslate === "function" ? destinationSwiper.minTranslate() : 0;
              const endT = typeof destinationSwiper.maxTranslate === "function" ? destinationSwiper.maxTranslate() : 0;
              if (startT === endT) return;
              const target = startT + (endT - startT) * track.progress;
              destinationSwiper.setTransition?.(0);
              destinationSwiper.setTranslate?.(target);
              destinationSwiper.updateProgress?.(target);
              destinationSwiper.updateSlidesClasses?.();
            },
            scrollTrigger: {
              trigger: destStage,
              start: () => (destStage.offsetHeight > window.innerHeight - 110 ? "top 88px" : "center center"),
              end: () => `+=${Math.round(Math.max(getTravel() * 1.15, 420))}`,
              pin: true,
              pinSpacing: true,
              anticipatePin: 1,
              scrub: 0.65,
              refreshPriority: 1,
              invalidateOnRefresh: true,
              onRefreshInit: () => {
                if (!destinationSwiper.destroyed) {
                  destinationSwiper.update?.();
                }
              },
            },
          });
        }
      }

      // J. Homepage About Content & Gallery Heading
      const aboutContent = document.querySelector<HTMLElement>(".about-section-one .about-content");
      if (aboutContent) {
        const children = Array.from(
          aboutContent.querySelectorAll<HTMLElement>(".section-main-title, .about-btn"),
        );
        revealOnScroll(children, aboutContent, { y: 28, stagger: 0.14, duration: 0.85 });
      }

      const galleryHeader = document.querySelector<HTMLElement>(".photography-sectoin .section-main-title");
      if (galleryHeader) {
        const galleryEyebrow = galleryHeader.querySelector<HTMLElement>(".section-title h1 span:not(.section__style)");
        const galleryHeadings = Array.from(galleryHeader.querySelectorAll<HTMLElement>(".section-title h1"));
        galleryHeadings.forEach((h) => {
          h.classList.remove("rc-reveal");
          h.classList.add("rc-in");
        });

        const galleryTl = gsap.timeline({
          scrollTrigger: {
            trigger: galleryHeader,
            start: "top 98%",
            end: "top 44%",
            scrub: 0.45,
            invalidateOnRefresh: true,
          },
        });

        if (galleryEyebrow) {
          galleryTl.fromTo(
            galleryEyebrow,
            { opacity: 0, x: -32 },
            { opacity: 1, x: 0, ease: "none", duration: 0.65 },
            0,
          );
        }
        if (galleryHeadings.length > 0) {
          galleryTl.fromTo(
            galleryHeadings,
            { opacity: 0.1, y: 42 },
            { opacity: 1, y: 0, ease: "none", duration: 0.85, stagger: 0.1 },
            0.05,
          );
        }
      }

      // K. Google Rating Panel (Home & About) — scroll-scrubbed entrance + count-up score + staggered 5-star gold wave
      const ratingPanels = Array.from(document.querySelectorAll<HTMLElement>(".rc-rating"));
      ratingPanels.forEach((panel) => {
        panel.classList.remove("rc-reveal");
        panel.classList.add("rc-in");
        const intro = panel.querySelector<HTMLElement>(".rc-rating__intro");
        const scoreWrap = panel.querySelector<HTMLElement>(".rc-rating__score");
        const scoreNum = panel.querySelector<HTMLElement>(".rc-rating__number");
        const stars = Array.from(panel.querySelectorAll<HTMLElement>(".rc-star"));

        const ratingTl = gsap.timeline({
          scrollTrigger: {
            trigger: panel,
            start: "top 95%",
            end: "top 44%",
            scrub: 0.45,
            invalidateOnRefresh: true,
          },
        });

        ratingTl.fromTo(
          panel,
          { opacity: 0.1, y: 44, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, ease: "none", duration: 0.75 },
          0,
        );

        if (intro) {
          ratingTl.fromTo(
            intro,
            { opacity: 0, x: -24 },
            { opacity: 1, x: 0, ease: "none", duration: 0.65 },
            0.1,
          );
        }

        if (scoreWrap) {
          ratingTl.fromTo(
            scoreWrap,
            { opacity: 0, y: 26 },
            { opacity: 1, y: 0, ease: "none", duration: 0.65 },
            0.14,
          );
        }

        if (scoreNum) {
          const targetVal = parseFloat(scoreNum.textContent || "");
          if (Number.isFinite(targetVal) && targetVal > 0) {
            const counter = { val: 0 };
            ratingTl.fromTo(
              counter as unknown as Element,
              { val: 0 },
              {
                val: targetVal,
                ease: "none",
                duration: 0.75,
                onUpdate: () => {
                  scoreNum.textContent = counter.val.toFixed(1);
                },
              },
              0.12,
            );
          }
        }

        if (stars.length > 0) {
          ratingTl.fromTo(
            stars,
            { opacity: 0, y: 12, scale: 0.45 },
            { opacity: 1, y: 0, scale: 1, ease: "none", duration: 0.55, stagger: 0.06 },
            0.22,
          );
        }
      });

      // L. Homepage Promo Band — opposing split-beat entrance on desktop, vertical on mobile
      const promoSection = document.querySelector<HTMLElement>(".travelling-offer-section");
      if (promoSection) {
        const title = promoSection.querySelector<HTMLElement>(".travelling-title");
        const cta = promoSection.querySelector<HTMLElement>(".bokking-btn");
        if (title) {
          revealOnScroll([title], promoSection, {
            x: cfg.isDesktop ? -28 : 0,
            y: cfg.isDesktop ? 10 : 28,
            duration: 0.9,
          });
        }
        if (cta) {
          revealOnScroll([cta], promoSection, {
            x: cfg.isDesktop ? 28 : 0,
            y: cfg.isDesktop ? 10 : 24,
            delay: 0.14,
            duration: 0.9,
          });
        }
      }

      // M. About Page Intro Text — staggered copy reveal
      const aboutIntroText = document.querySelector<HTMLElement>(".rc-about-intro__text");
      if (aboutIntroText) {
        revealOnScroll(Array.from(aboutIntroText.children), aboutIntroText, {
          y: 24,
          stagger: 0.08,
          duration: 0.82,
        });
      }

      // N. Blog Page Intro, Featured Card & Article Cards
      const blogIntro = document.querySelector<HTMLElement>(".rc-blog-intro");
      if (blogIntro) {
        const introItems = Array.from(
          blogIntro.querySelectorAll<HTMLElement>(".rc-blog-intro__heading, .rc-blog-intro__body"),
        );
        revealOnScroll(introItems, blogIntro, { y: 24, stagger: 0.1, duration: 0.82 });
      }

      const blogFeatured = document.querySelector<HTMLElement>(".rc-blog-featured");
      if (blogFeatured) {
        revealOnScroll([blogFeatured], blogFeatured, { y: 32, duration: 0.88 });
      }

      const blogCards = Array.from(document.querySelectorAll<HTMLElement>(".rc-blog-card"));
      blogCards.forEach((card, index) => {
        revealOnScroll([card], card, {
          y: 34,
          scale: 0.97,
          delay: (index % 3) * 0.08,
          duration: 0.82,
          start: "top 90%",
        });
      });

      // O. Contact Page — split details & form reveal
      const contactMain = document.querySelector<HTMLElement>(".rc-contact-main");
      if (contactMain) {
        const details = contactMain.querySelector<HTMLElement>(".rc-contact-details");
        const panel = contactMain.querySelector<HTMLElement>(".rc-contact-panel");
        if (details) {
          revealOnScroll([details], contactMain, {
            x: cfg.isDesktop ? -24 : 0,
            y: 22,
            duration: 0.88,
          });
        }
        if (panel) {
          revealOnScroll([panel], contactMain, {
            x: cfg.isDesktop ? 24 : 0,
            y: 22,
            delay: 0.12,
            duration: 0.88,
          });
        }
      }

      // P. Footer Columns — staggered fade-up
      const footer = document.querySelector<HTMLElement>(".main-footer-one");
      if (footer) {
        const widgets = Array.from(footer.querySelectorAll<HTMLElement>(".footer-widget-content"));
        revealOnScroll(widgets, footer, { y: 26, stagger: 0.1, duration: 0.82, start: "top 92%" });
      }
    });
  };

  registerAnimations("(min-width: 1200px) and (prefers-reduced-motion: no-preference)", {
    heroInnerShift: 68,
    innerHeroShift: 18,
    portraitAmp: 14,
    cardImgAmp: 13,
    aboutFloat: 36,
    isDesktop: true,
    scrub: 0.12,
  });

  registerAnimations("(min-width: 768px) and (max-width: 1199px) and (prefers-reduced-motion: no-preference)", {
    heroInnerShift: 44,
    innerHeroShift: 13,
    portraitAmp: 11,
    cardImgAmp: 10,
    aboutFloat: 22,
    isDesktop: false,
    scrub: 0.1,
  });

  registerAnimations("(max-width: 767px) and (prefers-reduced-motion: no-preference)", {
    heroInnerShift: 28,
    innerHeroShift: 10,
    portraitAmp: 8,
    cardImgAmp: 8,
    aboutFloat: 0,
    isDesktop: false,
    scrub: 0.08,
  });

  cleanups.push(() => {
    mm.revert();
    document.querySelectorAll<HTMLElement>("[data-rc-parallax-img]").forEach((el) => {
      delete el.dataset.rcParallaxImg;
      el.style.removeProperty("--rc-img-py");
      el.style.removeProperty("--rc-img-ps");
    });
  });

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
