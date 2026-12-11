'use client';

import { useEffect, useRef, useState } from 'react';

type NetworkInformationLike = {
  saveData?: boolean;
  effectiveType?: string;
  addEventListener?: (type: 'change', listener: () => void) => void;
  removeEventListener?: (type: 'change', listener: () => void) => void;
};

function shouldSkipVideoForDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const conn = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
  if (conn?.saveData) return true;
  if (conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g') return true;
  const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  if (typeof deviceMemory === 'number' && deviceMemory <= 2) return true;
  return false;
}

/**
 * Full-bleed atmospheric background video for the landing hero.
 * Always renders the matched poster frame first (CLS = 0, instant LCP/FCP),
 * serves the lightweight mobile stream to phones/tablets (<=1024px or coarse pointer),
 * fades the seamless loop in once playable, and suppresses autoplay on
 * prefers-reduced-motion, Save-Data/2G, low-memory devices, off-screen scroll,
 * or backgrounded tabs.
 */
export default function HeroVideoBackground() {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [allowVideo, setAllowVideo] = useState(false);
  const [isMobileOrTablet, setIsMobileOrTablet] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mobileTabletMq = window.matchMedia('(max-width: 1024px), (pointer: coarse)');
    const conn = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;

    setIsMobileOrTablet(mobileTabletMq.matches);

    const evaluateEligibility = () => {
      const restricted = motionMq.matches || shouldSkipVideoForDevice();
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
    let debounceTimer: number | undefined;

    const applyPlayback = () => {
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

    const scheduleSync = () => {
      if (debounceTimer !== undefined) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(applyPlayback, 100);
    };

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            ([entry]) => {
              isInView = entry.isIntersecting;
              scheduleSync();
            },
            { threshold: 0.05 }
          )
        : null;

    observer?.observe(container);
    document.addEventListener('visibilitychange', scheduleSync);
    applyPlayback();

    return () => {
      if (debounceTimer !== undefined) window.clearTimeout(debounceTimer);
      observer?.disconnect();
      document.removeEventListener('visibilitychange', scheduleSync);
      video.pause();
    };
  }, [allowVideo, videoFailed, isMobileOrTablet]);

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
          preload={isMobileOrTablet ? 'none' : 'metadata'}
          poster="/assets/sgm-hero-poster-v1.webp"
          disablePictureInPicture
          tabIndex={-1}
          aria-hidden="true"
          onCanPlay={() => setVideoReady(true)}
          onLoadedData={() => setVideoReady(true)}
        >
          {isMobileOrTablet ? (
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
