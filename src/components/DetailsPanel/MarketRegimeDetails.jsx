import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import TickerNumber from '../TickerNumber.jsx';

/**
 * Market Regime Details Component
 * Shows detailed market regime analysis and features
 */
const MarketRegimeDetails = ({ details }) => {
  const [liveData, setLiveData] = useState(null);

  // Fetch market regime state from API
  const { data: regimeData, isLoading, error } = useQuery({
    queryKey: ['market-regime-details'],
    queryFn: async () => {
      const response = await fetch('/api/market-regime/state');
      if (!response.ok) throw new Error('Failed to fetch market regime');
      const data = await response.json();
      return data.success ? data.data : null;
    },
    staleTime: 30000, // 30 seconds
    refetchInterval: 60000, // 1 minute
  });

  // Fetch market regime history
  const { data: regimeHistory } = useQuery({
    queryKey: ['market-regime-history'],
    queryFn: async () => {
      const response = await fetch('/api/market-regime/history?limit=10');
      if (!response.ok) throw new Error('Failed to fetch regime history');
      const data = await response.json();
      return data.success ? data.data : [];
    },
    staleTime: 60000, // 1 minute
    refetchInterval: 120000, // 2 minutes
  });

  // Fetch market features
  const { data: marketFeatures } = useQuery({
    queryKey: ['market-regime-features'],
    queryFn: async () => {
      const response = await fetch('/api/market-regime/features');
      if (!response.ok) throw new Error('Failed to fetch market features');
      const data = await response.json();
      return data.success ? data.data : null;
    },
    staleTime: 30000,
    refetchInterval: 60000,
  });

  const data = regimeData || details || {};
  const features = marketFeatures || data.features || {};

  const getRegimeColor = (regime) => {
    switch (regime?.toUpperCase()) {
      case 'TREND':
        return 'text-green-400';
      case 'RANGE':
        return 'text-blue-400';
      case 'CHOP':
        return 'text-yellow-400';
      case 'VOLATILITY_EXPLOSION':
        return 'text-red-400';
      case 'RISK_OFF':
        return 'text-purple-400';
      default:
        return 'text-gray-400';
    }
  };

  const getRegimeIcon = (regime) => {
    switch (regime?.toUpperCase()) {
      case 'TREND':
        return '📈';
      case 'RANGE':
        return '🔄';
      case 'CHOP':
        return '🌊';
      case 'VOLATILITY_EXPLOSION':
        return '💥';
      case 'RISK_OFF':
        return '🛡️';
      default:
        return '❓';
    }
  };

  const getConfidenceColor = (confidence) => {
    if (confidence >= 0.8) return 'text-green-400';
    if (confidence >= 0.6) return 'text-yellow-400';
    if (confidence >= 0.4) return 'text-orange-400';
    return 'text-red-400';
  };

  if (isLoading && !data.regime) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-hacker-green text-sm font-hacker animate-pulse">
          Loading Market Regime Details...
        </div>
      </div>
    );
  }

  if (error && !data.regime) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-red-400 text-sm font-hacker">
          Failed to load Market Regime data
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-4 space-y-4">
      {/* Header */}
      <div className="text-hacker-green font-hacker text-lg font-bold mb-4">
        📊 Market Regime Analysis
      </div>

      {/* Current Regime */}
      <div className="border-2 border-hacker-green rounded bg-black/30 p-4">
        <div className="text-hacker-green font-hacker text-sm font-bold mb-3">
          Current Market Regime
        </div>
        <div className="flex items-center justify-center space-x-6">
          <div className="text-center">
            <div className={`text-6xl mb-2 ${getRegimeColor(data.regime)}`}>
              {getRegimeIcon(data.regime)}
            </div>
            <div className={`text-xl font-bold font-hacker ${getRegimeColor(data.regime)}`}>
              {data.regime || 'UNKNOWN'}
            </div>
          </div>
          <div className="text-center">
            <div className={`text-3xl font-mono font-bold mb-2 ${getConfidenceColor(data.confidence)}`}>
              {(data.confidence * 100).toFixed(1)}%
            </div>
            <div className="text-sm text-gray-300">Confidence</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-mono text-blue-400 mb-2">
              {data.model_count || 1}
            </div>
            <div className="text-sm text-gray-300">Models</div>
          </div>
        </div>
        <div className="mt-4 text-center text-xs text-gray-400">
          Last Updated: {data.computed_at ? new Date(data.computed_at).toLocaleString() : 'Unknown'}
        </div>
      </div>

      {/* Key Features */}
      <div className="border-2 border-hacker-green rounded bg-black/30 p-4">
        <div className="text-hacker-green font-hacker text-sm font-bold mb-3">
          Key Market Features
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <div className="text-center">
            <div className="text-lg font-mono text-green-400 mb-1">
              {(features.vol_1h_normalized * 100).toFixed(1)}%
            </div>
            <div className="text-xs text-gray-300">Volatility (1H)</div>
          </div>

          <div className="text-center">
            <div className="text-lg font-mono text-blue-400 mb-1">
              {features.vol_expansion_1h_4h?.toFixed(2) || 'N/A'}
            </div>
            <div className="text-xs text-gray-300">Vol Expansion</div>
          </div>

          <div className="text-center">
            <div className="text-lg font-mono text-purple-400 mb-1">
              {(features.trend_sma_alignment * 100).toFixed(1)}%
            </div>
            <div className="text-xs text-gray-300">Trend Alignment</div>
          </div>

          <div className="text-center">
            <div className="text-lg font-mono text-yellow-400 mb-1">
              {(features.trend_strength * 100).toFixed(1)}%
            </div>
            <div className="text-xs text-gray-300">Trend Strength</div>
          </div>

          <div className="text-center">
            <div className="text-lg font-mono text-cyan-400 mb-1">
              {(features.market_breadth * 100).toFixed(1)}%
            </div>
            <div className="text-xs text-gray-300">Market Breadth</div>
          </div>

          <div className="text-center">
            <div className="text-lg font-mono text-orange-400 mb-1">
              {(features.funding_bias * 100).toFixed(1)}%
            </div>
            <div className="text-xs text-gray-300">Funding Bias</div>
          </div>
        </div>
      </div>

      {/* Detailed Features */}
      <div className="border-2 border-hacker-green rounded bg-black/30 p-4">
        <div className="text-hacker-green font-hacker text-sm font-bold mb-3">
          Detailed Technical Indicators
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <div className="text-sm font-bold text-gray-300 mb-2">Volatility Metrics</div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-400">1H Normalized:</span>
                <span className="font-mono text-green-400">{(features.vol_1h_normalized * 100).toFixed(2)}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">4H Normalized:</span>
                <span className="font-mono text-green-400">{(features.vol_4h_normalized * 100).toFixed(2)}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">24H Normalized:</span>
                <span className="font-mono text-green-400">{(features.vol_24h_normalized * 100).toFixed(2)}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">1H/4H Expansion:</span>
                <span className="font-mono text-blue-400">{features.vol_expansion_1h_4h?.toFixed(2) || 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">4H/24H Expansion:</span>
                <span className="font-mono text-blue-400">{features.vol_expansion_4h_24h?.toFixed(2) || 'N/A'}</span>
              </div>
            </div>
          </div>

          <div>
            <div className="text-sm font-bold text-gray-300 mb-2">Trend & Momentum</div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-400">SMA Alignment:</span>
                <span className="font-mono text-purple-400">{(features.trend_sma_alignment * 100).toFixed(2)}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Trend Strength:</span>
                <span className="font-mono text-yellow-400">{(features.trend_strength * 100).toFixed(2)}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">MACD Trend:</span>
                <span className="font-mono text-cyan-400">{(features.macd_trend * 100).toFixed(2)}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">RSI Neutral:</span>
                <span className="font-mono text-orange-400">{(features.rsi_neutral * 100).toFixed(2)}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">RSI Extreme:</span>
                <span className="font-mono text-red-400">{(features.rsi_extreme * 100).toFixed(2)}%</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Regime History */}
      {regimeHistory && regimeHistory.length > 0 && (
        <div className="border-2 border-hacker-green rounded bg-black/30 p-4">
          <div className="text-hacker-green font-hacker text-sm font-bold mb-3">
            Recent Regime History
          </div>
          <div className="space-y-2">
            {regimeHistory.slice(0, 5).map((entry, index) => (
              <div key={index} className="flex items-center justify-between p-2 border border-gray-600 rounded">
                <div className="flex items-center space-x-3">
                  <span className={`text-lg ${getRegimeColor(entry.regime)}`}>
                    {getRegimeIcon(entry.regime)}
                  </span>
                  <span className={`font-bold ${getRegimeColor(entry.regime)}`}>
                    {entry.regime}
                  </span>
                </div>
                <div className="text-right">
                  <div className={`text-sm font-mono ${getConfidenceColor(entry.confidence)}`}>
                    {(entry.confidence * 100).toFixed(1)}%
                  </div>
                  <div className="text-xs text-gray-400">
                    {new Date(entry.timestamp).toLocaleString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Trading Implications */}
      <div className="border-2 border-hacker-green rounded bg-black/30 p-4">
        <div className="text-hacker-green font-hacker text-sm font-bold mb-3">
          Trading Implications
        </div>
        <div className="text-sm text-gray-300 space-y-2">
          {data.regime?.toUpperCase() === 'TREND' && (
            <div>
              <div className="text-green-400 font-bold mb-1">📈 TREND Regime Detected</div>
              <div className="text-xs">
                • Let winners run - consider trailing stops<br/>
                • Look for breakouts in trend direction<br/>
                • Higher leverage may be appropriate<br/>
                • Focus on momentum strategies
              </div>
            </div>
          )}

          {data.regime?.toUpperCase() === 'RANGE' && (
            <div>
              <div className="text-blue-400 font-bold mb-1">🔄 RANGE Regime Detected</div>
              <div className="text-xs">
                • Mean reversion strategies preferred<br/>
                • Tight stops, quick profits<br/>
                • Support/resistance trading<br/>
                • Reduce leverage to manage risk
              </div>
            </div>
          )}

          {data.regime?.toUpperCase() === 'CHOP' && (
            <div>
              <div className="text-yellow-400 font-bold mb-1">🌊 CHOPPY Regime Detected</div>
              <div className="text-xs">
                • High volatility, low trend strength<br/>
                • Use wider stops to avoid whipsaws<br/>
                • Consider reducing position sizes<br/>
                • Focus on scalping or very short-term trades
              </div>
            </div>
          )}

          {data.regime?.toUpperCase() === 'VOLATILITY_EXPLOSION' && (
            <div>
              <div className="text-red-400 font-bold mb-1">💥 VOLATILITY EXPLOSION Detected</div>
              <div className="text-xs">
                • Extreme caution required<br/>
                • Consider closing positions<br/>
                • Very wide stops if trading<br/>
                • Risk management paramount
              </div>
            </div>
          )}

          {data.regime?.toUpperCase() === 'RISK_OFF' && (
            <div>
              <div className="text-purple-400 font-bold mb-1">🛡️ RISK-OFF Regime Detected</div>
              <div className="text-xs">
                • Flight to safety mode<br/>
                • Consider safe-haven assets<br/>
                • Reduce risk exposure<br/>
                • Monitor funding rates closely
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MarketRegimeDetails;
