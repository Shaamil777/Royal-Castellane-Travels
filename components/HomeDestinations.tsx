import type { ReactNode } from 'react';
import Link from 'next/link';
import type { homeContent } from '@/content/home';
import MediaImg from '@/components/MediaImg';
import SectionHeading from '@/components/SectionHeading';
import EditorialOrnament from '@/components/EditorialOrnament';

type DestinationsContent = typeof homeContent.destinations;

const CARD_SIZES = '(min-width: 1400px) 24vw, (min-width: 1200px) 25vw, (min-width: 768px) 46vw, calc(100vw - 32px)';

/** Destination carousel. `children` (the enquiry card) is rendered above the heading. */
export default function HomeDestinations({ content, children }: { content: DestinationsContent; children?: ReactNode }) {
  return (
    <div className="destination-section" id="destinations">
      <EditorialOrnament variant="compass" position="top-right" speed={1.1} />
      <div className="auto-container">
        {children}
        <div className="row align-items-center">
          <div className="col-xl-6">
            <SectionHeading heading={content.heading} />
          </div>
        </div>
      </div>
      <div className="container-fluid rc-destinations-fluid">
        <div className="row">
          <div className="col-lg-12 px-0">
            <div className="custom-swiper-slider">
              <div className="swiper destination__swiper">
                <div className="swiper-wrapper">
                  {content.items.map((item, index) => (
                    <div className="swiper-slide" key={item.name}>
                      <div className="destination-single-box wow fadeInUp">
                        <div className="destination-thumb">
                          <figure className="reveal image-anime">
                            <span
                              className="rc-parallax-layer"
                              data-parallax-group="destination"
                              data-parallax-index={index}
                            >
                              <MediaImg image={item.image} sizes={CARD_SIZES} />
                            </span>
                          </figure>
                        </div>
                        <div className="destination-content">
                          <h1><Link href={item.href}>{item.name}</Link></h1>
                          {item.description && <p>{item.description}</p>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="destination__arrow__bx">
                <button className="slider-prev" tabIndex={0} aria-label="Previous slide"><i className="fa-solid fa-angle-left"></i></button>
                <button className="slider-next" tabIndex={0} aria-label="Next slide"><i className="fa-solid fa-angle-right"></i></button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
