'use client';
import { agency } from '@/content/agency';

const STAR_PATH = 'M12 2.5l2.94 5.96 6.58.96-4.76 4.64 1.12 6.55L12 17.52l-5.88 3.09 1.12-6.55L2.48 9.42l6.58-.96z';

export type GoogleRatingContent = Readonly<{
  eyebrow: string;
  title: string;
  lede: string;
  linkLabel: string;
}>;

/**
 * Shared Google rating panel: Google icon, heading, lede, 5.0 / 5, five stars.
 * Used by the homepage (HomeTestimonials) and the About page (AboutRating).
 * Content is passed in; numbers come from agency.googleBusinessProfile.
 */
export default function GoogleRatingPanel({ content }: { content: GoogleRatingContent }) {
  const { rating, scale, url } = agency.googleBusinessProfile;
  const filled = Math.max(0, Math.min(scale, Math.round(rating)));
  return (
    <div className="rc-rating rc-observe">
      <div className="rc-rating__intro">
        <p className="rc-rating__source">
          <i className="fa-brands fa-google" aria-hidden="true"></i>
          <span>{content.eyebrow}</span>
        </p>
        <h2 className="rc-rating__title">{content.title}</h2>
        <p className="rc-rating__lede">{content.lede}</p>
        {url && (
          <a className="rc-rating__link" href={url} target="_blank" rel="noopener noreferrer">
            {content.linkLabel}
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
              <path d="M3 11L11 3M5 3h6v6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
        )}
      </div>
      <div className="rc-rating__score-col">
        <div className="rc-rating__score">
          <span className="rc-rating__number">{rating.toFixed(1)}</span>
          <span className="rc-rating__scale">/ {scale}</span>
        </div>
          <div className="rc-rating__stars" role="img" aria-label={`${rating.toFixed(1)} out of ${scale} stars`}>
            {Array.from({ length: scale }, (_, i) => (
              <svg
                key={i}
                className={i < filled ? 'rc-star' : 'rc-star rc-star--empty'}
                style={{ ['--i' as string]: i }}
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path d={STAR_PATH} />
              </svg>
            ))}
          </div>
        </div>
        <div className="rc-rating__accreditation">
          <img
            src="/assets/images/badges/iata-accredited-agent.png"
            alt="IATA Accredited Agent"
            width={148}
            height={50}
            loading="lazy"
          />
          <span className="rc-rating__accreditation-text">
            IATA Accredited Travel Agency
          </span>
        </div>
      </div>
  );
}
