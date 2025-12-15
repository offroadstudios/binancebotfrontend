import React, { useState, useMemo, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import TickerNumber from '../TickerNumber.jsx';

/**
 * Trading Improvements Component
 * Displays actionable short-term profit opportunities based on PDF strategies:
 * - Active Trailing Stops (positions with profit protection)
 * - VWAP Opportunities (good entry signals near VWAP)
 * - Confluence Aligned Signals (multi-timeframe validated trades)
 * - Entry Zones (optimal entry price ranges)
 */
const TradingImprovements = ({ onItemClick }) => {
  const [lastClickedBox, setLastClickedBox] = useState(null);
  const [previousData, setPreviousData] = useState({});
  const [animatingValues, setAnimatingValues] = useState({});
  const [displayValues, setDisplayValues] = useState({});

  // Fetch trailing stop-loss data
  const { data: trailingStopsData, error: trailingStopsError, isLoading: isLoadingTrailing } = useQuery({
    queryKey: ['trailing-stops'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/trading/trailing-stops');
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.error || `HTTP ${response.status}`);
        }
        const data = await response.json();
        return data;
      } catch (error) {
        console.error('Error fetching trailing stops:', error);
        return { positions: [], count: 0, isRunning: false, error: error.message };
      }
    },
    staleTime: 5000,
    refetchInterval: 10000,
    retry: 2,
  });

  // Fetch VWAP opportunities (symbols with price near VWAP - good entry zones)
  const { data: vwapData, error: vwapError, isLoading: isLoadingVwap } = useQuery({
    queryKey: ['vwap-opportunities'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/trading/vwap');
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.error || `HTTP ${response.status}`);
        }
        const data = await response.json();
        
        // Filter for opportunities: price within 0.5% of VWAP (good entry zone)
        const opportunities = [];
        if (data.vwapData && typeof data.vwapData === 'object') {
          Object.keys(data.vwapData).forEach(symbol => {
            const vwap = data.vwapData[symbol];
            if (vwap && typeof vwap === 'object' && vwap.priceDistance !== null && vwap.priceDistance !== undefined) {
              const distance = Math.abs(Number(vwap.priceDistance));
              if (distance < 0.5) {
                opportunities.push({
                  symbol,
                  vwap: vwap.vwap,
                  priceDistance: vwap.priceDistance,
                  aboveVWAP: vwap.aboveVWAP,
                  belowVWAP: vwap.belowVWAP
                });
              }
            }
          });
        }
        return { opportunities, count: opportunities.length };
      } catch (error) {
        console.error('Error fetching VWAP:', error);
        return { opportunities: [], count: 0, error: error.message };
      }
    },
    staleTime: 5000,
    refetchInterval: 15000,
    retry: 2,
  });

  // Fetch aligned confluence signals (ready-to-trade)
  const { data: confluenceData, error: confluenceError, isLoading: isLoadingConfluence } = useQuery({
    queryKey: ['confluence-aligned'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/trading/confluence');
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.error || `HTTP ${response.status}`);
        }
        const data = await response.json();
        
        // Filter only aligned signals (ready to trade)
        const aligned = [];
        if (data.confluenceData && typeof data.confluenceData === 'object') {
          Object.keys(data.confluenceData).forEach(symbol => {
            const signals = data.confluenceData[symbol];
            if (signals && typeof signals === 'object' && signals.alignment && 
                signals.confluence && signals.confluence.confidence >= 0.6) {
              aligned.push({
                symbol,
                ...signals
              });
            }
          });
        }
        return { aligned, count: aligned.length };
      } catch (error) {
        console.error('Error fetching confluence:', error);
        return { aligned: [], count: 0, error: error.message };
      }
    },
    staleTime: 5000,
    refetchInterval: 15000,
    retry: 2,
  });

  // Calculate display values with better error handling
  const currentData = useMemo(() => {
    // Debug logging
    if (trailingStopsError) console.warn('Trailing stops error:', trailingStopsError);
    if (vwapError) console.warn('VWAP error:', vwapError);
    if (confluenceError) console.warn('Confluence error:', confluenceError);
    
    return {
      activeTrailingStops: (trailingStopsData && !trailingStopsError) ? (trailingStopsData.count || 0) : 0,
      vwapOpportunities: (vwapData && !vwapError) ? (vwapData.count || 0) : 0,
      confluenceAligned: (confluenceData && !confluenceError) ? (confluenceData.count || 0) : 0,
      entryZones: (confluenceData && !confluenceError) ? (confluenceData.count || 0) : 0 // Entry zones based on confluence
    };
  }, [trailingStopsData, vwapData, confluenceData, trailingStopsError, vwapError, confluenceError]);

  // Initialize display values
  React.useEffect(() => {
    if (Object.keys(displayValues).length === 0) {
      setDisplayValues(currentData);
    }
  }, [currentData, displayValues]);

  // Animate number transitions
  React.useEffect(() => {
    const keys = ['activeTrailingStops', 'vwapOpportunities', 'confluenceAligned', 'entryZones'];
    const newAnimatingValues = {};
    
    keys.forEach(key => {
      if (previousData[key] !== undefined && previousData[key] !== currentData[key]) {
        newAnimatingValues[key] = true;
        setAnimatingValues(prev => ({ ...prev, [key]: true }));
        
        // Animate value
        const startValue = previousData[key];
        const endValue = currentData[key];
        const steps = 5;
        const stepDelay = 100;
        
        for (let i = 1; i <= steps; i++) {
          setTimeout(() => {
            const intermediateValue = startValue + ((endValue - startValue) * i / steps);
            setDisplayValues(prev => ({ ...prev, [key]: Math.round(intermediateValue) }));
          }, i * stepDelay);
        }
        
        setTimeout(() => {
          setAnimatingValues(prev => ({ ...prev, [key]: false }));
        }, steps * stepDelay + 200);
      }
    });
    
    setPreviousData(currentData);
  }, [currentData, previousData]);

  // Handle box clicks
  const handleBoxClick = useCallback((boxType, boxData) => {
    setLastClickedBox(boxType);
    if (onItemClick && typeof onItemClick === 'function') {
      onItemClick(`trading-${boxType}`, boxData);
    }
    // Also trigger window event for details panel
    window.dispatchEvent(new CustomEvent('ui:details', {
      detail: {
        type: `trading-${boxType}-request`,
        snapshot: boxData
      }
    }));
  }, [onItemClick]);

  return (
    <div className="w-full h-full flex flex-col overflow-hidden">
      <div className="flex items-center justify-between mb-0.5 flex-shrink-0">
        <h3 className="text-hacker-green text-2xs font-bold font-hacker glowing-text">
          🚀 OPPORTUNITIES
        </h3>
      </div>

      <div className="flex-1 min-h-0 grid grid-cols-2 gap-2 overflow-hidden">
        {/* Active Trailing Stops Box */}
        <div
          className="bg-black border border-hacker-green rounded p-1 text-center cursor-pointer hover:bg-hacker-green hover:bg-opacity-10 transition-all duration-200 flex flex-col justify-center overflow-hidden relative"
          onClick={() => handleBoxClick('trailing-stops', {
            positions: trailingStopsData?.positions || [],
            count: trailingStopsData?.count || 0,
            isRunning: trailingStopsData?.isRunning || false,
            title: 'Active Trailing Stops'
          })}
        >
          <div className="text-hacker-green text-2xs font-hacker mb-0.5">🔄 TRAILING STOPS</div>
          <div className="overflow-hidden flex items-center justify-center max-w-full px-1 flex-1 min-h-0">
            <TickerNumber 
              value={trailingStopsData?.count || 0} 
              className="font-hacker text-lg md:text-xl font-bold"
              color="text-hacker-green"
            />
          </div>
          <div className="text-hacker-green text-2xs font-hacker mt-0.5 opacity-75">
            {isLoadingTrailing ? 'Loading...' : (trailingStopsData?.isRunning ? 'Active' : 'Inactive')}
          </div>
          {/* Status bar showing priority (active positions) */}
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/50">
            <div 
              className={`h-full transition-all ${trailingStopsData?.isRunning ? 'bg-green-400' : 'bg-gray-600'}`}
              style={{ 
                width: `${Math.min(100, ((trailingStopsData?.count || 0) / 5) * 100)}%` 
              }}
            />
          </div>
        </div>

        {/* VWAP Opportunities Box */}
        <div
          className="bg-black border border-hacker-green rounded p-1 text-center cursor-pointer hover:bg-hacker-green hover:bg-opacity-10 transition-all duration-200 flex flex-col justify-center overflow-hidden relative"
          onClick={() => handleBoxClick('vwap-opportunities', {
            opportunities: vwapData?.opportunities || [],
            count: vwapData?.count || 0,
            title: 'VWAP Entry Opportunities'
          })}
        >
          <div className="text-hacker-green text-2xs font-hacker mb-0.5">📊 VWAP ZONE</div>
          <div className="overflow-hidden flex items-center justify-center max-w-full px-1 flex-1 min-h-0">
            <TickerNumber 
              value={vwapData?.count || 0} 
              className="font-hacker text-lg md:text-xl font-bold"
              color="text-green-400"
            />
          </div>
          <div className="text-hacker-green text-2xs font-hacker mt-0.5 opacity-75">
            {isLoadingVwap ? 'Loading...' : 'Near VWAP'}
          </div>
          {/* Status bar showing priority (more opportunities = higher priority) */}
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/50">
            <div 
              className="h-full bg-green-400 transition-all"
              style={{ 
                width: `${Math.min(100, ((vwapData?.count || 0) / 10) * 100)}%` 
              }}
            />
          </div>
        </div>

        {/* Confluence Aligned Signals Box */}
        <div
          className="bg-black border border-hacker-green rounded p-1 text-center cursor-pointer hover:bg-hacker-green hover:bg-opacity-10 transition-all duration-200 flex flex-col justify-center overflow-hidden relative"
          onClick={() => handleBoxClick('confluence-aligned', {
            aligned: confluenceData?.aligned || [],
            count: confluenceData?.count || 0,
            title: 'Multi-Timeframe Aligned Signals'
          })}
        >
          <div className="text-hacker-green text-2xs font-hacker mb-0.5">⚡ CONFLUENCE</div>
          <div className="overflow-hidden flex items-center justify-center max-w-full px-1 flex-1 min-h-0">
            <TickerNumber 
              value={confluenceData?.count || 0} 
              className="font-hacker text-lg md:text-xl font-bold"
              color="text-yellow-400"
            />
          </div>
          <div className="text-hacker-green text-2xs font-hacker mt-0.5 opacity-75">
            {isLoadingConfluence ? 'Loading...' : 'Ready'}
          </div>
          {/* Status bar showing priority (aligned signals = trading ready) */}
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/50">
            <div 
              className="h-full bg-yellow-400 transition-all"
              style={{ 
                width: `${Math.min(100, ((confluenceData?.count || 0) / 5) * 100)}%` 
              }}
            />
          </div>
        </div>

        {/* Entry Zones Box */}
        <div
          className="bg-black border border-hacker-green rounded p-1 text-center cursor-pointer hover:bg-hacker-green hover:bg-opacity-10 transition-all duration-200 flex flex-col justify-center overflow-hidden relative"
          onClick={() => handleBoxClick('entry-zones', {
            entryZones: confluenceData?.aligned || [],
            count: confluenceData?.count || 0,
            title: 'Optimal Entry Zones'
          })}
        >
          <div className="text-hacker-green text-2xs font-hacker mb-0.5">🎯 ENTRY ZONES</div>
          <div className="overflow-hidden flex items-center justify-center max-w-full px-1 flex-1 min-h-0">
            <TickerNumber 
              value={confluenceData?.count || 0} 
              className="font-hacker text-lg md:text-xl font-bold"
              color="text-green-400"
            />
          </div>
          <div className="text-hacker-green text-2xs font-hacker mt-0.5 opacity-75">
            {isLoadingConfluence ? 'Loading...' : 'Optimal'}
          </div>
          {/* Status bar showing priority (more zones = better opportunities) */}
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/50">
            <div 
              className="h-full bg-green-400 transition-all"
              style={{ 
                width: `${Math.min(100, ((confluenceData?.count || 0) / 5) * 100)}%` 
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default TradingImprovements;
