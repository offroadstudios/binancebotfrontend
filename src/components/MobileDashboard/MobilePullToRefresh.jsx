import React, { useState, useRef, useEffect } from 'react';

/**
 * Mobile Pull-to-Refresh Component
 * Provides pull-to-refresh functionality for mobile screens
 */
const MobilePullToRefresh = ({ onRefresh, children, disabled = false }) => {
  const [isPulling, setIsPulling] = useState(false);
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const startYRef = useRef(0);
  const containerRef = useRef(null);
  const PULL_THRESHOLD = 80;
  const MAX_PULL = 120;

  const handleTouchStart = (e) => {
    if (disabled || isRefreshing) return;
    const scrollTop = containerRef.current?.scrollTop || 0;
    // Only allow pull if at top of scroll
    if (scrollTop === 0) {
      startYRef.current = e.touches[0].clientY;
      setIsPulling(true);
    }
  };

  const handleTouchMove = (e) => {
    if (!isPulling || disabled || isRefreshing) return;
    
    const currentY = e.touches[0].clientY;
    const deltaY = currentY - startYRef.current;
    
    if (deltaY > 0) {
      const distance = Math.min(deltaY * 0.5, MAX_PULL);
      setPullDistance(distance);
      
      if (distance > PULL_THRESHOLD && navigator.vibrate) {
        navigator.vibrate(5);
      }
      
      e.preventDefault();
    }
  };

  const handleTouchEnd = async () => {
    if (!isPulling || disabled || isRefreshing) return;
    
    if (pullDistance >= PULL_THRESHOLD && onRefresh) {
      setIsRefreshing(true);
      try {
        await onRefresh();
      } finally {
        setIsRefreshing(false);
        setPullDistance(0);
      }
    } else {
      // Spring back
      setPullDistance(0);
    }
    
    setIsPulling(false);
  };

  const pullProgress = Math.min(pullDistance / PULL_THRESHOLD, 1);
  const shouldTrigger = pullDistance >= PULL_THRESHOLD;

  return (
    <div
      ref={containerRef}
      className="relative overflow-y-auto h-full"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      style={{ WebkitOverflowScrolling: 'touch' }}
    >
      {/* Pull Indicator */}
      <div
        className="absolute top-0 left-0 right-0 flex items-center justify-center transition-all duration-200"
        style={{
          transform: `translateY(${Math.max(0, pullDistance - 40)}px)`,
          opacity: pullDistance > 10 ? 1 : 0,
          height: '60px',
        }}
      >
        {isRefreshing ? (
          <div className="flex flex-col items-center gap-2">
            <div className="w-6 h-6 border-2 border-hacker-green border-t-transparent rounded-full animate-spin"></div>
            <span className="text-hacker-green font-hacker text-xs">Refreshing...</span>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <div
              className="text-2xl transition-transform duration-200"
              style={{
                transform: `rotate(${pullProgress * 180}deg) scale(${0.5 + pullProgress * 0.5})`,
              }}
            >
              {shouldTrigger ? '⬇️' : '⬇️'}
            </div>
            <span className={`text-hacker-green font-hacker text-xs transition-colors ${shouldTrigger ? 'text-hacker-green' : 'text-hacker-green/50'}`}>
              {shouldTrigger ? 'Release to refresh' : 'Pull to refresh'}
            </span>
          </div>
        )}
      </div>

      {/* Content */}
      <div style={{ paddingTop: pullDistance > 0 ? '60px' : '0', transition: isPulling ? 'none' : 'padding-top 0.3s' }}>
        {children}
      </div>
    </div>
  );
};

export default MobilePullToRefresh;

