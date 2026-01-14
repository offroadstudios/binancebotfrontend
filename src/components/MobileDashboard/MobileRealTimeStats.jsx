import React, { useState, useCallback } from 'react';
import TickerNumber from '../TickerNumber.jsx';
import { useQuery } from '@tanstack/react-query';
import { useNetwork } from '../../contexts/NetworkContext.jsx';

/**
 * Mobile Real-Time Statistics with Slider
 * Shows key statistics: Win Rate, Profit Factor, Sharpe Ratio, etc.
 * Swipe left/right to navigate
 */
const MobileRealTimeStats = () => {
  const { activeNetwork } = useNetwork();
  const [currentIndex, setCurrentIndex] = useState(0);

  // Fetch statistics from API
  const { data: statistics } = useQuery({
    queryKey: ['statistics', activeNetwork],
    queryFn: async () => {
      try {
        const response = await fetch(`/api/statistics?network=${activeNetwork}&_t=${Date.now()}`);
        if (!response.ok) throw new Error('Failed to fetch statistics');
        return response.json();
      } catch (error) {
        console.error('Error fetching statistics:', error);
        return null;
      }
    },
    staleTime: 1000,
    refetchInterval: 10000,
  });

  const formatPercent = (v) => `${Number(v || 0).toFixed(1)}%`;
  const formatNumber = (v) => Number(v || 0).toFixed(2);

  const metrics = [
    { 
      id: 'winRate', 
      label: '🎯 WIN RATE', 
      value: statistics?.performance?.winRate || 0, 
      formatFn: formatPercent,
      color: 'text-green-400',
      description: 'Success rate'
    },
    { 
      id: 'profitFactor', 
      label: '💰 PROFIT FACTOR', 
      value: statistics?.performance?.profitFactor || 0, 
      formatFn: formatNumber,
      color: 'text-hacker-green',
      description: 'Risk/Reward'
    },
    { 
      id: 'sharpeRatio', 
      label: '📊 SHARPE RATIO', 
      value: statistics?.performance?.sharpeRatio || 0, 
      formatFn: formatNumber,
      color: 'text-yellow-400',
      description: 'Risk adjusted'
    },
    { 
      id: 'avgWin', 
      label: '📈 AVG WIN', 
      value: statistics?.performance?.averageWin || 0, 
      formatFn: (v) => `$${formatNumber(v)}`,
      color: 'text-green-400',
      description: 'Average profit'
    },
    { 
      id: 'avgLoss', 
      label: '📉 AVG LOSS', 
      value: statistics?.performance?.averageLoss || 0, 
      formatFn: (v) => `$${formatNumber(v)}`,
      color: 'text-red-400',
      description: 'Average loss'
    },
  ];

  const currentMetric = metrics[currentIndex];
  const displayColor = currentMetric.color;

  // Swipe handlers
  const [touchStart, setTouchStart] = useState(null);
  const [touchEnd, setTouchEnd] = useState(null);
  const [swiping, setSwiping] = useState(false);
  const minSwipeDistance = 30;

  const onTouchStart = (e) => {
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientX);
    setSwiping(true);
  };

  const onTouchMove = (e) => {
    if (touchStart !== null) {
      setTouchEnd(e.targetTouches[0].clientX);
    }
  };

  const onTouchEnd = () => {
    if (!touchStart || !touchEnd) {
      setSwiping(false);
      return;
    }
    const distance = touchStart - touchEnd;
    if (distance > minSwipeDistance) {
      setCurrentIndex((prev) => (prev + 1) % metrics.length);
    } else if (distance < -minSwipeDistance) {
      setCurrentIndex((prev) => (prev - 1 + metrics.length) % metrics.length);
    }
    setSwiping(false);
    setTouchStart(null);
    setTouchEnd(null);
  };

  const goToMetric = (index) => {
    setCurrentIndex(index);
  };

  const handleMetricClick = useCallback(() => {
    window.dispatchEvent(new CustomEvent('ui:details', {
      detail: {
        type: 'statistics-details',
        data: statistics
      }
    }));
  }, [statistics]);

  return (
    <div className="w-full h-full flex flex-col overflow-hidden">
      <div 
        className={`flex-1 flex items-center justify-center relative overflow-hidden select-none cursor-grab active:cursor-grabbing transition-transform duration-150 ${swiping ? 'scale-98 opacity-90' : ''}`}
        onTouchStart={(e) => {
          if (navigator.vibrate) navigator.vibrate(5);
          onTouchStart(e);
        }}
        onTouchMove={onTouchMove}
        onTouchEnd={(e) => {
          if (navigator.vibrate && touchStart !== null && touchEnd !== null && (Math.abs(touchStart - touchEnd) > 30)) {
            navigator.vibrate(10);
          }
          onTouchEnd(e);
        }}
        onClick={(e) => {
          if (navigator.vibrate) navigator.vibrate(15);
          handleMetricClick();
        }}
        style={{ touchAction: 'pan-x pan-y' }}
      >
        <div className="w-full text-center px-2">
          <div className={`${displayColor} font-hacker text-base md:text-lg mb-4 md:mb-6 font-bold tracking-wider transition-all duration-300`}>
            {currentMetric.label}
          </div>
          <div className="w-full flex items-center justify-center overflow-visible px-2">
            <div className="w-full max-w-full overflow-visible">
              <TickerNumber
                value={currentMetric.value}
                formatFn={currentMetric.formatFn}
                className={`font-hacker font-bold edgy-numbers ${displayColor} glowing-text w-full text-center transition-all duration-300`}
                color={displayColor}
                style={{ fontSize: 'clamp(2.5rem, 12vw, 6rem)' }}
              />
            </div>
          </div>
          <div className="mt-2 text-gray-400 font-hacker text-sm opacity-75">
            {currentMetric.description}
          </div>
          <div className="mt-4 text-hacker-green/50 font-hacker text-xs animate-pulse">
            Tap for details →
          </div>
        </div>
      </div>

      {/* Slider Indicators */}
      <div className="flex-shrink-0 flex justify-center items-center gap-3 py-4">
        {metrics.map((metric, index) => (
          <button
            key={metric.id}
            onClick={() => goToMetric(index)}
            className={`
              transition-all duration-300 flex items-center gap-2
              ${currentIndex === index
                ? 'w-8 h-2 bg-hacker-green rounded-full shadow-lg shadow-hacker-green/60'
                : 'w-2 h-2 bg-hacker-green/40 rounded-full hover:bg-hacker-green/60 hover:scale-110'
              }
            `}
            aria-label={metric.label}
            title={metric.label}
          >
            <span className="sr-only">{metric.label}</span>
          </button>
        ))}
      </div>
      
      {/* Swipe Hint */}
      <div className="flex-shrink-0 text-center pb-2">
        <p className="text-hacker-green/50 font-hacker text-xs">
          ← Swipe to navigate →
        </p>
      </div>
    </div>
  );
};

export default MobileRealTimeStats;

