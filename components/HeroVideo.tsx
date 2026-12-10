'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { agency, homepageHeroIntro, homepageHeroVideo } from '@/content/agency';
import { homeContent } from '@/content/home';

/**
 * Homepage hero. Always paints the poster. The video only mounts on wide
 * screens, without reduced motion or data saver, and only if sources exist.
 */
export default function HeroVideo({
  eyebrow = agency.location,
  lead = homepageHeroIntro,
  ctaLabel = homeContent.hero.cta.label,
  ctaHref = homeContent.hero.cta.href,
  poster: posterOverride,
  rating = agency.googleBusinessProfile.rating,
  reviewCount = agency.googleBusinessProfile.reviewCount,
}: {
  eyebrow?: string;
  lead?: string;
  ctaLabel?: string;
  ctaHref?: string;
  poster?: string;
  rating?: number;
  reviewCount?: number;
} = {}) {
  const { poster: defaultPoster, sources } = homepageHeroVideo;
  const poster = posterOverride ?? defaultPoster;
  const [playVideo, setPlayVideo] = useState(false);
  const [paused, setPaused] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (sources.length === 0) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const wide = window.matchMedia('(min-width: 768px)');
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    const update = () => setPlayVideo(wide.matches && !reduce.matches && !saveData);
    update();
    reduce.addEventListener('change', update);
    wide.addEventListener('change', update);
    return () => {
      reduce.removeEventListener('change', update);
      wide.removeEventListener('change', update);
    };
  }, [sources.length]);

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play();
      setPaused(false);
    } else {
      video.pause();
      setPaused(true);
    }
  };

  return (
    <section className="rc-hero agency-home-hero" style={{ backgroundImage: `url(${poster})` }}>
      {playVideo && (
        <video
          ref={videoRef}
          className="rc-hero__video"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster={poster}
          aria-hidden="true"
        >
          {sources.map((source) => (
            <source key={source.src} src={source.src} type={source.type} />
          ))}
        </video>
      )}
      <div className="rc-hero__shade" aria-hidden="true" />
      <div className="auto-container rc-hero__inner">
        <p className="rc-hero__eyebrow">{eyebrow}</p>
        <h1 className="rc-hero__title">
          <span className="rc-hero__title-line1">Where Every Journey</span>
          <br className="rc-hero__title-br" />
          <span className="rc-hero__title-line2">Becomes Royal</span>
        </h1>
        <p className="rc-hero__lead">{lead}</p>
        <div className="rc-hero__actions header-btn">
          <Link href={ctaHref}>
            {ctaLabel}
            <svg width="16" height="12" viewBox="0 0 16 12" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path fillRule="evenodd" clipRule="evenodd" d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z" fill="currentColor" />
            </svg>
          </Link>
        </div>
        <p className="rc-hero__proof">
          Rated {rating.toFixed(1)} on Google · Your Journey, Our Priority
        </p>
      </div>
      {playVideo && (
        <button type="button" className="rc-hero__pause" onClick={togglePlayback} aria-label={paused ? 'Play background video' : 'Pause background video'}>
          <i className={paused ? 'fa-solid fa-play' : 'fa-solid fa-pause'} aria-hidden="true" />
        </button>
      )}
    </section>
  );
}