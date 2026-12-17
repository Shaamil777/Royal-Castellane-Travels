import Link from 'next/link';
import MediaImg from '@/components/MediaImg';
import type { LeadershipContent } from '@/content/leadership';

type Variant = 'home' | 'about';

/**
 * Two director portraits with name and designation. `home` is compact, `about` is larger.
 * Scroll-scrubbed entrance is driven by `lib/scroll-animations.ts` (GSAP ScrollTrigger).
 */
export default function Leadership({ content, variant }: { content: LeadershipContent; variant: Variant }) {
  if (content.members.length === 0) return null;
  const sizes =
    variant === 'about'
      ? '(min-width: 768px) 460px, 80vw'
      : '(min-width: 992px) 280px, (min-width: 640px) 42vw, 72vw';
  const id = `rc-leaders-${variant}-heading`;
  return (
    <section className={`rc-leaders rc-leaders--${variant}`} aria-labelledby={id}>
      <div className="rc-leaders__inner">
        <header className="rc-leaders__head">
          <p className="rc-leaders__eyebrow">{content.eyebrow}</p>
          <h2 className="rc-leaders__heading" id={id}>{content.heading}</h2>
          <p className="rc-leaders__intro">{content.intro}</p>
          {variant === 'home' && (
            <Link href="/about" className="rc-leaders__story-link">
              Read Our Story <i className="fa-solid fa-arrow-right" aria-hidden="true" />
            </Link>
          )}
        </header>
        <ul className="rc-leaders__list">
          {content.members.map((member) => (
            <li key={member.id} className="rc-leaders__item">
              <figure className="rc-leaders__figure">
                <span className="rc-leaders__photo">
                  <MediaImg image={member.image} sizes={sizes} />
                </span>
              </figure>
              <div className="rc-leaders__caption">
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
