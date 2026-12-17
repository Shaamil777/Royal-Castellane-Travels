import type { ReactNode } from 'react';
import Link from 'next/link';
import type { homeContent } from '@/content/home';
import MediaImg from '@/components/MediaImg';
import SectionHeading from '@/components/SectionHeading';

type DestinationsContent = typeof homeContent.destinations;

const CARD_SIZES = '(min-width: 1400px) 24vw, (min-width: 1200px) 25vw, (min-width: 768px) 46vw, calc(100vw - 32px)';

/** Destination carousel. `children` (the enquiry card) is rendered above the heading. */
export default function HomeDestinations({ content, children }: { content: DestinationsContent; children?: ReactNode }) {
  return (
    <div className="destination-section" id="destinations">
      <div className="rc-cloud-curtain" aria-hidden="true">
        <div className="rc-cloud-curtain__layer rc-cloud-curtain__layer--back">
          <div className="rc-cloud-curtain__track">
            <img src="/assets/images/clouds/cloud-2.webp" alt="" width={2000} height={543} decoding="async" />
            <img src="/assets/images/clouds/cloud-1.webp" alt="" width={2000} height={543} decoding="async" />
            <img src="/assets/images/clouds/cloud-2.webp" alt="" width={2000} height={543} decoding="async" />
            <img src="/assets/images/clouds/cloud-1.webp" alt="" width={2000} height={543} decoding="async" />
          </div>
        </div>
        <div className="rc-cloud-curtain__layer rc-cloud-curtain__layer--mid">
          <div className="rc-cloud-curtain__track">
            <img src="/assets/images/clouds/cloud-1.webp" alt="" width={2000} height={543} decoding="async" />
            <img src="/assets/images/clouds/cloud-2.webp" alt="" width={2000} height={543} decoding="async" />
            <img src="/assets/images/clouds/cloud-1.webp" alt="" width={2000} height={543} decoding="async" />
            <img src="/assets/images/clouds/cloud-2.webp" alt="" width={2000} height={543} decoding="async" />
          </div>
        </div>
        <div className="rc-cloud-curtain__layer rc-cloud-curtain__layer--front">
          <div className="rc-cloud-curtain__track">
            <img src="/assets/images/clouds/cloud-1.webp" alt="" width={2000} height={543} decoding="async" />
            <img src="/assets/images/clouds/cloud-2.webp" alt="" width={2000} height={543} decoding="async" />
            <img src="/assets/images/clouds/cloud-1.webp" alt="" width={2000} height={543} decoding="async" />
            <img src="/assets/images/clouds/cloud-2.webp" alt="" width={2000} height={543} decoding="async" />
          </div>
        </div>
        <div className="rc-cloud-curtain__fade" />
      </div>
      <div className="auto-container">
        {children}
      </div>
      <div className="rc-destinations-stage">
        <div className="container-fluid rc-destinations-fluid">
          <div className="row align-items-center">
            <div className="col-xl-6 px-0">
              <SectionHeading heading={content.heading} />
            </div>
          </div>
          <div className="row">
            <div className="col-lg-12 px-0">
              <div className="custom-swiper-slider">
                <div className="swiper destination__swiper">
                  <div className="swiper-wrapper">
                    {content.items.map((item, index) => (
                      <div className="swiper-slide" key={item.name}>
                        <div className="destination-single-box">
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
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
