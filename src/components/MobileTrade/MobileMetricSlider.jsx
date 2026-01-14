import React, { useMemo, useState } from 'react';

/**
 * MobileMetricSlider
 * - Tabs at top (one per metric)
 * - Swipe left/right to change metric
 * - Dots indicator at bottom
 */
const MobileMetricSlider = ({ metrics, currentIndex, onChangeIndex, activeNetwork, renderSlide }) => {
  const [touchStart, setTouchStart] = useState(null);
  const [touchEnd, setTouchEnd] = useState(null);
  const minSwipeDistance = 30;

  const safeMetrics = Array.isArray(metrics) ? metrics : [];
  const maxIndex = Math.max(0, safeMetrics.length - 1);
  const index = Math.min(Math.max(0, currentIndex || 0), maxIndex);

  const current = useMemo(() => {
    console.log('🔍 MobileMetricSlider - safeMetrics:', safeMetrics, 'index:', index, 'current:', safeMetrics[index]);
    return safeMetrics[index];
  }, [safeMetrics, index]);

  const onTouchStart = (e) => {
    setTouchEnd(null);
    setTouchStart(e.targetTouches?.[0]?.clientX ?? null);
  };

  const onTouchMove = (e) => {
    if (touchStart !== null) {
      setTouchEnd(e.targetTouches?.[0]?.clientX ?? null);
    }
  };

  const onTouchEnd = () => {
    if (touchStart === null || touchEnd === null || safeMetrics.length <= 1) return;
    const distance = touchStart - touchEnd;
    if (Math.abs(distance) < minSwipeDistance) return;
    if (distance > 0) {
      // swipe left -> next
      onChangeIndex((prev) => {
        const p = typeof prev === 'number' ? prev : index;
        return (p + 1) % safeMetrics.length;
      });
    } else {
      // swipe right -> prev
      onChangeIndex((prev) => {
        const p = typeof prev === 'number' ? prev : index;
        return (p - 1 + safeMetrics.length) % safeMetrics.length;
      });
    }
  };

  return (
    <div
      className="w-full h-full flex flex-col bg-black overflow-hidden"
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      {/* Compact Header with Network and Time */}
      <div className="flex items-center justify-between p-2 border-b border-hacker-green/50 bg-black">
        <div className="flex items-center gap-2">
          <div className="text-hacker-green font-hacker text-xs font-bold tracking-wider">
            ⚡ TERMINAL
          </div>
          <div className="text-hacker-green/60 font-mono text-xs">
            {new Date().toLocaleTimeString()}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Network Status */}
          <div className="flex items-center gap-1">
            <div className="w-1.5 h-1.5 bg-hacker-green rounded-full animate-pulse"></div>
            <div className="text-hacker-green/60 font-hacker text-xs uppercase tracking-wide">
              {activeNetwork?.toUpperCase() || 'MAINNET'}
            </div>
          </div>
        </div>
      </div>


      {/* Main Display - Stock Ticker Style - Full Height */}
      <div className="flex-1 flex items-center justify-center p-6 bg-gradient-to-b from-black via-gray-900/50 to-black relative">
        {/* Background Matrix Effect */}
        <div className="absolute inset-0 opacity-5">
          <div className="matrix-bg"></div>
        </div>

        {/* Neon Border Frame */}
        <div className="relative w-full max-w-2xl h-full flex items-center justify-center">
          <div className="absolute inset-0 border-2 border-hacker-green/50 rounded-lg shadow-2xl shadow-hacker-green/20 animate-pulse"></div>
          <div className="absolute inset-1 border border-hacker-green/30 rounded"></div>
          <div className="absolute inset-2 border border-hacker-green/20 rounded"></div>

          {/* Content */}
          <div className="relative z-10 w-full h-full flex items-center justify-center p-6">
            {current ? renderSlide(current) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-center">
                <div className="text-sm font-hacker text-hacker-green/80 mb-4 uppercase tracking-wider font-bold drop-shadow-lg">
                  LOADING DATA...
                </div>
                <div className="font-hacker font-black mb-6 relative">
                  <div className="text-center text-hacker-green drop-shadow-2xl">
                    <div className="text-6xl animate-pulse">⚡</div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Corner Accents */}
          <div className="absolute top-2 left-2 w-4 h-4 border-l-2 border-t-2 border-hacker-green"></div>
          <div className="absolute top-2 right-2 w-4 h-4 border-r-2 border-t-2 border-hacker-green"></div>
          <div className="absolute bottom-2 left-2 w-4 h-4 border-l-2 border-b-2 border-hacker-green"></div>
          <div className="absolute bottom-2 right-2 w-4 h-4 border-r-2 border-b-2 border-hacker-green"></div>
        </div>

      </div>

    </div>
  );
};

export default MobileMetricSlider;


