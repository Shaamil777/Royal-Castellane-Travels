import Link from 'next/link';
import type { homeContent } from '@/content/home';
import ArrowIcon from '@/components/ArrowIcon';
import MediaImg from '@/components/MediaImg';
import SectionHeading from '@/components/SectionHeading';

type AboutContent = typeof homeContent.about;

/** About: two photographs (overlapping on wide screens) beside a short text block. */
export default function HomeAbout({ content }: { content: AboutContent }) {
  return (
    <div className="about-section-one">
      <div className="auto-container">
        <div className="row">
          <div className="col-xl-6">
            <div className="rc-about-media wow fadeInUp">
              <figure className="rc-about-media__back reveal image-anime">
                <span className="rc-parallax-layer" data-parallax-group="about" data-parallax-speed="back">
                  <MediaImg image={content.images.back} sizes="(min-width: 1200px) 400px, (min-width: 576px) 46vw, 0px" />
                </span>
              </figure>
              <figure className="rc-about-media__front reveal image-anime">
                <span className="rc-parallax-layer" data-parallax-group="about" data-parallax-speed="front">
                  <MediaImg image={content.images.front} sizes="(min-width: 1200px) 400px, (min-width: 576px) 46vw, calc(100vw - 40px)" />
                </span>
              </figure>
            </div>
          </div>
          <div className="col-xl-6 wow fade-up">
            <div className="about-content">
              <SectionHeading heading={content.heading}>
                <p className="section-desc">{content.body}</p>
              </SectionHeading>
              <div className="rc-about-accreditation">
                <div className="rc-iata-badge rc-iata-badge--inline">
                  <img
                    src="/assets/images/badges/iata-accredited-agent.png"
                    alt="IATA Accredited Agent"
                    width={180}
                    height={61}
                    loading="lazy"
                  />
                </div>
                <span className="rc-about-accreditation__label">
                  Officially Accredited Travel Agency
                </span>
              </div>
              <div className="about-btn wow fadeInUp" data-wow-delay="0.6s">
                <Link href={content.cta.href}>{content.cta.label}<ArrowIcon fill="white" /></Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
