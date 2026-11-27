import { agency } from '@/content/agency';
import type { AboutContent } from '@/content/about';

type RatingContent = AboutContent['rating'];

/**
 * The verified Google rating, stated plainly. Nothing here is a quote or a testimonial. The link to
 * the reviews renders only when a Business Profile URL exists in `agency.googleBusinessProfile`.
 */
export default function AboutRating({ content }: { content: RatingContent }) {
  const { url } = agency.googleBusinessProfile;
  return (
    <section className="rc-about-rating" aria-labelledby="rc-about-rating-heading">
      <div className="rc-about-container rc-about-rating__grid">
        <div className="rc-about-rating__text">
          <p className="rc-about-eyebrow">{content.eyebrow}</p>
          <h2 className="rc-about-heading rc-about-heading--sm" id="rc-about-rating-heading">
            {content.heading}
          </h2>
          {url && (
            <a className="rc-about-link" href={url} target="_blank" rel="noopener noreferrer">
              {content.linkLabel}
              <span className="rc-visually-hidden"> (opens in a new tab)</span>
            </a>
          )}
        </div>
        <div className="rc-about-rating__score">
          <span className="rc-visually-hidden">{content.spoken}</span>
          <p className="rc-about-rating__figure" aria-hidden="true">
            <span className="rc-about-rating__number">{content.score}</span>
            <span className="rc-about-rating__scale">/ {content.scale}</span>
          </p>
          <p className="rc-about-rating__basis" aria-hidden="true">
            {content.basis}
          </p>
        </div>
      </div>
    </section>
  );
}
