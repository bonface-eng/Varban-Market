'use client';

import { useEffect, useRef, useState } from 'react';

type MotionPhase = 'idle' | 'waiting' | 'entering' | 'ambient';

/**
 * Self-contained responsive showcase of Skydale's desktop, tablet, and mobile
 * trading experiences. Uses progressive enhancement so devices remain visible
 * if JavaScript or IntersectionObserver is unavailable, and honors
 * prefers-reduced-motion.
 */
export default function DeviceShowcase() {
  const rootRef = useRef<HTMLDivElement>(null);
  const inViewRef = useRef(false);
  const enteredRef = useRef(false);
  const [phase, setPhase] = useState<MotionPhase>('idle');
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    if (
      typeof window === 'undefined' ||
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    let settleTimer: number | undefined;

    const startEntrance = () => {
      if (enteredRef.current) return;
      enteredRef.current = true;
      setPhase('entering');
      settleTimer = window.setTimeout(() => {
        setPhase('ambient');
      }, 980);
    };

    const rect = node.getBoundingClientRect();
    const initiallyVisible = rect.top < window.innerHeight * 0.92 && rect.bottom > 0;
    if (initiallyVisible) {
      inViewRef.current = true;
      setIsActive(!document.hidden);
      startEntrance();
    } else {
      setPhase('waiting');
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        inViewRef.current = entry.isIntersecting;
        setIsActive(entry.isIntersecting && !document.hidden);
        if (entry.isIntersecting) {
          startEntrance();
        }
      },
      { threshold: 0.14, rootMargin: '0px 0px -32px 0px' }
    );

    const handleVisibility = () => {
      setIsActive(inViewRef.current && !document.hidden);
    };

    observer.observe(node);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (settleTimer !== undefined) window.clearTimeout(settleTimer);
      observer.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className="device-showcase mt-8 sm:mt-10 lg:mt-12"
      data-phase={phase}
      data-active={isActive ? 'true' : 'false'}
    >
      <div className="device-showcase-stage relative overflow-x-clip rounded-2xl border border-[var(--border)] px-4 py-7 sm:px-8 sm:py-10 lg:px-10 lg:py-12">
        {/* Lightweight vector ambient backdrop; all IDs are unique to this component */}
        <svg
          className="device-showcase-backdrop pointer-events-none absolute inset-0 h-full w-full overflow-hidden"
          viewBox="0 0 1200 540"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="sgm-ds-glow-primary" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.16" />
              <stop offset="60%" stopColor="var(--primary)" stopOpacity="0.04" />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="sgm-ds-glow-surface" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--surface)" stopOpacity="0.72" />
              <stop offset="100%" stopColor="var(--surface)" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="sgm-ds-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--border)" stopOpacity="0.85" />
              <stop offset="50%" stopColor="var(--primary)" stopOpacity="0.28" />
              <stop offset="100%" stopColor="var(--border)" stopOpacity="0.2" />
            </linearGradient>
          </defs>
          <ellipse cx="410" cy="280" rx="390" ry="230" fill="url(#sgm-ds-glow-surface)" />
          <ellipse className="device-showcase-aura" cx="890" cy="270" rx="280" ry="230" fill="url(#sgm-ds-glow-primary)" />
          <circle cx="420" cy="290" r="248" stroke="url(#sgm-ds-ring-grad)" strokeWidth="1" strokeDasharray="4 8" opacity="0.55" />
          <circle cx="905" cy="275" r="205" stroke="url(#sgm-ds-ring-grad)" strokeWidth="1" opacity="0.45" />
        </svg>

        <div className="relative z-10 grid grid-cols-1 items-center gap-8 md:grid-cols-[1.24fr_0.76fr] md:gap-6 lg:gap-10">
          <figure className="device-showcase-item device-showcase-item--multi min-w-0">
            <div className="device-showcase-frame device-showcase-frame--multi mx-auto w-full max-w-[38rem]">
              <picture>
                <source
                  type="image/avif"
                  srcSet="/assets/sgm-multi-device-platform-480.avif 480w, /assets/sgm-multi-device-platform.avif 743w"
                  sizes="(max-width: 639px) 92vw, (max-width: 1023px) 56vw, 608px"
                />
                <source
                  type="image/webp"
                  srcSet="/assets/sgm-multi-device-platform-480.webp 480w, /assets/sgm-multi-device-platform.webp 743w"
                  sizes="(max-width: 639px) 92vw, (max-width: 1023px) 56vw, 608px"
                />
                <img
                  src="/assets/sgm-multi-device-platform.png"
                  alt="Skydale Global Market trading platform across desktop monitor, tablet, and smartphone showing charts, watchlist, and open positions"
                  width={743}
                  height={541}
                  loading="lazy"
                  decoding="async"
                  className="device-showcase-img device-showcase-img--multi h-auto w-full select-none object-contain"
                />
              </picture>
            </div>
            <figcaption className="mt-3 text-center text-xs font-medium text-[var(--text-muted)] md:text-left">
              Synchronized multi-screen workspace across desktop, tablet, and mobile.
            </figcaption>
          </figure>

          <figure className="device-showcase-item device-showcase-item--mobile min-w-0">
            <div className="device-showcase-frame device-showcase-frame--mobile mx-auto w-full max-w-[19rem] sm:max-w-[21rem] md:max-w-[23.5rem]">
              <picture>
                <source
                  type="image/avif"
                  srcSet="/assets/sgm-mobile-showcase-360.avif 360w, /assets/sgm-mobile-showcase.avif 582w"
                  sizes="(max-width: 639px) 78vw, (max-width: 1023px) 34vw, 376px"
                />
                <source
                  type="image/webp"
                  srcSet="/assets/sgm-mobile-showcase-360.webp 360w, /assets/sgm-mobile-showcase.webp 582w"
                  sizes="(max-width: 639px) 78vw, (max-width: 1023px) 34vw, 376px"
                />
                <img
                  src="/assets/sgm-mobile-showcase.png"
                  alt="Skydale Global Market mobile trading app on two smartphones showing live stock quotes and portfolio performance"
                  width={582}
                  height={683}
                  loading="lazy"
                  decoding="async"
                  className="device-showcase-img device-showcase-img--mobile h-auto w-full select-none object-contain"
                />
              </picture>
            </div>
            <figcaption className="mt-3 text-center text-xs font-medium text-[var(--text-muted)]">
              Live quotes, watchlists, and portfolio tracking on the move.
            </figcaption>
          </figure>
        </div>
      </div>
    </div>
  );
}
