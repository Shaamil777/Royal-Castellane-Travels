'use client';
import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import MediaImg from '@/components/MediaImg';
import EditorialOrnament from '@/components/EditorialOrnament';
import type { LeadershipContent } from '@/content/leadership';
type Variant = 'home' | 'about';
/** Reveal order: each item's `--rv-i` becomes a transition delay in the stylesheet. */
const step = (i: number): CSSProperties => ({ ['--rv-i' as string]: i });
/**
 * Two director portraits with name and designation. `home` is compact, `about` is larger.
 *
 * Entrance: same pattern as RevealOnView. Content is visible by default (no JavaScript, reduced
 * motion, or already on screen at load). After hydration, a section that starts below the fold is
 * marked `data-reveal="armed"` and switched to `"in"` by an IntersectionObserver when it scrolls
 * into view. It re-arms on every mount, so client-side navigation back to the page works.
 */
export default function Leadership({ content, variant }: { content: LeadershipContent; variant: Variant }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || !('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (element.getBoundingClientRect().top < window.innerHeight * 0.85) return;
    element.setAttribute('data-reveal', 'armed');
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        element.setAttribute('data-reveal', 'in');
        observer.disconnect();
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0 },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      element.removeAttribute('data-reveal');
    };
  }, []);
  if (content.members.length === 0) return null;
  const sizes =
    variant === 'about'
      ? '(min-width: 768px) 460px, 80vw'
      : '(min-width: 992px) 280px, (min-width: 640px) 42vw, 72vw';
  const id = `rc-leaders-${variant}-heading`;
  return (
    <section ref={ref} className={`rc-leaders rc-leaders--${variant}`} aria-labelledby={id}>
      <EditorialOrnament variant="contours" position="top-right" speed={0.85} />
      <div className="rc-leaders__inner">
        <header className="rc-leaders__head">
          <p className="rc-leaders__eyebrow" data-rv style={step(0)}>{content.eyebrow}</p>
          <h2 className="rc-leaders__heading" id={id} data-rv="up" style={step(1)}>{content.heading}</h2>
          <p className="rc-leaders__intro" data-rv style={step(3)}>{content.intro}</p>
        </header>
        <ul className="rc-leaders__list">
          {content.members.map((member, index) => (
            <li key={member.id} className="rc-leaders__item">
              <figure className="rc-leaders__figure" data-rv="up" style={step(4 + index * 2)}>
                <span className="rc-leaders__photo">
                  <MediaImg image={member.image} sizes={sizes} />
                </span>
              </figure>
              <div className="rc-leaders__caption" data-rv="soft" style={step(5 + index * 2)}>
                <h3 className="rc-leaders__name">{member.name}</h3>
                <p className="rc-leaders__role">{member.designation}</p>
                {member.shortDescription && <p className="rc-leaders__text">{member.shortDescription}</p>}
                {variant === 'about' && member.biography && (
                  <p className="rc-leaders__text">{member.biography}</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
