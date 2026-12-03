import GoogleRatingPanel from '@/components/GoogleRatingPanel';
import type { GoogleRatingContent } from '@/components/GoogleRatingPanel';

type RatingContent = GoogleRatingContent;

/**
 * Google rating section on the About page.
 * Uses the same GoogleRatingPanel and wrapper structure as the homepage so the two sections are
 * visually identical. Content labels are passed in from content/about.ts.
 */
export default function AboutRating({ content }: { content: RatingContent }) {
  return (
    <section
      className="testimonial-sectoin testimonial-sectoin--summary rc-about-rating-section"
      aria-label="Google rating"
    >
      <div className="auto-container">
        <div className="row">
          <div className="col-12">
            <GoogleRatingPanel content={content} />
          </div>
        </div>
      </div>
    </section>
  );
}
