'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { agency, homepageHeroIntro, homepageHeroVideo } from '@/content/agency';
import { homeContent } from '@/content/home';

export type HeroVideoSource = Readonly<{ src: string; type: string }>;

/**
 * Homepage hero. Always paints the poster image immediately with zero layout shift.
 * When a published CMS video (or static fallback source) is enabled, plays muted,
 * looped, and inline across desktop, tablet, and mobile—automatically falling back
 * to the static poster when prefers-reduced-motion or Data Saver is active or if
 * video playback fails.
 */
export default function HeroVideo({
  eyebrow = agency.location,
  lead = homepageHeroIntro,
  ctaLabel = homeContent.hero.cta.label,
  ctaHref = homeContent.hero.cta.href,
  poster: posterOverride,
  videoSources,
  videoEnabled,
  rating = agency.googleBusinessProfile.rating,
  reviewCount = agency.googleBusinessProfile.reviewCount,
}: {
  eyebrow?: string;
  lead?: string;
  ctaLabel?: string;
  ctaHref?: string;
  poster?: string;
  videoSources?: readonly HeroVideoSource[];
  videoEnabled?: boolean;
  rating?: number;
  reviewCount?: number;
} = {}) {
  const { poster: defaultPoster, sources: defaultSources } = homepageHeroVideo;
  const poster = posterOverride ?? defaultPoster;
  const sources = videoSources && videoSources.length > 0 ? videoSources : defaultSources;
  const enabled = videoEnabled ?? sources.length > 0;

  const [playVideo, setPlayVideo] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [paused, setPaused] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setVideoFailed(false);
    setVideoReady(false);
    if (!enabled || sources.length === 0) {
      setPlayVideo(false);
      return;
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    const update = () => {
      const shouldPlay = !reduce.matches && !saveData;
      setPlayVideo(shouldPlay);
      if (!shouldPlay) {
        setPaused(false);
      }
    };
    update();
    reduce.addEventListener('change', update);
    return () => {
      reduce.removeEventListener('change', update);
    };
  }, [enabled, sources]);

  useEffect(() => {
    if (!playVideo || videoFailed) return;
    const video = videoRef.current;
    if (!video) return;
    video.muted = true;
    video.defaultMuted = true;
    const attempt = video.play();
    if (attempt && typeof attempt.catch === 'function') {
      attempt.catch(() => {
        // Keep poster visible if browser blocks autoplay
        setPaused(true);
      });
    }
  }, [playVideo, videoFailed, sources]);

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play().then(
        () => setPaused(false),
        () => setPaused(true),
      );
    } else {
      video.pause();
      setPaused(true);
    }
  };

  const showVideo = playVideo && !videoFailed && sources.length > 0;

  return (
    <section
      className="rc-hero agency-home-hero"
      data-hero-video={showVideo ? (videoReady ? 'playing' : 'loading') : 'poster'}
    >
      <div
        className="rc-hero__poster"
        style={{ backgroundImage: `url(${poster})` }}
        aria-hidden="true"
      />
      {showVideo && (
        <video
          ref={videoRef}
          className="rc-hero__video"
          data-ready={videoReady ? 'true' : 'false'}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster={poster}
          aria-hidden="true"
          onLoadedData={() => setVideoReady(true)}
          onCanPlay={() => setVideoReady(true)}
          onError={() => {
            setVideoFailed(true);
            setVideoReady(false);
          }}
        >
          {sources.map((source) => (
            <source key={source.src} src={source.src} type={source.type} />
          ))}
        </video>
      )}
      <div className="auto-container rc-hero__inner">
        <p className="rc-hero__eyebrow" data-hero-anim="eyebrow">{eyebrow}</p>
        <h1 className="rc-hero__title">
          <span className="rc-hero__title-mask">
            <span className="rc-hero__title-line1" data-hero-anim="line1">Where Every Journey</span>
          </span>
          <span className="rc-hero__title-mask">
            <span className="rc-hero__title-line2" data-hero-anim="line2">Becomes Royal</span>
          </span>
        </h1>
        <p className="rc-hero__lead" data-hero-anim="lead">{lead}</p>
        <div className="rc-hero__actions header-btn" data-hero-anim="cta">
          <Link href={ctaHref}>
            {ctaLabel}
            <svg width="16" height="12" viewBox="0 0 16 12" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path fillRule="evenodd" clipRule="evenodd" d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z" fill="currentColor" />
            </svg>
          </Link>
        </div>
        <div className="rc-hero__proof-pill" data-hero-anim="proof">
          <span className="rc-hero__proof-star" aria-hidden="true">★</span>
          <p className="rc-hero__proof">
            Rated {rating.toFixed(1)} on Google · Your Journey, Our Priority
          </p>
        </div>
      </div>
      <a
        href="#destinations"
        className="rc-hero__scroll-cue"
        aria-label="Scroll to explore destinations"
        data-hero-anim="cue"
      >
        <span className="rc-hero__scroll-label">Explore</span>
        <span className="rc-hero__scroll-line" aria-hidden="true">
          <span className="rc-hero__scroll-dot" />
        </span>
      </a>
      {showVideo && (
        <button
          type="button"
          className="rc-hero__pause"
          onClick={togglePlayback}
          aria-label={paused ? 'Play background video' : 'Pause background video'}
        >
          <i className={paused ? 'fa-solid fa-play' : 'fa-solid fa-pause'} aria-hidden="true" />
        </button>
      )}
    </section>
  );
}
