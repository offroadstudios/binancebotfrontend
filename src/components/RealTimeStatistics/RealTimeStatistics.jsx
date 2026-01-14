import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useWebSocket } from '../../contexts/WebSocketContext.jsx';
import { useNetwork } from '../../contexts/NetworkContext.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import TickerNumber from '../TickerNumber.jsx';
import ServiceStatusBoxes from '../ServiceStatusBoxes/ServiceStatusBoxes.jsx';
import MLChat from '../MLChat/MLChat.jsx';
import dataStream from '../../services/dataStream.js';

/**
 * Real-Time Statistics Component
 * Displays live trading and market statistics instead of static buttons
 * Shows actual performance metrics, ML accuracy, and market data
 */
const RealTimeStatistics = () => {
  const { socketService } = useWebSocket();
  const { activeNetwork } = useNetwork();
  const { shouldMaskNumbers } = useAuth();
  const [wsData, setWsData] = useState(null);
  const queryClient = useQueryClient();

  // Fetch statistics from API
  const { data: statistics, isLoading, error } = useQuery({
    queryKey: ['statistics', activeNetwork],
    queryFn: async () => {
      try {
        // Add cache-busting parameter to ensure fresh data, especially for profit24h
        const response = await fetch(`/api/statistics?network=${activeNetwork}&_t=${Date.now()}`);
        if (!response.ok) throw new Error('Failed to fetch statistics');
        return response.json();
      } catch (error) {
        console.error('Error fetching statistics:', error);
        return null;
      }
    },
    staleTime: 1000,
    refetchInterval: 10000, // Update every 10 seconds (reduced from 2s for performance)
    retry: 2,
  });

  // Fetch trade history for profitable/lossable trades
  // CRITICAL: Network-aware - fetches trades for the current network
  const { data: tradeHistory } = useQuery({
    queryKey: ['trade-history-stats', activeNetwork],
    queryFn: async () => {
      try {
        // CRITICAL: Pass network parameter to get network-specific trades
        const response = await fetch(`/api/trades?period=day&limit=1000&network=${activeNetwork}`);
        if (!response.ok) throw new Error('Failed to fetch trade history');
        const data = await response.json();
        return data.trades || [];
      } catch (error) {
        console.error('Error fetching trade history:', error);
        return [];
      }
    },
    staleTime: 2000,
    refetchInterval: 5000, // Update every 5 seconds
    retry: 2,
  });

  // PHASE 5: Fetch pre-trade accuracy
  const { data: preTradeAccuracy } = useQuery({
    queryKey: ['pre-trade-accuracy'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/ml/accuracy/pre-trade?_t=' + Date.now());
        // Always try to parse JSON even if response is not ok (backend now returns 200 with defaults)
        const data = await response.json();
        // Debug logging
        if (data.totalTrades > 0) {
          console.log('✅ Pre-trade accuracy data:', data);
        }
        // Ensure we always return valid data structure
        return {
          accuracy: data.accuracy || 0,
          totalTrades: data.totalTrades || 0,
          recentAccuracy: data.recentAccuracy || 0
        };
      } catch (error) {
        console.error('Error fetching pre-trade accuracy:', error);
        // Always return valid default structure to prevent UI flickering
        return { accuracy: 0, totalTrades: 0, recentAccuracy: 0 };
      }
    },
    staleTime: 5000,
    refetchInterval: 10000, // Update every 10 seconds
    retry: 2,
    // Provide initial data to prevent undefined state
    placeholderData: { accuracy: 0, totalTrades: 0, recentAccuracy: 0 },
  });

  // PHASE 5: Fetch post-trade accuracy
  const { data: postTradeAccuracy } = useQuery({
    queryKey: ['post-trade-accuracy'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/ml/accuracy/post-trade?_t=' + Date.now());
        // Always try to parse JSON even if response is not ok (backend now returns 200 with defaults)
        const data = await response.json();
        // Debug logging
        if (data.totalTrades > 0) {
          console.log('✅ Post-trade accuracy data:', data);
        }
        // Ensure we always return valid data structure
        return {
          accuracy: data.accuracy || 0,
          totalTrades: data.totalTrades || 0,
          recentAccuracy: data.recentAccuracy || 0
        };
      } catch (error) {
        console.error('Error fetching post-trade accuracy:', error);
        // Always return valid default structure to prevent UI flickering
        return { accuracy: 0, totalTrades: 0, recentAccuracy: 0 };
      }
    },
    staleTime: 5000,
    refetchInterval: 10000, // Update every 10 seconds
    retry: 2,
    // Provide initial data to prevent undefined state
    placeholderData: { accuracy: 0, totalTrades: 0, recentAccuracy: 0 },
  });

  // PHASE 5: Fetch A/B success rates - Real-time updates
  const { data: abComparison, refetch: refetchABComparison } = useQuery({
    queryKey: ['ab-comparison'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/ml/accuracy/ab-comparison?_t=' + Date.now());
        // Always try to parse JSON even if response is not ok (backend now returns 200 with defaults)
        const data = await response.json();
        // Debug logging
        const totalTrades = (data.methodA?.trades || 0) + (data.methodB?.trades || 0);
        if (totalTrades > 0) {
          console.log('✅ A/B comparison data:', data);
        }
        // Ensure we always return valid data structure
        return {
          methodA: {
            accuracy: data.methodA?.accuracy || 0,
            trades: data.methodA?.trades || 0,
            winRate: data.methodA?.winRate || 0
          },
          methodB: {
            accuracy: data.methodB?.accuracy || 0,
            trades: data.methodB?.trades || 0,
            winRate: data.methodB?.winRate || 0
          },
          winner: data.winner || 'TIE',
          abDifference: data.abDifference || 0,
          abDifferencePercentage: data.abDifferencePercentage || 0
        };
      } catch (error) {
        console.error('Error fetching A/B comparison:', error);
        // Always return valid default structure to prevent UI flickering
        return {
          methodA: { accuracy: 0, trades: 0, winRate: 0 },
          methodB: { accuracy: 0, trades: 0, winRate: 0 },
          winner: 'TIE',
          abDifference: 0,
          abDifferencePercentage: 0
        };
      }
    },
    staleTime: 0, // Always consider data stale - force fresh fetches
    refetchInterval: 2000, // Update every 2 seconds for real-time updates
    refetchOnWindowFocus: true, // Refetch when window gains focus
    refetchOnReconnect: true, // Refetch on reconnect
    retry: 2,
    // Provide initial data to prevent undefined state
    placeholderData: {
      methodA: { accuracy: 0, trades: 0, winRate: 0 },
      methodB: { accuracy: 0, trades: 0, winRate: 0 },
      winner: 'TIE',
      abDifference: 0,
      abDifferencePercentage: 0
    },
  });

  // Listen for trade events to force immediate AB comparison refresh
  useEffect(() => {
    const handleTradeClosed = () => {
      // Force immediate refetch when a trade closes
      queryClient.invalidateQueries({ queryKey: ['ab-comparison'] });
      refetchABComparison();
    };

    const handleAccountUpdate = () => {
      // Also refresh on account updates (may indicate new trades)
      queryClient.invalidateQueries({ queryKey: ['ab-comparison'] });
    };

    // Listen to socket events
    if (socketService?.socket) {
      socketService.socket.on('tradeClosed', handleTradeClosed);
      socketService.socket.on('accountUpdate', handleAccountUpdate);
    }

    // Also listen to window events (for trade updates from other components)
    window.addEventListener('tradeClosed', handleTradeClosed);
    window.addEventListener('accountUpdate', handleAccountUpdate);

    return () => {
      if (socketService?.socket) {
        socketService.socket.off('tradeClosed', handleTradeClosed);
        socketService.socket.off('accountUpdate', handleAccountUpdate);
      }
      window.removeEventListener('tradeClosed', handleTradeClosed);
      window.removeEventListener('accountUpdate', handleAccountUpdate);
    };
  }, [socketService, queryClient, refetchABComparison]);

  // Subscribe to WebSocket updates
  useEffect(() => {
    if (!socketService) return;

    const unsub = socketService.subscribe('statusUpdate', (data) => {
      setWsData(data);
    });

    return () => {
      if (unsub) unsub();
    };
  }, [socketService]);

  // Merge API and WebSocket data
  const mergedData = useMemo(() => {
    if (!statistics) return null;

    // Merge with WebSocket data if available
    if (wsData) {
      return {
        ...statistics,
        performance: {
          ...statistics.performance,
          accountBalance: wsData.accountBalance || statistics.performance.accountBalance,
          profit24h: wsData.profit24h || statistics.performance.profit24h,
          totalPnL: wsData.totalPnL || statistics.performance.totalPnL,
        },
        ml: {
          ...statistics.ml,
          accuracy: wsData.mlStatus?.accuracy
            ? (wsData.mlStatus.accuracy > 1 ? wsData.mlStatus.accuracy / 100 : wsData.mlStatus.accuracy) * 100
            : statistics.ml.accuracy,
          totalPredictions: wsData.mlStatus?.totalPredictions || statistics.ml.totalPredictions,
          correctPredictions: wsData.mlStatus?.correctPredictions || statistics.ml.correctPredictions,
        },
        market: {
          ...statistics.market,
          dataPointsPerSecond: wsData.realTimeData?.dataPointsPerSecond || statistics.market.dataPointsPerSecond,
          totalSymbols: wsData.realTimeData?.totalSymbols || statistics.market.totalSymbols,
        }
      };
    }

    return statistics;
  }, [statistics, wsData]);

  // Calculate top profitable and lossable trades from last 24 hours
  // CRITICAL: Filter by network to show only trades from the current network
  const topTrades = useMemo(() => {
    if (!tradeHistory || !Array.isArray(tradeHistory)) {
      return { profitable: [], lossable: [] };
    }

    const now = Date.now();
    const dayAgo = now - (24 * 60 * 60 * 1000);
    const targetNetwork = activeNetwork === 'testnet' ? 'TESTNET' : 'MAINNET';

    // CRITICAL: Filter by network and time (last 24 hours)
    const last24hTrades = tradeHistory.filter(t => {
      const tradeTime = Number(t.timestamp || 0);
      const tradeNetwork = (t.network || targetNetwork).toUpperCase();
      return tradeTime >= dayAgo && tradeNetwork === targetNetwork;
    });

    // Sort by realized PnL (profit descending, loss ascending)
    const profitable = [...last24hTrades]
      .filter(t => (Number(t.realizedPnl || t.pnl || 0) > 0))
      .sort((a, b) => (Number(b.realizedPnl || b.pnl || 0)) - (Number(a.realizedPnl || a.pnl || 0)))
      .slice(0, 5);

    const lossable = [...last24hTrades]
      .filter(t => (Number(t.realizedPnl || t.pnl || 0) < 0))
      .sort((a, b) => (Number(a.realizedPnl || a.pnl || 0)) - (Number(b.realizedPnl || b.pnl || 0)))
      .slice(0, 5);

    return { profitable, lossable };
  }, [tradeHistory, activeNetwork]);

  if (isLoading || !mergedData) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <div className="text-hacker-green text-xs">Loading statistics...</div>
      </div>
    );
  }

  return (
    <AllStatistics
      data={mergedData}
      topTrades={topTrades}
      preTradeAccuracy={preTradeAccuracy}
      postTradeAccuracy={postTradeAccuracy}
      abComparison={abComparison}
      shouldMaskNumbers={shouldMaskNumbers}
    />
  );
};

/**
 * Market Events Box
 * Displays real-time risk score and upcoming events
 */
const MarketEventsBox = () => {
  // Use React Query to fetch events
  const { data: eventsData, isLoading } = useQuery({
    queryKey: ['market-events'],
    queryFn: async () => {
      const response = await fetch('/api/calendar/events');
      if (!response.ok) throw new Error('Failed to fetch events');
      return await response.json();
    },
    refetchInterval: 60000, // Refresh every minute
    staleTime: 30000,
  });

  const handleClick = () => {
    window.dispatchEvent(new CustomEvent('ui:details', {
      detail: {
        type: 'market-events',
        data: eventsData || {}
      }
    }));
  };

  const riskScore = eventsData?.riskScore || 0;
  const events = eventsData?.events || [];
  const riskLevel = eventsData?.riskLevel || (isLoading ? 'LOADING...' : 'LOW');

  // Dynamic color based on risk
  const color = riskScore >= 0.8 ? 'text-red-400' : riskScore >= 0.5 ? 'text-yellow-400' : 'text-green-400';
  const barColor = riskScore >= 0.8 ? 'bg-red-400' : riskScore >= 0.5 ? 'bg-yellow-400' : 'bg-green-400';

  return (
    <StatBox
      label="📅 MARKET EVENTS"
      value={isLoading ? "..." : riskLevel}
      subtitle={isLoading ? "Loading..." : `${events.length} Events | Risk: ${(riskScore * 100).toFixed(0)}%`}
      color={color}
      barColor={barColor}
      barWidth={Math.min(100, riskScore * 100)}
      onClick={handleClick}
    />
  );
};

/**
 * All Statistics Section
 * Shows all 8 boxes in 2 rows (4 boxes per row)
 */
const AllStatistics = ({ data, topTrades, preTradeAccuracy, postTradeAccuracy, abComparison, shouldMaskNumbers }) => {
  const stats = data?.market || {};
  const tradingStats = data?.trading || {};
  const accuracyStats = data?.accuracy || {};
  const trainingStats = data?.training || {};
  const tradeTerms = data?.tradeTerms || {};

  // Calculate total profitable/lossable trades count
  const profitableCount = topTrades?.profitable?.length || 0;
  const lossableCount = topTrades?.lossable?.length || 0;
  const totalProfitable = topTrades?.profitable?.reduce((sum, t) => sum + (Number(t.realizedPnl || t.pnl || 0)), 0) || 0;
  const totalLossable = topTrades?.lossable?.reduce((sum, t) => sum + Math.abs(Number(t.realizedPnl || t.pnl || 0)), 0) || 0;

  // Emit details event
  const emitDetails = (type, data) => {
    window.dispatchEvent(new CustomEvent('ui:details', {
      detail: { type, data }
    }));
  };

  const maskText = (txt) => shouldMaskNumbers ? '****' : txt;

  return (
    <div
      className="w-full h-full flex flex-col overflow-hidden"
      style={{
        minHeight: '0',
        minWidth: '0',
        visibility: 'visible',
        display: 'flex',
        transform: 'translateZ(0)' // Force hardware acceleration for Windows
      }}
    >
      {/* Row 1: TRADE EXECUTION STATUS + PERFORMANCE (4 boxes) */}
      <div
        className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-1 md:gap-2 overflow-hidden mb-1"
        style={{
          minHeight: '0',
          minWidth: '0',
          visibility: 'visible',
          display: 'grid',
          transform: 'translateZ(0)' // Force hardware acceleration for Windows
        }}
      >
        {/* Service Status Boxes - Replaces ML Training */}
        <div className="col-span-2 md:col-span-2 overflow-hidden relative">
          <ServiceStatusBoxes />
        </div>

        {/* Most Profitable Trades */}
        <StatBox
          label="💰 MOST PROFITABLE"
          value={profitableCount}
          subtitle={maskText(`+$${(totalProfitable || 0).toFixed(0)}`)}
          color="text-green-400"
          barColor="bg-green-400"
          barWidth={Math.min(100, (profitableCount / 5) * 100)}
          onClick={() => emitDetails('most-profitable-trades', { trades: topTrades?.profitable || [], count: profitableCount })}
        />

        {/* Most Lossable Trades */}
        <StatBox
          label="📉 MOST LOSSABLE"
          value={lossableCount}
          subtitle={maskText(`-$${(totalLossable || 0).toFixed(0)}`)}
          color="text-red-400"
          barColor="bg-red-400"
          barWidth={Math.min(100, (lossableCount / 5) * 100)}
          onClick={() => emitDetails('most-lossable-trades', { trades: topTrades?.lossable || [], count: lossableCount })}
        />
      </div>

      {/* Row 2: RESEARCH-BASED ENHANCEMENTS (4 boxes) */}
      <div
        className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-1 md:gap-2 overflow-hidden"
        style={{
          minHeight: '0',
          minWidth: '0',
          visibility: 'visible',
          display: 'grid',
          transform: 'translateZ(0)' // Force hardware acceleration for Windows
        }}
      >
        {/* Ask Jade (compact) */}
        <div
          className="border border-hacker-green rounded bg-black flex flex-col box-glow overflow-hidden min-w-0"
          style={{
            minHeight: '0',
            minWidth: '0',
            visibility: 'visible',
            display: 'flex',
            transform: 'translateZ(0)', // Force hardware acceleration for Windows
            backfaceVisibility: 'hidden' // Prevent flickering on Windows
          }}
        >
          <MLChat />
        </div>

        {/* PHASE 5: Pre-Trade Accuracy */}
        {/* MARKET EVENTS & SENTIMENT (Replaces Pre-Trade Acc) */}
        <MarketEventsBox />

        {/* PHASE 5: Post-Trade Accuracy */}
        <StatBox
          label="📊 POST-TRADE ACC"
          value={maskText((() => {
            const acc = postTradeAccuracy?.accuracy || 0;
            const totalTrades = postTradeAccuracy?.totalTrades || 0;
            if (totalTrades === 0) return "N/A";
            return `${acc.toFixed(1)}%`;
          })())}
          subtitle={maskText((() => {
            const totalTrades = postTradeAccuracy?.totalTrades || 0;
            if (totalTrades === 0) {
              return "AWAITING CLOSED TRADES";
            }
            return `Prediction → Close | ${totalTrades} trades`;
          })())}
          color={(() => {
            const acc = postTradeAccuracy?.accuracy || 0;
            const totalTrades = postTradeAccuracy?.totalTrades || 0;
            if (totalTrades === 0) return "text-gray-400";
            if (acc >= 70) return "text-green-400";
            if (acc >= 50) return "text-yellow-400";
            return "text-red-400";
          })()}
          barColor={(() => {
            const acc = postTradeAccuracy?.accuracy || 0;
            const totalTrades = postTradeAccuracy?.totalTrades || 0;
            if (totalTrades === 0) return "bg-gray-600";
            if (acc >= 70) return "bg-green-400";
            if (acc >= 50) return "bg-yellow-400";
            return "bg-red-400";
          })()}
          barWidth={(() => {
            const acc = postTradeAccuracy?.accuracy || 0;
            const totalTrades = postTradeAccuracy?.totalTrades || 0;
            if (totalTrades === 0) return 0;
            return Math.min(100, acc);
          })()}
        />

        {/* PHASE 5: A/B Validation Comparison with Difference Percentage */}
        <StatBox
          label="🔬 A/B VALIDATION"
          value={maskText((() => {
            const diff = abComparison?.abDifferencePercentage || abComparison?.abDifference || 0;
            const totalTrades = (abComparison?.methodA?.trades || 0) + (abComparison?.methodB?.trades || 0);
            // Show "0.0%" if there's data but no difference, or if no trades yet
            if (totalTrades === 0) {
              return "0.0%";
            }
            return `${diff.toFixed(1)}%`;
          })())}
          subtitle={maskText((() => {
            const totalTrades = (abComparison?.methodA?.trades || 0) + (abComparison?.methodB?.trades || 0);
            const aAcc = (abComparison?.methodA?.accuracy || 0).toFixed(1);
            const bAcc = (abComparison?.methodB?.accuracy || 0).toFixed(1);
            const winner = abComparison?.winner === 'A' ? 'A WINS' : abComparison?.winner === 'B' ? 'B WINS' : 'TIE';
            if (totalTrades === 0) {
              return `A: ${aAcc}% | B: ${bAcc}% | NO TRADES YET`;
            }
            return `A: ${aAcc}% | B: ${bAcc}% | ${winner}`;
          })())}
          color={(() => {
            const diff = abComparison?.abDifferencePercentage || abComparison?.abDifference || 0;
            const totalTrades = (abComparison?.methodA?.trades || 0) + (abComparison?.methodB?.trades || 0);
            if (totalTrades === 0) return "text-gray-400";
            if (diff >= 10) return "text-green-400";
            if (diff >= 5) return "text-yellow-400";
            return "text-gray-400";
          })()}
          barColor={(() => {
            const diff = abComparison?.abDifferencePercentage || abComparison?.abDifference || 0;
            const totalTrades = (abComparison?.methodA?.trades || 0) + (abComparison?.methodB?.trades || 0);
            if (totalTrades === 0) return "bg-gray-600";
            if (diff >= 10) return "bg-green-400";
            if (diff >= 5) return "bg-yellow-400";
            return "bg-gray-400";
          })()}
          barWidth={(() => {
            if (!abComparison) return 0;
            const diff = abComparison?.abDifferencePercentage || abComparison?.abDifference || 0;
            const totalTrades = (abComparison?.methodA?.trades || 0) + (abComparison?.methodB?.trades || 0);
            if (totalTrades === 0) return 0;
            // Scale difference to bar width (0-50% diff = 0-100% bar width)
            return Math.min(100, (diff / 50) * 100);
          })()}
        />
      </div>
    </div>
  );
};

/**
 * Trade Term Classification Box
 * Shows percentage breakdown of short/medium/long term trades
 */
const TradeTermBox = ({ shortTerm, mediumTerm, longTerm, total }) => {
  return (
    <div className="border border-hacker-green rounded bg-black flex flex-col items-center justify-center box-glow overflow-hidden relative">
      <div className="text-hacker-green font-hacker text-2xs mb-0.5 flex-shrink-0">⏱️ TRADE TERMS</div>
      <div className="flex-1 min-h-0 flex flex-col items-center justify-center w-full px-1">
        <div className="flex items-center justify-center gap-1 w-full mb-0.5">
          <div className="flex-1 text-center">
            <div className="text-cyan-400 font-hacker text-base md:text-lg font-bold">
              {shortTerm.toFixed(0)}%
            </div>
            <div className="text-hacker-green text-2xs font-hacker">Short</div>
          </div>
          <div className="flex-1 text-center">
            <div className="text-yellow-400 font-hacker text-base md:text-lg font-bold">
              {mediumTerm.toFixed(0)}%
            </div>
            <div className="text-hacker-green text-2xs font-hacker">Medium</div>
          </div>
          <div className="flex-1 text-center">
            <div className="text-green-400 font-hacker text-base md:text-lg font-bold">
              {longTerm.toFixed(0)}%
            </div>
            <div className="text-hacker-green text-2xs font-hacker">Long</div>
          </div>
        </div>
        <div className="text-hacker-green text-2xs font-hacker mt-0.5 opacity-75 flex-shrink-0">
          {total} active
        </div>
      </div>
      {/* Multi-color status bar showing breakdown */}
      <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/50 flex overflow-hidden">
        {shortTerm > 0 && (
          <div
            className="h-full bg-cyan-400 transition-all"
            style={{ width: `${shortTerm}%` }}
          />
        )}
        {mediumTerm > 0 && (
          <div
            className="h-full bg-yellow-400 transition-all"
            style={{ width: `${mediumTerm}%` }}
          />
        )}
        {longTerm > 0 && (
          <div
            className="h-full bg-green-400 transition-all"
            style={{ width: `${longTerm}%` }}
          />
        )}
      </div>
    </div>
  );
};

/**
 * Trading Strategy Box Component
 * Shows aggressive/moderate selector and start/stop trading buttons
 */
const TradingStrategyBox = ({ onDetailsClick }) => {
  const { shouldMaskNumbers, canControlTrading } = useAuth();
  // Trading mode: 'aggressive' or 'moderate'
  const [tradingMode, setTradingMode] = React.useState(() => {
    const saved = localStorage.getItem('tradingMode');
    return saved === 'aggressive' || saved === 'moderate' ? saved : 'moderate';
  });
  const [tradeBudget, setTradeBudget] = React.useState(() => localStorage.getItem('tradeBudget') || '');
  // Backend budget + live margin usage (amountInTrade) to drive the status bar
  const [budgetStatus, setBudgetStatus] = React.useState({ total: null, used: 0, remaining: null });
  const [amountInTrade, setAmountInTrade] = React.useState(0);

  // Main trading state
  const [isTrading, setIsTrading] = React.useState(false);
  const [isTradingLoading, setIsTradingLoading] = React.useState(false);
  const [isConnected, setIsConnected] = React.useState(false);

  // Save trading mode to localStorage when it changes
  React.useEffect(() => {
    localStorage.setItem('tradingMode', tradingMode);
  }, [tradingMode]);

  React.useEffect(() => {
    localStorage.setItem('tradeBudget', tradeBudget);
  }, [tradeBudget]);

  // Pull budget status from backend (total/used/remaining) and refresh periodically
  React.useEffect(() => {
    let cancelled = false;
    const fetchBudgetStatus = async () => {
      try {
        const res = await fetch('/api/trading/budget-status');
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && data) {
          setBudgetStatus({
            total: data.total ?? null,
            used: data.used ?? 0,
            remaining: data.remaining ?? null
          });
        }
      } catch (err) {
        // Silent fail; keep last known values
      }
    };
    fetchBudgetStatus();
    const interval = setInterval(fetchBudgetStatus, 10000);
    return () => { cancelled = true; clearInterval(interval); };
  }, []);

  // Track live amountInTrade from websocket (already margin-based from backend)
  React.useEffect(() => {
    const handleAccount = (a) => {
      if (a && typeof a.amountInTrade === 'number') {
        setAmountInTrade(a.amountInTrade);
      }
    };
    const unsubAccount = dataStream.subscribe('account', handleAccount);
    const unsubStatus = dataStream.subscribe('status', handleAccount);
    const latest = dataStream.getLatest('account');
    if (latest && typeof latest.amountInTrade === 'number') {
      setAmountInTrade(latest.amountInTrade);
    }
    return () => {
      try { unsubAccount && unsubAccount(); } catch { }
      try { unsubStatus && unsubStatus(); } catch { }
    };
  }, []);

  // Monitor main trading status and connection
  React.useEffect(() => {
    const checkConnection = () => {
      setIsConnected(dataStream.isConnected());
    };

    checkConnection();
    const interval = setInterval(checkConnection, 2000);

    // Listen for trading status updates
    const handleTradingStatus = (data) => {
      if (data && data.event === 'started') {
        setIsTrading(true);
      } else if (data && data.event === 'stopped') {
        setIsTrading(false);
      } else if (data && typeof data.isTrading === 'boolean') {
        setIsTrading(data.isTrading);
      }
    };

    // Subscribe to trading events
    const unsubscribeTrading = dataStream.subscribe('trading', handleTradingStatus);

    // Also subscribe to status updates which may contain trading status
    const handleStatusUpdate = (status) => {
      if (status && typeof status.isTrading === 'boolean') {
        setIsTrading(status.isTrading);
      }
    };
    const unsubscribeStatus = dataStream.subscribe('status', handleStatusUpdate);

    return () => {
      clearInterval(interval);
      if (unsubscribeTrading) unsubscribeTrading();
      if (unsubscribeStatus) unsubscribeStatus();
    };
  }, []);

  // Main trading handlers
  const handleStartTrading = useCallback(async () => {
    if (isTradingLoading || isTrading || !isConnected) return;

    setIsTradingLoading(true);
    try {
      const parsedBudget = tradeBudget && !Number.isNaN(Number(tradeBudget)) ? Number(tradeBudget) : null;
      const payload = { tradeLimit: null, tradingMode };
      if (parsedBudget !== null && parsedBudget > 0) {
        payload.tradeBudget = parsedBudget;
      }
      const sent = dataStream.send('startTrading', payload);
      if (!sent) {
        console.error('Failed to send start command');
      }
    } catch (err) {
      console.error('Error starting trading:', err);
    } finally {
      setTimeout(() => setIsTradingLoading(false), 1000);
    }
  }, [isTradingLoading, isTrading, isConnected, tradingMode]);

  const handleStopTrading = useCallback(async () => {
    if (isTradingLoading || !isTrading) return;

    setIsTradingLoading(true);
    try {
      const sent = dataStream.send('stopTrading');
      if (!sent) {
        console.error('Failed to send stop command');
      }
    } catch (err) {
      console.error('Error stopping trading:', err);
    } finally {
      setTimeout(() => setIsTradingLoading(false), 1000);
    }
  }, [isTradingLoading, isTrading]);

  // Budget usage bar calculation (use backend budget + margin usage, never notional)
  const parsedBudgetInput = tradeBudget && !Number.isNaN(Number(tradeBudget)) ? Number(tradeBudget) : null;
  const totalBudget = budgetStatus.total ?? parsedBudgetInput ?? null;
  const usedBudget = (budgetStatus.used && budgetStatus.used > 0) ? budgetStatus.used : (amountInTrade ?? 0);
  const budgetPercent = totalBudget && totalBudget > 0
    ? Math.min(100, (usedBudget / totalBudget) * 100)
    : (isTrading ? 100 : 0);
  const barColor = isTrading
    ? (tradingMode === 'aggressive' ? 'bg-red-400' : 'bg-green-400')
    : 'bg-gray-600';

  return (
    <div
      className="border border-hacker-green rounded bg-black flex flex-col items-center justify-center box-glow overflow-hidden relative select-none cursor-pointer hover:bg-hacker-green hover:bg-opacity-10 transition-all"
      onClick={() => onDetailsClick('trading-strategy-details', { tradingMode })}
    >
      {/* Budget input */}
      <div className="w-full px-2 pt-2 flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
        <input
          type="number"
          min="0"
          step="1"
          value={tradeBudget}
          onChange={(e) => setTradeBudget(e.target.value)}
          placeholder="Budget per trade (USDT)"
          className="flex-1 px-2 py-1 text-[10px] font-hacker border-2 border-hacker-green rounded bg-black text-hacker-green placeholder-hacker-green/60 focus:outline-none focus:border-green-400"
          disabled={!canControlTrading()}
        />
      </div>

      {/* Aggressive/Moderate Selector */}
      <div className="w-full px-2 flex items-center justify-center gap-1 mb-1" onClick={(e) => e.stopPropagation()}>
        <button
          onClick={() => setTradingMode('moderate')}
          className={`flex-1 px-2 py-1 text-[10px] font-hacker font-bold border-2 rounded transition-all ${tradingMode === 'moderate'
              ? 'border-green-500 bg-green-500/30 text-green-400'
              : 'border-hacker-green/50 bg-black text-hacker-green/70 hover:bg-hacker-green/10'
            }`}
          disabled={isTrading || !canControlTrading()}
          title={isTrading ? 'Cannot change mode while trading' : 'Moderate trading mode'}
        >
          MODERATE
        </button>
        <button
          onClick={() => setTradingMode('aggressive')}
          className={`flex-1 px-2 py-1 text-[10px] font-hacker font-bold border-2 rounded transition-all ${tradingMode === 'aggressive'
              ? 'border-red-500 bg-red-500/30 text-red-400'
              : 'border-hacker-green/50 bg-black text-hacker-green/70 hover:bg-hacker-green/10'
            }`}
          disabled={isTrading || !canControlTrading()}
          title={isTrading ? 'Cannot change mode while trading' : 'Aggressive trading mode'}
        >
          AGGRESSIVE
        </button>
      </div>

      {/* Main Trading Start/Stop Buttons */}
      <div className="w-full px-2 pb-2 flex flex-col gap-1.5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-center gap-1">
          <div className={`w-1.5 h-1.5 rounded-full ${isTrading ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
          <div className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-green-400' : 'bg-red-400'}`} title={isConnected ? 'Connected' : 'Disconnected'} />
        </div>
        <div className="flex items-center gap-2 justify-center">
          <button
            className={`px-2 py-1 text-[10px] font-hacker font-bold border-2 rounded transition-all ${isTrading || isTradingLoading || !isConnected || !canControlTrading()
                ? 'opacity-50 cursor-not-allowed border-hacker-green/50 bg-hacker-green/10 text-hacker-green/50'
                : 'border-green-500 bg-green-500/20 hover:bg-green-500/40 text-green-400 hover:shadow-lg hover:shadow-green-500/30 active:scale-95'
              }`}
            onClick={handleStartTrading}
            disabled={isTrading || isTradingLoading || !isConnected || !canControlTrading()}
            title={!isConnected ? 'Not connected to server' : (!canControlTrading() ? 'Read-only mode' : 'Start Trading')}
          >
            {isTradingLoading && !isTrading ? '⏳' : '▶ START'}
          </button>
          <button
            className={`px-2 py-1 text-[10px] font-hacker font-bold border-2 rounded transition-all ${!isTrading || isTradingLoading || !isConnected || !canControlTrading()
                ? 'opacity-50 cursor-not-allowed border-hacker-green/50 bg-hacker-green/10 text-hacker-green/50'
                : 'border-red-500 bg-red-500/20 hover:bg-red-500/40 text-red-400 hover:shadow-lg hover:shadow-red-500/30 active:scale-95'
              }`}
            onClick={handleStopTrading}
            disabled={!isTrading || isTradingLoading || !isConnected || !canControlTrading()}
            title={!isConnected ? 'Not connected to server' : (!canControlTrading() ? 'Read-only mode' : 'Stop Trading')}
          >
            {isTradingLoading && isTrading ? '⏳' : '■ STOP'}
          </button>
        </div>
      </div>

      {/* Status bar */}
      <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/50">
        <div
          className={`h-full transition-all ${barColor}`}
          style={{ width: `${budgetPercent}%` }}
        />
      </div>
    </div>
  );
};

/**
 * Stat Box Component
 * Reusable component for displaying statistics
 * Matches the size and style of predictions/patterns boxes
 * Fixed for Windows browser rendering issues
 */
const StatBox = ({ label, value, subtitle, color, barColor, barWidth, onClick }) => {
  return (
    <div
      className={`border border-hacker-green rounded bg-black flex flex-col items-center justify-center box-glow overflow-hidden relative ${onClick ? 'cursor-pointer hover:bg-hacker-green hover:bg-opacity-10 transition-all select-none' : ''}`}
      onClick={onClick}
      style={{
        minHeight: '0',
        minWidth: '0',
        visibility: 'visible',
        display: 'flex',
        willChange: 'auto',
        transform: 'translateZ(0)', // Force hardware acceleration for Windows
        backfaceVisibility: 'hidden' // Prevent flickering on Windows
      }}
    >
      <div className="text-hacker-green font-hacker text-2xs mb-0.5 flex-shrink-0">{label}</div>
      <div
        className="overflow-hidden flex items-center justify-center max-w-full px-1 flex-1"
        style={{
          minHeight: '0',
          minWidth: '0',
          visibility: 'visible',
          display: 'flex',
          transform: 'translateZ(0)' // Force hardware acceleration
        }}
      >
        <TickerNumber
          value={value}
          className={`font-hacker text-xl md:text-2xl font-bold ${color}`}
          color={color}
        />
      </div>
      {subtitle && (
        <div className="text-hacker-green text-2xs font-hacker mt-0.5 opacity-75 flex-shrink-0">{subtitle}</div>
      )}
      {/* Status bar */}
      {barWidth !== undefined && (
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/50">
          <div
            className={`h-full ${barColor} transition-all`}
            style={{ width: `${barWidth}%` }}
          />
        </div>
      )}
    </div>
  );
};

// Wrap component with React.memo to prevent unnecessary re-renders
const MemoizedRealTimeStatistics = React.memo(RealTimeStatistics);

export { TradingStrategyBox };
export default MemoizedRealTimeStatistics;

