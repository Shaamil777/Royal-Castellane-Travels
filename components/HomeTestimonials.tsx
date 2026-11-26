'use client';
import { agency, homepageMedia } from '@/content/agency';
import type { Testimonial } from '@/content/agency';

const STAR_PATH = 'M12 2.5l2.94 5.96 6.58.96-4.76 4.64 1.12 6.55L12 17.52l-5.88 3.09 1.12-6.55L2.48 9.42l6.58-.96z';

/**
 * Verified Google rating shown as the centrepiece. Uses only agency.googleBusinessProfile,
 * so nothing here is invented. The link renders only once a profile URL is configured.
 */
type RatingContent = Readonly<{ eyebrow: string; title: string; lede: string; linkLabel: string }>;

function GoogleRatingPanel({ content }: { content: RatingContent }) {
  const { rating, scale, reviewCount, url } = agency.googleBusinessProfile;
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
        <p className="rc-rating__basis">Based on {reviewCount} Google reviews</p>
      </div>
    </div>
  );
}function GoogleSummary() {
  const { rating, scale, reviewCount, url } = agency.googleBusinessProfile;
  return (
    <div className="testi-left-wrpper tp-panel-pin">
      <div className="section-main-title">
        <div className="section-title">
          <h1 className="text-effect text-white"><span>testimonial</span> reviews and</h1>
          <h1 className="text-effect text-white">testimonials</h1>
        </div>
      </div>
      <div className="testi-counter wow fadeInUp">
        <div className="counter-single-box ">
          <div className="counter-title">
            <h2>{rating.toFixed(1)}</h2>
          </div>
          <div className="counter-des">
            <p>Out of {scale}</p>
          </div>
        </div>
        <div className="counter-single-box">
          <div className="counter-title">
            <h2>{reviewCount}</h2>
          </div>
          <div className="counter-des">
            <p>Google reviews</p>
          </div>
        </div>
      </div>
      <div className="client-card wow fadeInUp">
        <div className="client-text">
          {url ? (
            <a href={url} target="_blank" rel="noopener noreferrer">
              <h2>Google Business Profile</h2>
            </a>
          ) : (
            <h2>Google Business Profile</h2>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Homepage reviews section. With no individual testimonials it shows only the verified
 * Google rating. With testimonials it restores the pinned card stack.
 */
export default function HomeTestimonials({ testimonials, rating }: { testimonials: readonly Testimonial[]; rating: RatingContent }) {
  if (testimonials.length === 0) {
    return (
      <div className="testimonial-sectoin testimonial-sectoin--summary">
        <div className="auto-container">
          <div className="row">
            <div className="col-12">
              <GoogleRatingPanel content={rating} />
            </div>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="testimonial-sectoin tp-panel-pin-area">
      <div className="auto-container">
        <div className="row">
          <div className="col-xl-6 col-lg-6 col-md-12">
            <GoogleSummary />
          </div>
          <div className="col-xl-6 col-lg-6 col-md-12">
            {testimonials.map((item) => (
              <div key={item.author + item.quote} className="single-testi-box tp-panel-pin">
                <div className="testi-arrwo">
                  <img src={homepageMedia.testimonialQuote} alt="" />
                </div>
                <div className="testi-inner-bx">
                  {item.title && <h2 className="testi-title">{item.title}</h2>}
                  {typeof item.rating === 'number' && (
                    <div className="testi-ratting" role="img" aria-label={`${item.rating} out of 5 stars`}>
                      <ul>
                        {Array.from({ length: Math.max(0, Math.min(5, Math.round(item.rating))) }, (_, i) => (
                          <li key={i}><i className="fa-solid fa-star"></i></li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="testi-desc">
                    <p className="desc">{item.quote}</p>
                  </div>
                  <div className="testi-autor-box">
                    <div className="testi-autor">
                      <span className="sample-review-icon" aria-hidden="true"><i className="fa-regular fa-user"></i></span>
                    </div>
                    <div className="testi-autor-content">
                      <h3 className="autor-title">{item.author}</h3>
                      {item.detail && <p className="autor-desi">{item.detail}</p>}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
