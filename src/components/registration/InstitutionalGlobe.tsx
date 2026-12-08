'use client';

import React, { useEffect, useRef } from 'react';

/**
 * @fileOverview Institutional 3D Globe Component v12.0.
 * Refined for stability and visibility with hexBinMerge.
 */

export default function InstitutionalGlobe() {
  const containerRef = useRef<HTMLDivElement>(null);
  const globeInstance = useRef<any>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    
    let active = true;
    let resizeObserver: ResizeObserver | null = null;

    const initGlobe = async () => {
      try {
        const { default: Globe } = await import('globe.gl');

        if (!active || !containerRef.current) return;
        containerRef.current.innerHTML = '';

        // Institutional Data Centers
        const globalNodes = [
          { lat: -4.6796, lng: 55.4481, name: 'Victoria, SC' },
          { lat: 51.5074, lng: -0.1278, name: 'London, UK' },
          { lat: 40.7128, lng: -74.0060, name: 'New York, US' },
          { lat: 35.6762, lng: 139.6503, name: 'Tokyo, JP' },
          { lat: 1.3521, lng: 103.8198, name: 'Singapore' },
          { lat: 25.2048, lng: 55.2708, name: 'Dubai, UAE' }
        ];

        const globe = new Globe(containerRef.current, {
          rendererConfig: { alpha: true, antialias: true }
        })
          .width(containerRef.current.clientWidth)
          .height(containerRef.current.clientHeight)
          // Keep the WebGL canvas transparent so the signup panel shows through.
          .backgroundColor('rgba(0,0,0,0)')
          .showGlobe(true)
          .showAtmosphere(true)
          .atmosphereColor('#168BFF')
          .atmosphereAltitude(0.2)
          .globeImageUrl('https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg')
          .bumpImageUrl('https://unpkg.com/three-globe/example/img/earth-topology.png')
          .hexBinPointsData(globalNodes)
          .hexBinResolution(4)
          .hexMargin(0.2)
          .hexBinMerge(true)
          .hexTopColor(() => '#63C7FF')
          .hexSideColor(() => 'rgba(0, 85, 255, 0.4)')
          .hexAltitude(0.05)
          .arcsData(globalNodes.slice(1).map(node => ({
            startLat: -4.6796,
            startLng: 55.4481,
            endLat: node.lat,
            endLng: node.lng
          })))
          .arcColor(() => ['rgba(35, 126, 255, 0.25)', 'rgba(80, 190, 255, 1)'])
          .arcStroke(0.5)
          .arcDashLength(0.4)
          .arcDashGap(4)
          .arcDashAnimateTime(1500);

        const controls = globe.controls();
        controls.autoRotate = true;
        controls.autoRotateSpeed = 0.5;
        controls.enableZoom = false;

        globe.pointOfView({ lat: 15, lng: 20, altitude: 2.5 });
        
        globeInstance.current = globe;

        resizeObserver = new ResizeObserver(() => {
          if (containerRef.current && globeInstance.current) {
            globeInstance.current.width(containerRef.current.clientWidth);
            globeInstance.current.height(containerRef.current.clientHeight);
          }
        });
        resizeObserver.observe(containerRef.current);

      } catch (err) {
        console.error("Institutional Globe Failure:", err);
      }
    };

    const timer = setTimeout(initGlobe, 500);

    return () => {
      active = false;
      clearTimeout(timer);
      if (resizeObserver) resizeObserver.disconnect();
      if (containerRef.current) containerRef.current.innerHTML = '';
    };
  }, []);

  return (
    <div className="relative h-full w-full min-h-0 flex items-center justify-center overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[80%] w-[80%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500/[0.12] blur-[80px]"
      />
      <div
        ref={containerRef}
        aria-hidden="true"
        className="relative z-0 h-full min-h-0 w-full overflow-hidden [&_canvas]:block [&_canvas]:max-w-full"
      />
    </div>
  );
}