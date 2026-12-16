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

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function isBelowInitialFold(el: Element): boolean {
  const rect = el.getBoundingClientRect();
  return rect.top > window.innerHeight * 0.9;
}

export function initSiteScrollAnimations(
  gsap: GsapLike | undefined,
  ScrollTrigger: unknown,
): () => void {
  if (typeof window === "undefined" || !gsap || !ScrollTrigger) {
    return () => {};
  }

  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    return () => {};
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

  // 3. Subtle Hero Pointer Micro-Parallax (desktop fine-pointer only)
  const hasFineHover = window.matchMedia?.("(hover: hover) and (pointer: fine)").matches;
  if (homeHeroEl && hasFineHover) {
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let rafId: number | null = null;

    const step = () => {
      rafId = null;
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      homeHeroEl.style.setProperty("--rc-hero-mx", `${cx.toFixed(2)}px`);
      homeHeroEl.style.setProperty("--rc-hero-my", `${cy.toFixed(2)}px`);
      if (Math.abs(tx - cx) > 0.06 || Math.abs(ty - cy) > 0.06) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    const schedule = () => {
      if (rafId === null) rafId = window.requestAnimationFrame(step);
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const rect = homeHeroEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      const ny = clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
      tx = -nx * 11;
      ty = -ny * 8;
      schedule();
    };

    const onLeave = () => {
      tx = 0;
      ty = 0;
      schedule();
    };

    homeHeroEl.addEventListener("pointermove", onMove, { passive: true });
    homeHeroEl.addEventListener("pointerleave", onLeave, { passive: true });
    cleanups.push(() => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      homeHeroEl.removeEventListener("pointermove", onMove);
      homeHeroEl.removeEventListener("pointerleave", onLeave);
      homeHeroEl.style.removeProperty("--rc-hero-mx");
      homeHeroEl.style.removeProperty("--rc-hero-my");
    });
  }

  const registerAnimations = (
    query: string,
    cfg: {
      heroMediaShift: number;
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

      // B. Homepage Hero — multi-layer cinema depth parallax + zoom-out on scroll
      const homeHero = document.querySelector<HTMLElement>(".rc-hero.agency-home-hero");
      if (homeHero) {
        const heroMedia = Array.from(
          homeHero.querySelectorAll<HTMLElement>(".rc-hero__poster, .rc-hero__video"),
        );
        const heroInner = homeHero.querySelector<HTMLElement>(".rc-hero__inner");
        const scrollCue = homeHero.querySelector<HTMLElement>(".rc-hero__scroll-cue");

        heroMedia.forEach((media) => {
          media.dataset.rcHeroParallax = "true";
          gsap.fromTo(
            media,
            { "--rc-hero-py": "0%", "--rc-hero-s": 1.16 },
            {
              "--rc-hero-py": `${cfg.heroMediaShift}%`,
              "--rc-hero-s": 1.04,
              ease: "none",
              scrollTrigger: {
                trigger: homeHero,
                start: "top top",
                end: "bottom top",
                scrub: cfg.scrub,
                invalidateOnRefresh: true,
              },
            },
          );
        });

        if (heroInner) {
          gsap.fromTo(
            heroInner,
            { y: 0, opacity: 1 },
            {
              y: -cfg.heroInnerShift,
              opacity: 0.25,
              ease: "none",
              scrollTrigger: {
                trigger: homeHero,
                start: "top top",
                end: "bottom top",
                scrub: cfg.scrub,
                invalidateOnRefresh: true,
              },
            },
          );
        }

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

      // E. Leadership Portraits (Home & About) — cinematic curtain reveal + opposing inner parallax
      const leaderItems = Array.from(document.querySelectorAll<HTMLElement>(".rc-leaders__item"));
      leaderItems.forEach((item, index) => {
        const frame = item.querySelector<HTMLElement>(".rc-leaders__photo");
        const img = item.querySelector<HTMLElement>(".rc-leaders__photo img");
        if (frame) curtainReveal(frame, index * 0.12);
        if (!img) return;
        const dir = index % 2 === 0 ? 1 : -1;
        bindInnerImageParallax(
          img,
          item,
          -cfg.portraitAmp * dir,
          cfg.portraitAmp * dir,
          1.22,
          1.14,
          cfg.scrub + (index % 2) * 0.06,
        );
      });

      // F. About Page Intro Photograph — curtain reveal + deep vertical parallax
      const aboutFigure = document.querySelector<HTMLElement>(".rc-about-intro__figure");
      if (aboutFigure) {
        curtainReveal(aboutFigure);
        const img = aboutFigure.querySelector<HTMLElement>("img");
        if (img) {
          bindInnerImageParallax(img, aboutFigure, -cfg.portraitAmp, cfg.portraitAmp, 1.24, 1.14, cfg.scrub);
        }
      }

      // G. Blog Featured, Grid Cards, and Article Hero Images — curtain reveal + alternating parallax
      const blogMediaFrames = Array.from(
        document.querySelectorAll<HTMLElement>(
          ".rc-blog-featured__media, .rc-blog-card__media, .rc-article__hero",
        ),
      );
      blogMediaFrames.forEach((frame, index) => {
        curtainReveal(frame, (index % 3) * 0.08);
        const img = frame.querySelector<HTMLElement>("img");
        if (!img) return;
        const dir = index % 2 === 0 ? 1 : -1;
        bindInnerImageParallax(
          img,
          frame,
          -cfg.cardImgAmp * dir,
          cfg.cardImgAmp * dir,
          1.2,
          1.12,
          cfg.scrub + (index % 3) * 0.04,
        );
      });

      // H. Homepage Booking Bar — elevated entrance + inner card cascade
      const bookingBar = document.querySelector<HTMLElement>(".travel-boking");
      if (bookingBar) {
        revealOnScroll([bookingBar], bookingBar, { y: 36, duration: 0.9, start: "top 92%" });
        const bookingCards = Array.from(
          bookingBar.querySelectorAll<HTMLElement>(".bokking-main-card, .booking-button"),
        );
        revealOnScroll(bookingCards, bookingBar, { y: 18, stagger: 0.07, delay: 0.14, duration: 0.7, start: "top 92%" });
      }

      // I. Homepage Destinations Heading & Staggered Card Wave Reveal
      const destHeader = document.querySelector<HTMLElement>("#destinations .section-main-title");
      const destDesc = document.querySelector<HTMLElement>("#destinations .section-desc");
      if (destHeader) {
        revealOnScroll(
          [destHeader, ...(destDesc ? [destDesc] : [])],
          destHeader,
          { y: 28, stagger: 0.12, duration: 0.85 },
        );
      }

      const destCarousel = document.querySelector<HTMLElement>("#destinations .destination__swiper");
      if (destCarousel) {
        const destBoxes = Array.from(destCarousel.querySelectorAll<HTMLElement>(".destination-single-box")).slice(0, 6);
        revealOnScroll(destBoxes, destCarousel, { y: 36, scale: 0.96, stagger: 0.08, duration: 0.85, start: "top 90%" });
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
        revealOnScroll([galleryHeader], galleryHeader, { y: 28, duration: 0.85 });
      }

      // K. Google Rating Panel (Home & About) — glide + count-up score + staggered 5-star gold wave
      const ratingPanels = Array.from(document.querySelectorAll<HTMLElement>(".rc-rating"));
      ratingPanels.forEach((panel) => {
        const intro = panel.querySelector<HTMLElement>(".rc-rating__intro");
        const scoreWrap = panel.querySelector<HTMLElement>(".rc-rating__score");
        const scoreNum = panel.querySelector<HTMLElement>(".rc-rating__number");
        const stars = Array.from(panel.querySelectorAll<HTMLElement>(".rc-star"));
        const parts = [intro, scoreWrap].filter((el): el is HTMLElement => Boolean(el));
        revealOnScroll(parts, panel, { y: 28, stagger: 0.12, duration: 0.85 });

        if (scoreNum && isBelowInitialFold(panel)) {
          const targetVal = parseFloat(scoreNum.textContent || "");
          if (Number.isFinite(targetVal) && targetVal > 0) {
            const counter = { val: 0 };
            gsap.to(counter, {
              val: targetVal,
              duration: 1.25,
              ease: "power2.out",
              onUpdate: () => {
                scoreNum.textContent = counter.val.toFixed(1);
              },
              scrollTrigger: {
                trigger: panel,
                start: "top 86%",
                once: true,
              },
            });
          }
        }

        if (stars.length > 0) {
          revealOnScroll(stars, panel, {
            y: 14,
            scale: 0.45,
            stagger: 0.08,
            delay: 0.2,
            duration: 0.68,
            ease: "back.out(1.9)",
          });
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

      // Q. Editorial White/Ivory Travel Ornaments — gentle scroll parallax drift + slow compass turn
      const ornaments = Array.from(document.querySelectorAll<HTMLElement>("[data-rc-ornament]"));
      ornaments.forEach((ornament) => {
        const speed = Number(ornament.dataset.ornamentSpeed) || 1;
        const kind = ornament.dataset.rcOrnament;
        const drift = Math.round(42 * speed);
        const triggerEl = ornament.parentElement || ornament;
        const fromVars: Record<string, unknown> = { y: -drift };
        const toVars: Record<string, unknown> = {
          y: drift,
          ease: "none",
          scrollTrigger: {
            trigger: triggerEl,
            start: "top bottom",
            end: "bottom top",
            scrub: cfg.scrub + 0.15,
            invalidateOnRefresh: true,
          },
        };
        if (kind === "compass") {
          fromVars.rotation = -18;
          toVars.rotation = 22;
        }
        gsap.fromTo(ornament, fromVars, toVars);
      });
    });
  };

  registerAnimations("(min-width: 1200px) and (prefers-reduced-motion: no-preference)", {
    heroMediaShift: 18,
    heroInnerShift: 56,
    innerHeroShift: 14,
    portraitAmp: 10,
    cardImgAmp: 9,
    aboutFloat: 26,
    isDesktop: true,
    scrub: 0.28,
  });

  registerAnimations("(min-width: 768px) and (max-width: 1199px) and (prefers-reduced-motion: no-preference)", {
    heroMediaShift: 13,
    heroInnerShift: 36,
    innerHeroShift: 10,
    portraitAmp: 7.5,
    cardImgAmp: 7,
    aboutFloat: 16,
    isDesktop: false,
    scrub: 0.24,
  });

  registerAnimations("(max-width: 767px) and (prefers-reduced-motion: no-preference)", {
    heroMediaShift: 9,
    heroInnerShift: 22,
    innerHeroShift: 8,
    portraitAmp: 5.5,
    cardImgAmp: 5,
    aboutFloat: 0,
    isDesktop: false,
    scrub: 0.2,
  });

  cleanups.push(() => {
    mm.revert();
    document.querySelectorAll<HTMLElement>("[data-rc-parallax-img]").forEach((el) => {
      delete el.dataset.rcParallaxImg;
      el.style.removeProperty("--rc-img-py");
      el.style.removeProperty("--rc-img-ps");
    });
    document.querySelectorAll<HTMLElement>("[data-rc-hero-parallax]").forEach((el) => {
      delete el.dataset.rcHeroParallax;
      el.style.removeProperty("--rc-hero-py");
      el.style.removeProperty("--rc-hero-s");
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
