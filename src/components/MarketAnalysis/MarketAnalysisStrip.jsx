import React, { useEffect, useMemo, useState, useCallback } from 'react';
import dataStream from '../../services/dataStream.js';
import { useStorageStats } from '../../hooks/useMarketData.js';
import { useQuery } from '@tanstack/react-query';
import TickerNumber from '../TickerNumber.jsx';

const MarketAnalysisStrip = () => {
  // Get top risers from API
  const { data: topRisersData, error: risersError, isLoading: isLoadingRisers } = useQuery({
    queryKey: ['top-risers'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/data/top-performers?type=risers&limit=10');
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.error || `HTTP ${response.status}`);
        }
        const data = await response.json();
        console.log('Top Risers API Response:', data);
        return data;
      } catch (error) {
        console.error('Error fetching top risers:', error);
        return [];
      }
    },
    staleTime: 5000,
    refetchInterval: 15000,
    retry: 2,
  });

  // Get top fallers from API
  const { data: topFallersData, error: fallersError, isLoading: isLoadingFallers } = useQuery({
    queryKey: ['top-fallers'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/data/top-performers?type=fallers&limit=10');
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.error || `HTTP ${response.status}`);
        }
        const data = await response.json();
        console.log('Top Fallers API Response:', data);
        return data;
      } catch (error) {
        console.error('Error fetching top fallers:', error);
        return [];
      }
    },
    staleTime: 5000,
    refetchInterval: 15000,
    retry: 2,
  });

  // Get VWAP opportunities (price near VWAP - good entry signals)
  const { data: vwapOpportunities } = useQuery({
    queryKey: ['vwap-opportunities-market'],
    queryFn: async () => {
      const response = await fetch('/api/trading/vwap');
      if (!response.ok) throw new Error('Failed to fetch VWAP');
      const data = await response.json();
      
      // Filter opportunities: price within 0.5% of VWAP
      const opportunities = [];
      if (data.vwapData) {
        Object.keys(data.vwapData).forEach(symbol => {
          const vwap = data.vwapData[symbol];
          if (vwap && vwap.priceDistance !== null && Math.abs(vwap.priceDistance) < 0.5) {
            opportunities.push({
              symbol,
              vwap: vwap.vwap,
              priceDistance: vwap.priceDistance,
              aboveVWAP: vwap.aboveVWAP,
              belowVWAP: vwap.belowVWAP
            });
          }
        });
      }
      return { opportunities, count: opportunities.length };
    },
    staleTime: 5000,
    refetchInterval: 15000,
  });

  // Get market snapshot for volume spikes
  const { data: marketSnapshot } = useQuery({
    queryKey: ['market-snapshot'],
    queryFn: async () => {
      const response = await fetch('/api/data/market-snapshot');
      if (!response.ok) throw new Error('Failed to fetch market snapshot');
      return response.json();
    },
    staleTime: 5000,
    refetchInterval: 15000,
  });

  // Format data with fallbacks - handle different response formats
  const topRisers = useMemo(() => {
    if (!topRisersData) return [];
    if (Array.isArray(topRisersData)) return topRisersData;
    if (Array.isArray(topRisersData.data)) return topRisersData.data;
    if (Array.isArray(topRisersData.risers)) return topRisersData.risers;
    if (typeof topRisersData === 'object' && topRisersData.constructor === Object) {
      // Check if it's an object with array values
      const values = Object.values(topRisersData);
      if (values.length > 0 && Array.isArray(values[0])) return values[0];
    }
    return [];
  }, [topRisersData]);

  const topFallers = useMemo(() => {
    if (!topFallersData) return [];
    if (Array.isArray(topFallersData)) return topFallersData;
    if (Array.isArray(topFallersData.data)) return topFallersData.data;
    if (Array.isArray(topFallersData.fallers)) return topFallersData.fallers;
    if (typeof topFallersData === 'object' && topFallersData.constructor === Object) {
      // Check if it's an object with array values
      const values = Object.values(topFallersData);
      if (values.length > 0 && Array.isArray(values[0])) return values[0];
    }
    return [];
  }, [topFallersData]);

  const volumeSpikes = useMemo(() => {
    if (!marketSnapshot) return [];
    if (Array.isArray(marketSnapshot.volumeSpikes)) return marketSnapshot.volumeSpikes;
    if (Array.isArray(marketSnapshot.spikes)) return marketSnapshot.spikes;
    if (Array.isArray(marketSnapshot)) return marketSnapshot;
    return [];
  }, [marketSnapshot]);

  const emitDetails = useCallback((type, data) => {
    window.dispatchEvent(new CustomEvent('ui:details', { 
      detail: { 
        type, 
        snapshot: data || {} 
      } 
    }));
  }, []);

  return (
    <div className="w-full h-full flex flex-col overflow-hidden">
      <div className="flex items-center justify-between mb-0.5 flex-shrink-0">
        <h3 className="text-hacker-green font-hacker font-bold text-2xs">📈 MARKET</h3>
      </div>
      
      {/* Market opportunities - 4 actionable boxes */}
      <div className="flex-1 min-h-0 grid grid-cols-2 gap-2 overflow-hidden">
        {/* Top Risers Box */}
        <div className="border border-hacker-green rounded bg-black flex flex-col items-center justify-center box-glow cursor-pointer hover:bg-hacker-green hover:bg-opacity-10 transition-all select-none overflow-hidden relative"
             onClick={() => emitDetails('market-top-risers', { risers: topRisers, count: topRisers.length })}>
          <div className="text-hacker-green font-hacker text-2xs mb-0.5">📈 TOP RISERS</div>
          <div className="overflow-hidden flex items-center justify-center max-w-full px-1 flex-1 min-h-0">
            <TickerNumber 
              value={topRisers.length} 
              className="font-hacker text-lg md:text-xl font-bold"
              color="text-green-400"
            />
          </div>
          <div className="text-hacker-green text-2xs font-hacker mt-0.5 opacity-75">Bullish</div>
          {/* Status bar showing market strength (positive) */}
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/50">
            <div 
              className="h-full bg-green-400 transition-all"
              style={{ 
                width: `${Math.min(100, (topRisers.length / 10) * 100)}%` 
              }}
            />
          </div>
        </div>

        {/* Top Fallers Box */}
        <div className="border border-hacker-green rounded bg-black flex flex-col items-center justify-center box-glow cursor-pointer hover:bg-hacker-green hover:bg-opacity-10 transition-all select-none overflow-hidden relative"
             onClick={() => emitDetails('market-top-fallers', { fallers: topFallers, count: topFallers.length })}>
          <div className="text-hacker-green font-hacker text-2xs mb-0.5">📉 TOP FALLERS</div>
          <div className="overflow-hidden flex items-center justify-center max-w-full px-1 flex-1 min-h-0">
            <TickerNumber 
              value={topFallers.length} 
              className="font-hacker text-lg md:text-xl font-bold"
              color="text-red-400"
            />
          </div>
          <div className="text-hacker-green text-2xs font-hacker mt-0.5 opacity-75">Bearish</div>
          {/* Status bar showing market weakness (negative) */}
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/50">
            <div 
              className="h-full bg-red-400 transition-all"
              style={{ 
                width: `${Math.min(100, (topFallers.length / 10) * 100)}%` 
              }}
            />
          </div>
        </div>

        {/* Volume Spikes Box */}
        <div className="border border-hacker-green rounded bg-black flex flex-col items-center justify-center box-glow cursor-pointer hover:bg-hacker-green hover:bg-opacity-10 transition-all select-none overflow-hidden relative"
             onClick={() => emitDetails('market-volume-spikes', { spikes: volumeSpikes, count: volumeSpikes.length })}>
          <div className="text-hacker-green font-hacker text-2xs mb-0.5">📊 VOLUME SPIKES</div>
          <div className="overflow-hidden flex items-center justify-center max-w-full px-1 flex-1 min-h-0">
            <TickerNumber 
              value={volumeSpikes.length} 
              className="font-hacker text-lg md:text-xl font-bold"
              color="text-yellow-400"
            />
          </div>
          <div className="text-hacker-green text-2xs font-hacker mt-0.5 opacity-75">Activity</div>
          {/* Status bar showing volume activity (positive) */}
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/50">
            <div 
              className="h-full bg-yellow-400 transition-all"
              style={{ 
                width: `${Math.min(100, (volumeSpikes.length / 10) * 100)}%` 
              }}
            />
          </div>
        </div>

        {/* VWAP Opportunities Box */}
        <div className="border border-hacker-green rounded bg-black flex flex-col items-center justify-center box-glow cursor-pointer hover:bg-hacker-green hover:bg-opacity-10 transition-all select-none overflow-hidden relative"
             onClick={() => emitDetails('market-vwap-opportunities', { 
               opportunities: vwapOpportunities?.opportunities || [], 
               count: vwapOpportunities?.count || 0 
             })}>
          <div className="text-hacker-green font-hacker text-2xs mb-0.5">🎯 VWAP ENTRY</div>
          <div className="overflow-hidden flex items-center justify-center max-w-full px-1 flex-1 min-h-0">
            <TickerNumber 
              value={vwapOpportunities?.count || 0} 
              className="font-hacker text-lg md:text-xl font-bold"
              color="text-green-400"
            />
          </div>
          <div className="text-hacker-green text-2xs font-hacker mt-0.5 opacity-75">Near VWAP</div>
          {/* Status bar showing entry opportunities (positive) */}
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/50">
            <div 
              className="h-full bg-green-400 transition-all"
              style={{ 
                width: `${Math.min(100, ((vwapOpportunities?.count || 0) / 10) * 100)}%` 
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

// Wrap component with React.memo to prevent unnecessary re-renders
export default React.memo(MarketAnalysisStrip);


