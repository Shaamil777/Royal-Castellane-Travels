import type { homeContent } from '@/content/home';
import MediaImg from '@/components/MediaImg';
import SectionHeading from '@/components/SectionHeading';
import EditorialOrnament from '@/components/EditorialOrnament';

type GalleryContent = typeof homeContent.gallery;

/**
 * Slow looping photo strip. The set is rendered three times so the loop has no seam;
 * the copies are hidden from assistive technology and from the reduced-motion view.
 */
export default function HomeGallery({ content }: { content: GalleryContent }) {
  return (
    <div className="photography-sectoin">
      <EditorialOrnament variant="routes" position="top-right" speed={1} />
      <div className="auto-container">
        <div className="row align-items-center pb-50">
          <div className="col-lg-9">
            <SectionHeading heading={content.heading} />
          </div>
        </div>
      </div>
      <div className="container-fluid">
        <div className="row">
          <div className="col-lg-12 pl-0 pr-0">
            <div className="gallery-marquee">
              <div className="gelary-track">
                {[0, 1, 2].flatMap((copy) =>
                  content.items.map((image, index) => (
                    <div
                      key={copy + '-' + index}
                      className="galary-thumb"
                      {...(copy > 0 ? { 'aria-hidden': true, 'data-dup': '' } : {})}
                    >
                      <span
                        className="rc-parallax-layer"
                        data-parallax-group="gallery"
                        data-parallax-index={index}
                      >
                        <MediaImg image={copy === 0 ? image : { ...image, alt: '' }} sizes="(min-width: 1200px) 250px, 200px" />
                      </span>
                    </div>
                  )),
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
