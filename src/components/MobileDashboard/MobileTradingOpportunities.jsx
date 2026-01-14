import React, { useState, useCallback } from 'react';
import TickerNumber from '../TickerNumber.jsx';
import { useQuery } from '@tanstack/react-query';

/**
 * Mobile Trading Opportunities with Slider
 * Shows trading opportunities: Trailing Stops, VWAP, Confluence, Entry Zones
 * Swipe left/right to navigate
 */
const MobileTradingOpportunities = () => {
  const [currentIndex, setCurrentIndex] = useState(0);

  // Fetch trailing stops
  const { data: trailingStopsData } = useQuery({
    queryKey: ['trailing-stops'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/trading/trailing-stops');
        if (!response.ok) throw new Error('Failed to fetch trailing stops');
        return response.json();
      } catch (error) {
        return { positions: [], count: 0, isRunning: false };
      }
    },
    staleTime: 5000,
    refetchInterval: 10000,
  });

  // Fetch VWAP opportunities
  const { data: vwapData } = useQuery({
    queryKey: ['vwap-opportunities'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/trading/vwap');
        if (!response.ok) throw new Error('Failed to fetch VWAP');
        const data = await response.json();
        const opportunities = [];
        if (data.vwapData) {
          Object.keys(data.vwapData).forEach(symbol => {
            const vwap = data.vwapData[symbol];
            if (vwap && Math.abs(vwap.priceDistance || 0) < 0.5) {
              opportunities.push({ symbol, ...vwap });
            }
          });
        }
        return { opportunities, count: opportunities.length };
      } catch (error) {
        return { opportunities: [], count: 0 };
      }
    },
    staleTime: 5000,
    refetchInterval: 15000,
  });

  // Fetch confluence signals
  const { data: confluenceData } = useQuery({
    queryKey: ['confluence-aligned'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/trading/confluence');
        if (!response.ok) throw new Error('Failed to fetch confluence');
        const data = await response.json();
        const aligned = [];
        if (data.confluenceData) {
          Object.keys(data.confluenceData).forEach(symbol => {
            const signals = data.confluenceData[symbol];
            if (signals?.alignment && signals?.confluence?.confidence >= 0.6) {
              aligned.push({ symbol, ...signals });
            }
          });
        }
        return { aligned, count: aligned.length };
      } catch (error) {
        return { aligned: [], count: 0 };
      }
    },
    staleTime: 5000,
    refetchInterval: 15000,
  });

  const metrics = [
    { 
      id: 'trailing', 
      label: '🔄 TRAILING STOPS', 
      value: trailingStopsData?.count || 0, 
      color: 'text-hacker-green',
      description: trailingStopsData?.isRunning ? 'Active' : 'Inactive',
      data: trailingStopsData
    },
    { 
      id: 'vwap', 
      label: '📊 VWAP ZONE', 
      value: vwapData?.count || 0, 
      color: 'text-green-400',
      description: 'Near VWAP',
      data: vwapData
    },
    { 
      id: 'confluence', 
      label: '⚡ CONFLUENCE', 
      value: confluenceData?.count || 0, 
      color: 'text-yellow-400',
      description: 'Ready',
      data: confluenceData
    },
    { 
      id: 'entry', 
      label: '🎯 ENTRY ZONES', 
      value: confluenceData?.count || 0, 
      color: 'text-green-400',
      description: 'Optimal',
      data: confluenceData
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
    const detailType = `trading-${currentMetric.id}-request`;
    window.dispatchEvent(new CustomEvent('ui:details', {
      detail: {
        type: detailType,
        snapshot: currentMetric.data
      }
    }));
  }, [currentMetric]);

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

export default MobileTradingOpportunities;

