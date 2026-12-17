'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { homeContent } from '@/content/home';
import MediaImg from '@/components/MediaImg';
import SectionHeading from '@/components/SectionHeading';

type GalleryContent = typeof homeContent.gallery;

/**
 * Slow looping editorial photo strip with staggered rhythm, hover focus,
 * and click-to-zoom lightbox. The set is rendered three times so the loop has no seam;
 * duplicate copies are hidden from assistive technology and reduced-motion views.
 */
export default function HomeGallery({ content }: { content: GalleryContent }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const pointerDownPos = useRef<{ x: number; y: number } | null>(null);
  const itemCount = content.items.length;

  const closeLightbox = useCallback(() => setActiveIndex(null), []);
  const showPrev = useCallback(() => {
    setActiveIndex((cur) => (cur === null ? null : (cur - 1 + itemCount) % itemCount));
  }, [itemCount]);
  const showNext = useCallback(() => {
    setActiveIndex((cur) => (cur === null ? null : (cur + 1) % itemCount));
  }, [itemCount]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowLeft') showPrev();
      else if (e.key === 'ArrowRight') showNext();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeIndex, closeLightbox, showPrev, showNext]);

  const activeImage = activeIndex !== null ? content.items[activeIndex] : null;

  return (
    <div className="photography-sectoin">
      <div className="container-fluid rc-gallery-head">
        <div className="row align-items-center pb-50">
          <div className="col-lg-9 px-0">
            <SectionHeading heading={content.heading} />
          </div>
        </div>
      </div>

      <div className="container-fluid">
        <div className="row">
          <div className="col-lg-12 pl-0 pr-0">
            <div
              className="gallery-marquee"
              data-gallery-paused={activeIndex !== null ? 'true' : undefined}
            >
              <div className="gelary-track">
                {[0, 1, 2].flatMap((copy) =>
                  content.items.map((image, index) => (
                    <div
                      key={copy + '-' + index}
                      className="galary-thumb"
                      role="button"
                      tabIndex={copy === 0 ? 0 : -1}
                      aria-label={copy === 0 ? `View photo: ${image.alt || 'Travel moment'}` : undefined}
                      {...(copy > 0 ? { 'aria-hidden': true, 'data-dup': '' } : {})}
                      onPointerDown={(e) => {
                        pointerDownPos.current = { x: e.clientX, y: e.clientY };
                      }}
                      onClick={(e) => {
                        if (pointerDownPos.current) {
                          const dx = Math.abs(e.clientX - pointerDownPos.current.x);
                          const dy = Math.abs(e.clientY - pointerDownPos.current.y);
                          if (dx > 8 || dy > 8) return;
                        }
                        setActiveIndex(index);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActiveIndex(index);
                        }
                      }}
                    >
                      <span
                        className="rc-parallax-layer"
                        data-parallax-group="gallery"
                        data-parallax-index={index}
                      >
                        <MediaImg
                          image={copy === 0 ? image : { ...image, alt: '' }}
                          sizes="(min-width: 1200px) 260px, 210px"
                        />
                      </span>
                      <span className="rc-gallery-overlay" aria-hidden="true">
                        {image.alt && <span className="rc-gallery-caption">{image.alt}</span>}
                        <span className="rc-gallery-zoom">
                          <i className="fa-solid fa-expand" />
                        </span>
                      </span>
                    </div>
                  )),
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {activeImage && (
        <div
          className="rc-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={activeImage.alt || 'Gallery photo preview'}
          onClick={closeLightbox}
        >
          <div className="rc-lightbox__dialog" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="rc-lightbox__close"
              onClick={closeLightbox}
              aria-label="Close photo preview"
            >
              <i className="fa-solid fa-xmark" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="rc-lightbox__nav rc-lightbox__nav--prev"
              onClick={showPrev}
              aria-label="Previous photo"
            >
              <i className="fa-solid fa-angle-left" aria-hidden="true" />
            </button>
            <figure className="rc-lightbox__figure">
              <img
                src={activeImage.src2x || activeImage.src}
                alt={activeImage.alt}
                className="rc-lightbox__img"
              />
              {activeImage.alt && (
                <figcaption className="rc-lightbox__caption">
                  <span>{activeImage.alt}</span>
                  <span className="rc-lightbox__count">
                    {(activeIndex ?? 0) + 1} / {itemCount}
                  </span>
                </figcaption>
              )}
            </figure>
            <button
              type="button"
              className="rc-lightbox__nav rc-lightbox__nav--next"
              onClick={showNext}
              aria-label="Next photo"
            >
              <i className="fa-solid fa-angle-right" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
