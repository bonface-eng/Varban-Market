'use client';

import { useEffect, useRef, useState } from 'react';

export default function MarketHeroVisual() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useRef(false);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const observer = new IntersectionObserver(([entry]) => {
      inView.current = entry.isIntersecting;
      setActive(inView.current && !document.hidden);
    }, { threshold: 0.15 });
    const onVisibility = () => setActive(inView.current && !document.hidden);
    observer.observe(node);
    document.addEventListener('visibilitychange', onVisibility);
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', onVisibility); };
  }, []);

  return (
    <div ref={ref} className="market-hero-visual" data-active={active} role="img" aria-label="Illustrated currency chart with candlesticks and market network">
      <svg className="market-hero-svg" viewBox="0 0 620 500" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="chart-fill" x1="90" y1="90" x2="480" y2="410" gradientUnits="userSpaceOnUse"><stop stopColor="var(--primary)" stopOpacity=".22" /><stop offset="1" stopColor="var(--primary)" stopOpacity="0" /></linearGradient>
          <filter id="panel-shadow" x="20" y="15" width="580" height="480" colorInterpolationFilters="sRGB" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="16" /></filter>
        </defs>
        <ellipse cx="318" cy="430" rx="220" ry="32" fill="#10243B" opacity=".12" filter="url(#panel-shadow)" />
        <rect className="market-hero-panel" x="42" y="34" width="536" height="410" rx="24" />
        <path className="market-chart-grid" d="M82 125H540M82 190H540M82 255H540M82 320H540M82 385H540M150 85V400M225 85V400M300 85V400M375 85V400M450 85V400M525 85V400" />
        <text x="80" y="78" fill="var(--text)" fontSize="15" fontWeight="700">EUR/USD</text>
        <text x="80" y="101" fill="var(--text-muted)" fontSize="11">Market movement · illustrative</text>
        <text x="475" y="78" fill="var(--text-muted)" fontSize="10">1D</text>
        <path d="M83 328L134 300L182 310L225 251L276 268L321 222L370 237L416 174L459 189L520 123V385H83V328Z" fill="url(#chart-fill)" />
        <g aria-hidden="true">
          <path d="M118 230V323M222 205V284M274 184V266M378 151V225M430 119V204" stroke="var(--success)" strokeWidth="2" />
          <path d="M170 212V301M326 163V250M482 104V177" stroke="var(--danger)" strokeWidth="2" />
          <rect className="market-candle up" x="109" y="257" width="18" height="42" rx="3" />
          <rect className="market-candle down" x="161" y="231" width="18" height="39" rx="3" />
          <rect className="market-candle up" x="213" y="224" width="18" height="39" rx="3" />
          <rect className="market-candle up" x="265" y="197" width="18" height="48" rx="3" />
          <rect className="market-candle down" x="317" y="184" width="18" height="38" rx="3" />
          <rect className="market-candle up" x="369" y="170" width="18" height="36" rx="3" />
          <rect className="market-candle up" x="421" y="138" width="18" height="45" rx="3" />
          <rect className="market-candle down" x="473" y="123" width="18" height="30" rx="3" />
        </g>
        <path className="market-chart-line" d="M83 329L133 301L180 310L226 253L274 266L321 222L370 237L417 176L461 189L521 122" />
        <g className="market-ticker"><rect x="423" y="103" width="112" height="31" rx="8" fill="var(--surface)" stroke="var(--border)" /><path d="M439 122L445 115L451 122" stroke="var(--success)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><text x="457" y="123" fill="var(--success)" fontSize="11" fontWeight="700">+0.42%</text></g>
        <g className="market-network" opacity=".7" stroke="var(--primary)" strokeWidth="1.5"><path d="M118 355L169 368L216 345L263 367L311 351L354 372" /><circle className="market-network-node" cx="118" cy="355" r="4" fill="var(--primary)" /><circle className="market-network-node" cx="169" cy="368" r="4" fill="var(--primary)" /><circle className="market-network-node" cx="216" cy="345" r="4" fill="var(--primary)" /><circle className="market-network-node" cx="263" cy="367" r="4" fill="var(--primary)" /><circle className="market-network-node" cx="311" cy="351" r="4" fill="var(--primary)" /><circle className="market-network-node" cx="354" cy="372" r="4" fill="var(--primary)" /></g>
      </svg>
      <span className="market-float-pair market-pair-eur" aria-hidden="true">EUR · €</span>
      <span className="market-float-pair market-pair-gbp" aria-hidden="true">GBP · £</span>
      <span className="market-float-pair market-pair-jpy" aria-hidden="true">JPY · ¥</span>
      <span className="market-float-pair market-pair-kes" aria-hidden="true">KES</span>
    </div>
  );
}
