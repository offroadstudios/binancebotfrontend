import React, { useState, useCallback } from 'react';
import TickerNumber from '../TickerNumber.jsx';
import { useQuery } from '@tanstack/react-query';

/**
 * Mobile Market Analysis with Slider
 * Shows market opportunities: Top Risers, Top Fallers, Volume Spikes, VWAP Opportunities
 * Swipe left/right to navigate between opportunities
 */
const MobileMarketAnalysis = () => {
  const [currentIndex, setCurrentIndex] = useState(0);

  // Get top risers from API
  const { data: topRisersData } = useQuery({
    queryKey: ['top-risers'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/data/top-performers?type=risers&limit=10');
        if (!response.ok) throw new Error('Failed to fetch top risers');
        const data = await response.json();
        return Array.isArray(data) ? data : (Array.isArray(data.data) ? data.data : []);
      } catch (error) {
        console.error('Error fetching top risers:', error);
        return [];
      }
    },
    staleTime: 5000,
    refetchInterval: 15000,
  });

  // Get top fallers from API
  const { data: topFallersData } = useQuery({
    queryKey: ['top-fallers'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/data/top-performers?type=fallers&limit=10');
        if (!response.ok) throw new Error('Failed to fetch top fallers');
        const data = await response.json();
        return Array.isArray(data) ? data : (Array.isArray(data.data) ? data.data : []);
      } catch (error) {
        console.error('Error fetching top fallers:', error);
        return [];
      }
    },
    staleTime: 5000,
    refetchInterval: 15000,
  });

  // Get VWAP opportunities
  const { data: vwapOpportunities } = useQuery({
    queryKey: ['vwap-opportunities-market'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/trading/vwap');
        if (!response.ok) throw new Error('Failed to fetch VWAP');
        const data = await response.json();
        const opportunities = [];
        if (data.vwapData) {
          Object.keys(data.vwapData).forEach(symbol => {
            const vwap = data.vwapData[symbol];
            if (vwap && vwap.priceDistance !== null && Math.abs(vwap.priceDistance) < 0.5) {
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

  // Get market snapshot for volume spikes
  const { data: marketSnapshot } = useQuery({
    queryKey: ['market-snapshot'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/data/market-snapshot');
        if (!response.ok) throw new Error('Failed to fetch market snapshot');
        return response.json();
      } catch (error) {
        return { volumeSpikes: [] };
      }
    },
    staleTime: 5000,
    refetchInterval: 15000,
  });

  const volumeSpikes = Array.isArray(marketSnapshot?.volumeSpikes) 
    ? marketSnapshot.volumeSpikes 
    : [];

  const metrics = [
    { 
      id: 'risers', 
      label: '📈 TOP RISERS', 
      value: topRisersData?.length || 0, 
      color: 'text-green-400',
      icon: '📈',
      description: 'Bullish momentum'
    },
    { 
      id: 'fallers', 
      label: '📉 TOP FALLERS', 
      value: topFallersData?.length || 0, 
      color: 'text-red-400',
      icon: '📉',
      description: 'Bearish pressure'
    },
    { 
      id: 'volume', 
      label: '📊 VOLUME SPIKES', 
      value: volumeSpikes.length, 
      color: 'text-yellow-400',
      icon: '📊',
      description: 'High activity'
    },
    { 
      id: 'vwap', 
      label: '🎯 VWAP ENTRY', 
      value: vwapOpportunities?.count || 0, 
      color: 'text-green-400',
      icon: '🎯',
      description: 'Near VWAP'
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
    const detailType = currentMetric.id === 'risers' ? 'market-top-risers' :
                      currentMetric.id === 'fallers' ? 'market-top-fallers' :
                      currentMetric.id === 'volume' ? 'market-volume-spikes' :
                      'market-vwap-opportunities';
    
    const data = currentMetric.id === 'risers' ? { risers: topRisersData, count: topRisersData?.length || 0 } :
                 currentMetric.id === 'fallers' ? { fallers: topFallersData, count: topFallersData?.length || 0 } :
                 currentMetric.id === 'volume' ? { spikes: volumeSpikes, count: volumeSpikes.length } :
                 { opportunities: vwapOpportunities?.opportunities || [], count: vwapOpportunities?.count || 0 };
    
    window.dispatchEvent(new CustomEvent('ui:details', {
      detail: {
        type: detailType,
        data
      }
    }));
  }, [currentMetric, topRisersData, topFallersData, volumeSpikes, vwapOpportunities]);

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

export default MobileMarketAnalysis;

