'use client';

import { useEffect, useRef, useState } from 'react';

type NetworkInformationLike = {
  saveData?: boolean;
  effectiveType?: string;
  addEventListener?: (type: 'change', listener: () => void) => void;
  removeEventListener?: (type: 'change', listener: () => void) => void;
};

function shouldSkipVideoForConnection(): boolean {
  if (typeof navigator === 'undefined') return false;
  const conn = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
  if (!conn) return false;
  if (conn.saveData) return true;
  return conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g';
}

/**
 * Full-bleed atmospheric background video for the landing hero.
 * Always renders the matched poster frame first (CLS = 0, instant LCP/FCP),
 * fades the seamless video loop in once playable, and suppresses autoplay on
 * prefers-reduced-motion, Save-Data/2G connections, off-screen scroll, or
 * backgrounded tabs.
 */
export default function HeroVideoBackground() {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [allowVideo, setAllowVideo] = useState(false);
  const [isMobileSource, setIsMobileSource] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mobileMq = window.matchMedia('(max-width: 767px)');
    const conn = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;

    setIsMobileSource(mobileMq.matches);

    const evaluateEligibility = () => {
      const restricted = motionMq.matches || shouldSkipVideoForConnection();
      setAllowVideo(!restricted);
      if (restricted) {
        setVideoReady(false);
        videoRef.current?.pause();
      }
    };

    evaluateEligibility();

    motionMq.addEventListener?.('change', evaluateEligibility);
    conn?.addEventListener?.('change', evaluateEligibility);

    return () => {
      motionMq.removeEventListener?.('change', evaluateEligibility);
      conn?.removeEventListener?.('change', evaluateEligibility);
    };
  }, []);

  useEffect(() => {
    if (!allowVideo || videoFailed) return;
    const container = containerRef.current;
    const video = videoRef.current;
    if (!container || !video) return;

    let isInView = true;

    const syncPlayback = () => {
      if (!video) return;
      if (isInView && !document.hidden) {
        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            // Autoplay blocked by browser policy; remain on poster without console errors.
            setVideoReady(false);
          });
        }
      } else {
        video.pause();
      }
    };

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            ([entry]) => {
              isInView = entry.isIntersecting;
              syncPlayback();
            },
            { threshold: 0.05 }
          )
        : null;

    observer?.observe(container);
    document.addEventListener('visibilitychange', syncPlayback);
    syncPlayback();

    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', syncPlayback);
      video.pause();
    };
  }, [allowVideo, videoFailed, isMobileSource]);

  const handleFallbackError = () => {
    setVideoFailed(true);
    setVideoReady(false);
  };

  return (
    <div
      ref={containerRef}
      className="hero-video-bg pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      aria-hidden="true"
    >
      <picture className="hero-video-poster-wrap block h-full w-full">
        <source type="image/avif" srcSet="/assets/sgm-hero-poster-v1.avif" />
        <source type="image/webp" srcSet="/assets/sgm-hero-poster-v1.webp" />
        <img
          src="/assets/sgm-hero-poster-v1.jpg"
          alt=""
          width={736}
          height={414}
          decoding="sync"
          fetchPriority="high"
          className="hero-video-media h-full w-full object-cover"
        />
      </picture>

      {allowVideo && !videoFailed && (
        <video
          ref={videoRef}
          className="hero-video-media hero-video-stream absolute inset-0 h-full w-full object-cover"
          data-ready={videoReady ? 'true' : 'false'}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster="/assets/sgm-hero-poster-v1.webp"
          disablePictureInPicture
          tabIndex={-1}
          aria-hidden="true"
          onCanPlay={() => setVideoReady(true)}
          onLoadedData={() => setVideoReady(true)}
        >
          {isMobileSource ? (
            <>
              <source src="/assets/sgm-hero-bg-mobile-v1.mp4" type="video/mp4" />
              <source src="/assets/sgm-hero-bg-mobile-v1.webm" type="video/webm" onError={handleFallbackError} />
            </>
          ) : (
            <>
              <source src="/assets/sgm-hero-bg-v1.webm" type="video/webm" />
              <source src="/assets/sgm-hero-bg-v1.mp4" type="video/mp4" onError={handleFallbackError} />
            </>
          )}
        </video>
      )}

      <div className="hero-video-scrim absolute inset-0" />
      <div className="hero-video-fold-fade absolute inset-x-0 bottom-0" />
    </div>
  );
}
