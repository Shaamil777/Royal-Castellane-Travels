import Link from 'next/link';
import type { homeContent } from '@/content/home';
import ArrowIcon from '@/components/ArrowIcon';
import EditorialOrnament from '@/components/EditorialOrnament';

type PromoContent = typeof homeContent.promo;

/** Closing call-to-action band. */
export default function HomePromo({ content }: { content: PromoContent }) {
  return (
    <div className="travelling-offer-section">
      <EditorialOrnament variant="compass" position="bottom-right" speed={0.95} />
      <div className="auto-container">
        <div className="row align-items-center">
          <div className="col-lg-9 col-md-8">
            <div className="travelling-title">
              <h2>{content.text}</h2>
            </div>
          </div>
          <div className="col-lg-3 col-md-4">
            <div className="bokking-btn defult-btn">
              <Link href={content.cta.href}>{content.cta.label}<ArrowIcon fill="white" /></Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
