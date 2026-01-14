import React, { useEffect, useState, useMemo } from 'react';
import { useWebSocket } from '../../contexts/WebSocketContext.jsx';
import { useNetwork } from '../../contexts/NetworkContext.jsx';
import { useQuery } from '@tanstack/react-query';
import { detectNetworkFromPayload } from '../../utils/networkUtils.js';
import InlineLogs from '../InlineLogs.jsx';
import TickerNumber from '../TickerNumber.jsx';
import ServicesStatus from '../ServicesStatus/ServicesStatus.jsx';
import EnhancedLogsViewer from '../EnhancedLogsViewer/EnhancedLogsViewer.jsx';
import { useGARCHAnalysis } from '../../hooks/useGARCHAnalysis.js';
import MLChat from '../MLChat/MLChat.jsx';
import MLTrainingVisualization from '../MLTrainingVisualization/MLTrainingVisualization.jsx';
import RedisInspector from '../RedisInspector/RedisInspector.jsx';
import ServiceDetails from '../ServiceDetails/ServiceDetails.jsx';
import SystemOverviewDetails from '../SystemOverviewDetails/SystemOverviewDetails.jsx';
import SystemProcessesDetails from '../SystemProcessesDetails/SystemProcessesDetails.jsx';
import MLPredictionsDetails from '../MLPredictionsDetails/MLPredictionsDetails.jsx';
import TAGARCHDetails from '../TAGARCHDetails/TAGARCHDetails.jsx';
import HistoricalDataAnalysisDetails from '../HistoricalDataAnalysisDetails/HistoricalDataAnalysisDetails.jsx';
import TradeAnalysisModal from '../TradeAnalysis/TradeAnalysisModal.jsx';
import Top50DetailsPanel from '../Top50DetailsPanel/Top50DetailsPanel.jsx';
import SystemHealthDashboard from '../SystemHealthDashboard/SystemHealthDashboard.jsx';
import ActiveTradeCard from './ActiveTradeCard.jsx';
import dataStream from '../../services/dataStream.js';

/**
 * Trading Strategy Details Component
 */
const TradingStrategyDetails = ({ details }) => {
  const [tradingMode, setTradingMode] = useState(() => {
    const saved = localStorage.getItem('tradingMode');
    return saved === 'aggressive' || saved === 'moderate' ? saved : 'moderate';
  });
  const [isTrading, setIsTrading] = useState(false);
  const [isTradingLoading, setIsTradingLoading] = useState(false);
  const [isConnected, setIsConnected] = useState(false);

  // Save trading mode to localStorage when it changes
  useEffect(() => {
    localStorage.setItem('tradingMode', tradingMode);
  }, [tradingMode]);

  // Monitor trading status
  useEffect(() => {
    const checkConnection = () => {
      setIsConnected(dataStream?.isConnected() || false);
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

    if (dataStream) {
      const unsubscribeTrading = dataStream.subscribe('trading', handleTradingStatus);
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
    }

    return () => clearInterval(interval);
  }, []);

  const handleStartTrading = async () => {
    if (isTradingLoading || isTrading || !isConnected) return;

    setIsTradingLoading(true);
    try {
      if (dataStream) {
        const sent = dataStream.send('startTrading', { tradeLimit: null, tradingMode });
        if (!sent) {
          console.error('Failed to send start command');
        }
      }
    } catch (err) {
      console.error('Error starting trading:', err);
    } finally {
      setTimeout(() => setIsTradingLoading(false), 1000);
    }
  };

  const handleStopTrading = async () => {
    if (isTradingLoading || !isTrading) return;

    setIsTradingLoading(true);
    try {
      if (dataStream) {
        const sent = dataStream.send('stopTrading');
        if (!sent) {
          console.error('Failed to send stop command');
        }
      }
    } catch (err) {
      console.error('Error stopping trading:', err);
    } finally {
      setTimeout(() => setIsTradingLoading(false), 1000);
    }
  };

  return (
    <div className="h-full overflow-auto space-y-4 p-4">
      {/* Header */}
      <div className="border-2 border-hacker-green rounded-lg p-4 bg-black/50">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-hacker-green font-hacker font-bold text-lg">
            ⚡ Trading Strategy
          </h3>
          {/* Connection Status */}
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-400' : 'bg-red-400'}`} />
            <span className={`text-xs font-hacker ${isConnected ? 'text-green-400' : 'text-red-400'}`}>
              {isConnected ? 'CONNECTED' : 'DISCONNECTED'}
            </span>
          </div>
        </div>

        {/* Trading Mode Selector */}
        <div className="mb-4">
          <label className="text-sm text-gray-400 mb-2 block">Trading Mode</label>
          <div className="flex gap-2">
            <button
              onClick={() => setTradingMode('moderate')}
              disabled={isTrading}
              className={`flex-1 px-4 py-3 text-sm font-hacker font-bold border-2 rounded transition-all ${tradingMode === 'moderate'
                ? 'border-green-500 bg-green-500/30 text-green-400'
                : 'border-hacker-green/50 bg-black text-hacker-green/70 hover:bg-hacker-green/10'
                } ${isTrading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
              title={isTrading ? 'Cannot change mode while trading' : 'Moderate trading mode - Lower risk, conservative approach'}
            >
              MODERATE
            </button>
            <button
              onClick={() => setTradingMode('aggressive')}
              disabled={isTrading}
              className={`flex-1 px-4 py-3 text-sm font-hacker font-bold border-2 rounded transition-all ${tradingMode === 'aggressive'
                ? 'border-red-500 bg-red-500/30 text-red-400'
                : 'border-hacker-green/50 bg-black text-hacker-green/70 hover:bg-hacker-green/10'
                } ${isTrading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
              title={isTrading ? 'Cannot change mode while trading' : 'Aggressive trading mode - Higher risk, more frequent trades'}
            >
              AGGRESSIVE
            </button>
          </div>
          <div className="mt-2 text-xs text-gray-500">
            {tradingMode === 'moderate'
              ? 'Moderate mode uses conservative risk management and fewer trades'
              : 'Aggressive mode uses higher leverage and more frequent trading opportunities'}
          </div>
        </div>

        {/* Trading Control Buttons */}
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={handleStartTrading}
            disabled={isTrading || isTradingLoading || !isConnected}
            className={`px-6 py-3 text-sm font-hacker font-bold border-2 rounded transition-all ${isTrading || isTradingLoading || !isConnected
              ? 'opacity-50 cursor-not-allowed border-hacker-green/50 bg-hacker-green/10 text-hacker-green/50'
              : 'border-green-500 bg-green-500/20 hover:bg-green-500/40 text-green-400 hover:shadow-lg hover:shadow-green-500/30 active:scale-95'
              }`}
            title={!isConnected ? 'Not connected to server' : 'Start Trading'}
          >
            {isTradingLoading && !isTrading ? '⏳' : '▶ START TRADING'}
          </button>
          <button
            onClick={handleStopTrading}
            disabled={!isTrading || isTradingLoading || !isConnected}
            className={`px-6 py-3 text-sm font-hacker font-bold border-2 rounded transition-all ${!isTrading || isTradingLoading || !isConnected
              ? 'opacity-50 cursor-not-allowed border-hacker-green/50 bg-hacker-green/10 text-hacker-green/50'
              : 'border-red-500 bg-red-500/20 hover:bg-red-500/40 text-red-400 hover:shadow-lg hover:shadow-red-500/30 active:scale-95'
              }`}
            title={!isConnected ? 'Not connected to server' : 'Stop Trading'}
          >
            {isTradingLoading && isTrading ? '⏳' : '■ STOP TRADING'}
          </button>
        </div>

        {/* Status Display */}
        <div className="mt-4 pt-4 border-t border-hacker-green/30">
          <div className="flex items-center justify-center gap-2">
            <div className={`w-3 h-3 rounded-full ${isTrading ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
            <span className={`text-lg font-hacker font-bold ${isTrading ? 'text-green-400' : 'text-red-400'}`}>
              {isTrading ? 'TRADING ACTIVE' : 'TRADING STOPPED'}
            </span>
          </div>
          <div className="text-center mt-2 text-sm text-gray-400">
            Current Mode: <span className={`font-bold ${tradingMode === 'aggressive' ? 'text-red-400' : 'text-green-400'}`}>
              {tradingMode.toUpperCase()}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

// Component to display shortlisted coins
const ShortlistedCoinsSection = () => {
  const { data: shortlistData, isLoading } = useQuery({
    queryKey: ['ml-shortlist'],
    queryFn: async () => {
      const response = await fetch('/api/ml/shortlist');
      if (!response.ok) return { shortlist: [], count: 0 };
      return await response.json();
    },
    refetchInterval: 5000, // Refresh every 5 seconds
    staleTime: 2000,
  });

  const shortlist = shortlistData?.shortlist || [];
  const top3 = shortlist.slice(0, 3);

  if (isLoading) {
    return (
      <div className="border border-hacker-green rounded p-3">
        <div className="text-sm font-bold text-hacker-green mb-2">📊 Shortlisted Coins (Top 50)</div>
        <div className="text-xs text-gray-400">Loading...</div>
      </div>
    );
  }

  return (
    <div className="border border-hacker-green rounded p-3">
      <div className="text-sm font-bold text-hacker-green mb-2">
        📊 Shortlisted Coins (Top {shortlist.length || 0} of 50)
      </div>
      {top3.length > 0 ? (
        <div className="space-y-2">
          {top3.map((coin, idx) => (
            <div key={idx} className="border border-gray-700 rounded p-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-green-400">{coin.symbol || 'N/A'}</span>
                <span className="text-hacker-green">
                  Score: {coin.shortlist_score ? coin.shortlist_score.toFixed(0) : 'N/A'}
                </span>
              </div>
              <div className="text-gray-400 mt-1">
                Direction: <span className="text-yellow-400">{coin.direction || 'N/A'}</span>
                {coin.confidence !== undefined && (
                  <span className="ml-2">
                    {coin.confidence_boosted ? (
                      <>
                        Confidence: <span className="text-gray-500">{((coin.confidence_original || coin.confidence) * 100).toFixed(0)}%</span>
                        {' → '}
                        <span className="text-green-400 font-bold">{(coin.confidence_boosted * 100).toFixed(0)}%</span>
                        {coin.confidence_boost_percent && (
                          <span className="text-yellow-400 text-[10px] ml-1">(+{coin.confidence_boost_percent.toFixed(1)}%)</span>
                        )}
                      </>
                    ) : (
                      <span className="text-green-400">{(coin.confidence * 100).toFixed(0)}%</span>
                    )}
                  </span>
                )}
              </div>
            </div>
          ))}
          {shortlist.length > 3 && (
            <div className="text-xs text-gray-500 text-center pt-1">
              ... and {shortlist.length - 3} more coins
            </div>
          )}
        </div>
      ) : (
        <div className="text-xs text-gray-400">No shortlisted coins yet</div>
      )}
    </div>
  );
};

// Component to display validated coins (Top 1)
const ValidatedCoinsSection = () => {
  const { data: validatedData, isLoading } = useQuery({
    queryKey: ['ml-validated-opportunity'],
    queryFn: async () => {
      const response = await fetch('/api/ml/opportunity/validated');
      if (!response.ok) return { opportunity: null };
      return await response.json();
    },
    refetchInterval: 5000, // Refresh every 5 seconds
    staleTime: 2000,
  });

  const opportunity = validatedData?.opportunity;

  if (isLoading) {
    return (
      <div className="border border-hacker-green rounded p-3">
        <div className="text-sm font-bold text-hacker-green mb-2">✅ Validated Opportunity (Top 1)</div>
        <div className="text-xs text-gray-400">Loading...</div>
      </div>
    );
  }

  if (!opportunity) {
    return (
      <div className="border border-hacker-green rounded p-3">
        <div className="text-sm font-bold text-hacker-green mb-2">✅ Validated Opportunity (Top 1)</div>
        <div className="text-xs text-gray-400">No validated opportunity yet</div>
      </div>
    );
  }

  return (
    <div className="border border-hacker-green rounded p-3">
      <div className="text-sm font-bold text-hacker-green mb-2">✅ Validated Opportunity (Top 1)</div>
      <div className="border border-gray-700 rounded p-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-bold text-green-400">{opportunity.symbol || 'N/A'}</span>
          <span className="text-hacker-green">
            Score: {opportunity.score ? opportunity.score.toFixed(0) : 'N/A'}
          </span>
        </div>
        <div className="text-gray-400 mt-1">
          Direction: <span className="text-yellow-400">{opportunity.direction || 'N/A'}</span>
          {opportunity.confidence !== undefined && (
            <span className="ml-2">
              {opportunity.confidence_boosted ? (
                <>
                  Confidence: <span className="text-gray-500">{((opportunity.confidence_original || opportunity.confidence) * 100).toFixed(0)}%</span>
                  {' → '}
                  <span className="text-green-400 font-bold">{(opportunity.confidence_boosted * 100).toFixed(0)}%</span>
                  {opportunity.confidence_boost_percent && (
                    <span className="text-yellow-400 text-[10px] ml-1">(+{opportunity.confidence_boost_percent.toFixed(1)}%)</span>
                  )}
                </>
              ) : (
                <span className="text-green-400">{(opportunity.confidence * 100).toFixed(0)}%</span>
              )}
            </span>
          )}
        </div>
        {opportunity.entryPrice && (
          <div className="text-gray-400 mt-1">
            Entry: <span className="text-hacker-green">{opportunity.entryPrice}</span>
          </div>
        )}
      </div>
    </div>
  );
};

// Component to display clickable Redis keys
const RedisKeysList = ({ pattern }) => {
  const { data: keysData, isLoading } = useQuery({
    queryKey: ['redis-keys', pattern],
    queryFn: async () => {
      if (!pattern) return { keys: [] };
      const response = await fetch(`/api/redis/inspect?pattern=${encodeURIComponent(pattern)}&limit=50`);
      if (!response.ok) return { keys: [] };
      return await response.json();
    },
    staleTime: 5000,
    refetchInterval: 10000,
  });

  const handleKeyClick = (key) => {
    window.dispatchEvent(new CustomEvent('ui:details', {
      detail: {
        type: 'redis-inspector',
        data: { key }
      }
    }));
  };

  if (isLoading) {
    return <div className="text-xs text-gray-500">Loading keys...</div>;
  }

  const keys = keysData?.keys || [];
  if (keys.length === 0) {
    return <div className="text-xs text-gray-500">No keys found</div>;
  }

  return (
    <div className="space-y-1 max-h-64 overflow-y-auto">
      {keys.slice(0, 20).map((keyData, idx) => {
        const age = keyData.age !== null ? Math.round(keyData.age / 1000) : null;
        const freshness = keyData.freshness || 'unknown';
        const freshnessColor =
          freshness === 'very_fresh' || freshness === 'fresh' ? 'text-green-400' :
            freshness === 'recent' || freshness === 'stale' ? 'text-yellow-400' :
              'text-red-400';

        return (
          <button
            key={idx}
            onClick={() => handleKeyClick(keyData.key)}
            className="w-full text-left p-2 border border-gray-700 rounded hover:border-hacker-green hover:bg-hacker-green/10 transition-all text-xs font-mono"
          >
            <div className="flex items-center justify-between">
              <span className="text-hacker-green break-all">{keyData.key}</span>
              <span className={`ml-2 ${freshnessColor}`}>
                {age !== null ? `${age}s` : 'N/A'}
              </span>
            </div>
            {keyData.size && (
              <div className="text-gray-500 text-[10px] mt-1">
                Size: {keyData.size} | Type: {keyData.type}
              </div>
            )}
          </button>
        );
      })}
      {keys.length > 20 && (
        <div className="text-xs text-gray-500 text-center pt-2">
          ... and {keys.length - 20} more keys
        </div>
      )}
    </div>
  );
};

// Real-time P&L View Component - Shows single box with exact dashboard value
// CRITICAL: Uses the EXACT same calculation logic as TradesStrip to ensure consistency
const RealTimePnLView = ({ details }) => {
  const { activeNetwork } = useNetwork();

  // Determine if this is 24H P&L or Current P&L from details type
  const isCurrentPnL = details?.type === 'current-pnl-request' || details?.type === 'current-pnl-details';
  const is24hPnL = details?.type === 'pnl24h-request' || details?.type === 'pnl24h-details';
  const finalIs24hPnL = is24hPnL || (!isCurrentPnL);

  // Store data per network (same structure as TradesStrip)
  const [networkData, setNetworkData] = useState({
    mainnet: {
      activePositions: [],
      currentPnL: 0,
      profit24h: 0,
    },
    testnet: {
      activePositions: [],
      currentPnL: 0,
      profit24h: 0,
    },
  });

  // Get current network's data
  const currentData = useMemo(() => networkData[activeNetwork] || networkData.mainnet, [networkData, activeNetwork]);

  // CRITICAL: Use dataStream (same as TradesStrip) to get active positions and account data
  useEffect(() => {
    // Subscribe to trades updates (active positions)
    const onStatus = (data) => {
      const net = detectNetworkFromPayload(data, activeNetwork);
      const t = data?.trades || data || {};
      const activePositions = Array.isArray(t.active) ? t.active : [];

      setNetworkData(prev => ({
        ...prev,
        [net]: {
          ...prev[net] || { activePositions: [], currentPnL: 0, profit24h: 0 },
          activePositions,
        },
      }));
    };

    // Subscribe to account updates (24h P&L and server currentPnL)
    const onAccount = (data) => {
      const net = detectNetworkFromPayload(data, activeNetwork);

      setNetworkData(prev => ({
        ...prev,
        [net]: {
          ...prev[net] || { activePositions: [], currentPnL: 0, profit24h: 0 },
          profit24h: data?.profit24h ?? prev[net]?.profit24h ?? 0,
          // Only update currentPnL from server if we have no active positions
          // (will be calculated from positions if they exist)
          currentPnL: (prev[net]?.activePositions?.length || 0) === 0
            ? (data?.totalPnL ?? prev[net]?.currentPnL ?? 0)
            : prev[net]?.currentPnL ?? 0,
        },
      }));
    };

    const unsubTrades = dataStream.subscribe('trades', onStatus);
    const unsubAccount = dataStream.subscribe('account', onAccount);

    // Get latest data immediately
    const latestTrades = dataStream.getLatest('trades');
    if (latestTrades) onStatus(latestTrades);

    const latestAccount = dataStream.getLatest('account');
    if (latestAccount) onAccount(latestAccount);

    return () => {
      try { unsubTrades(); } catch { }
      try { unsubAccount(); } catch { }
    };
  }, [activeNetwork]);

  // CRITICAL: Use the currentPnL from snapshot (matches parent box exactly)
  // The snapshot.currentPnL is calculated in TradesStrip using the same logic as the parent box
  const calculatedCurrentPnL = useMemo(() => {
    // Priority 1: Use currentPnL directly from snapshot (matches parent box exactly)
    if (details?.snapshot?.currentPnL !== undefined && details?.snapshot?.currentPnL !== null) {
      return Number(details.snapshot.currentPnL) || 0;
    }

    // Priority 2: Calculate from snapshot positions (same as parent box)
    if (details?.snapshot?.active && Array.isArray(details.snapshot.active) && details.snapshot.active.length > 0) {
      const active = details.snapshot.active;
      // Use EXACT same logic as TradesStrip parent box
      return active.reduce((sum, pos) => {
        const pnl = Number(pos.pnl || 0); // Same as TradesStrip: pos.pnl
        return sum + (Number.isFinite(pnl) ? pnl : 0);
      }, 0);
    }

    // Priority 3: Calculate from positions array in snapshot
    if (details?.snapshot?.positions && Array.isArray(details.snapshot.positions) && details.snapshot.positions.length > 0) {
      return details.snapshot.positions.reduce((sum, pos) => {
        const pnl = Number(pos.pnl || 0);
        return sum + (Number.isFinite(pnl) ? pnl : 0);
      }, 0);
    }

    // Fallback: Use cached value from server
    return currentData.currentPnL || 0;
  }, [details?.snapshot, currentData.currentPnL]);

  // Get the value to display (same as dashboard)
  const displayValue = useMemo(() => {
    return finalIs24hPnL ? currentData.profit24h : calculatedCurrentPnL;
  }, [finalIs24hPnL, currentData.profit24h, calculatedCurrentPnL]);

  // Get color based on value (same logic as dashboard)
  const getPnLColor = (value) => {
    return (value || 0) >= 0 ? 'text-green-400' : 'text-red-400';
  };

  const formatCurrency = (value) => {
    const num = Number(value || 0);
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(num);
  };

  const borderColor = displayValue >= 0 ? 'border-green-400 bg-green-400/10' : 'border-red-400 bg-red-400/10';
  const textColor = getPnLColor(displayValue);
  const title = finalIs24hPnL ? '24H P&L' : 'CURRENT P&L';
  // CRITICAL: Use positions from snapshot if available (most accurate), otherwise use dataStream
  const positionList = useMemo(() => {
    // Priority: details snapshot > network data
    if (details?.snapshot?.active && Array.isArray(details.snapshot.active)) {
      return details.snapshot.active;
    }
    if (details?.snapshot?.positions && Array.isArray(details.snapshot.positions)) {
      return details.snapshot.positions;
    }
    if (details?.data?.active && Array.isArray(details.data.active)) {
      return details.data.active;
    }
    // Fallback to dataStream
    return currentData.activePositions || [];
  }, [details, currentData.activePositions]);

  // CRITICAL: Extract trade list for 24h PnL view
  const tradeList = useMemo(() => {
    if (!finalIs24hPnL) return [];

    // Priority: details snapshot > details data
    if (details?.snapshot?.trades && Array.isArray(details.snapshot.trades)) {
      return details.snapshot.trades;
    }
    if (details?.data?.trades && Array.isArray(details.data.trades)) {
      return details.data.trades;
    }
    if (details?.data?.history && Array.isArray(details.data.history)) {
      return details.data.history;
    }
    // Also check top-level trades (direct API response)
    if (details?.trades && Array.isArray(details.trades)) {
      return details.trades;
    }

    return [];
  }, [details, finalIs24hPnL]);

  return (
    <div className="flex flex-col h-full overflow-hidden justify-center items-center">
      <div className="text-sm md:text-lg font-bold text-hacker-green mb-4 md:mb-8">{title}</div>

      {/* Single box showing exact dashboard value */}
      <div className={`p-4 md:p-8 border-2 rounded ${borderColor} w-full max-w-2xl`}>
        <div className="flex items-center justify-center" style={{ minHeight: '150px' }}>
          <TickerNumber
            value={displayValue}
            formatFn={formatCurrency}
            className={`font-hacker text-3xl md:text-6xl lg:text-7xl font-bold edgy-numbers ${textColor}`}
            color={textColor}
          />
        </div>
      </div>

      {/* Display list based on view type */}
      {!finalIs24hPnL ? (
        <div className="w-full max-w-3xl mt-6 md:mt-8">
          <div className="text-xs md:text-sm text-hacker-green/70 uppercase tracking-wider mb-3">
            Active Positions
          </div>
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {positionList.length === 0 && (
              <div className="p-3 border border-hacker-green/40 rounded text-xs md:text-sm text-hacker-green/60">
                No active positions at the moment.
              </div>
            )}
            {positionList.map((pos, idx) => {
              const symbol = pos.symbol || 'UNKNOWN';
              const side = (pos.side || (Number(pos.positionAmt || pos.quantity || 0) >= 0 ? 'LONG' : 'SHORT')).toUpperCase();
              const pnlValue = Number(pos.pnl || pos.unrealizedPnl || pos.up || 0);
              const entry = Number(pos.entryPrice || 0);
              const mark = Number(pos.currentPrice || pos.markPrice || entry);
              const quantity = Number(pos.quantity || pos.positionAmt || 0);
              const leverage = Number(pos.leverage || pos.l || 1);
              const stopLoss = pos.stopLoss || pos.stopLossPercent || null;
              const takeProfit = pos.takeProfit || pos.takeProfitPercent || null;
              const hasPositionHelper = pos.hasPositionHelper;
              const positionHelperActive = pos.positionHelperActive;
              const isProfit = pnlValue >= 0;
              return (
                <div
                  key={`${symbol}-${idx}`}
                  className={`p-3 md:p-4 border-2 rounded bg-black/20 backdrop-blur-sm transition-colors ${isProfit ? 'border-green-400/60' : 'border-red-400/60'}`}
                >
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm md:text-base text-hacker-green font-bold">{symbol}</span>
                      <span className={`px-2 py-1 text-2xs md:text-xs rounded ${side === 'LONG' ? 'bg-green-500/20 text-green-300' : 'bg-red-500/20 text-red-300'}`}>
                        {side}
                      </span>
                      {hasPositionHelper && (
                        <span className="px-2 py-1 text-2xs rounded border border-green-500/60 bg-green-500/10 text-green-300">
                          🛡 Helper {positionHelperActive ? 'Active' : 'Inactive'}
                        </span>
                      )}
                    </div>
                    <TickerNumber
                      value={pnlValue}
                      formatFn={formatCurrency}
                      className={`font-hacker text-base md:text-xl ${isProfit ? 'text-green-400' : 'text-red-400'}`}
                      color={isProfit ? 'text-green-400' : 'text-red-400'}
                    />
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-3 text-2xs md:text-xs text-hacker-green/60 font-mono">
                    <div>Qty: {quantity.toFixed(4)}</div>
                    <div>Entry: ${entry.toFixed(4)}</div>
                    <div>Mark: ${mark.toFixed(4)}</div>
                    <div>Lev: {leverage}x</div>
                  </div>
                  {(stopLoss || takeProfit) && (
                    <div className="grid grid-cols-2 gap-2 mt-2 text-2xs md:text-xs text-hacker-green/60 font-mono border-t border-hacker-green/30 pt-2">
                      {stopLoss && (
                        <div className="text-red-400">
                          SL: {((stopLoss || 0) * 100).toFixed(2)}%
                          {pos.stopLossPrice && <div className="text-gray-500">${Number(pos.stopLossPrice).toFixed(4)}</div>}
                        </div>
                      )}
                      {takeProfit && (
                        <div className="text-green-400">
                          TP: {((takeProfit || 0) * 100).toFixed(2)}%
                          {pos.takeProfitPrice && <div className="text-gray-500">${Number(pos.takeProfitPrice).toFixed(4)}</div>}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="w-full max-w-3xl mt-6 md:mt-8">
          <div className="text-xs md:text-sm text-hacker-green/70 uppercase tracking-wider mb-3">
            Trades (Past 24H)
          </div>
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {tradeList.length === 0 && (
              <div className="p-3 border border-hacker-green/40 rounded text-xs md:text-sm text-hacker-green/60">
                No trades found in the past 24 hours.
              </div>
            )}
            {tradeList.map((trade, idx) => {
              const symbol = trade.symbol || 'UNKNOWN';
              const side = (trade.side || 'UNKNOWN').toUpperCase();
              const pnlValue = Number(trade.realizedPnl || trade.pnl || 0);
              const isProfit = pnlValue >= 0;
              const time = new Date(trade.timestamp || trade.time || Date.now()).toLocaleString();

              return (
                <div
                  key={`${symbol}-${idx}`}
                  className={`p-3 md:p-4 border-2 rounded bg-black/20 backdrop-blur-sm transition-colors ${isProfit ? 'border-green-400/60' : 'border-red-400/60'}`}
                >
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm md:text-base text-hacker-green font-bold">{symbol}</span>
                      <span className={`px-2 py-1 text-2xs md:text-xs rounded ${side === 'LONG' || side === 'BUY' ? 'bg-green-500/20 text-green-300' : 'bg-red-500/20 text-red-300'}`}>
                        {side}
                      </span>
                    </div>
                    <TickerNumber
                      value={pnlValue}
                      formatFn={formatCurrency}
                      className={`font-hacker text-base md:text-xl ${isProfit ? 'text-green-400' : 'text-red-400'}`}
                      color={isProfit ? 'text-green-400' : 'text-red-400'}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 mt-2 text-2xs md:text-xs text-hacker-green/60 font-mono border-t border-hacker-green/30 pt-2">
                    <div>Time: {time}</div>
                    <div>Price: {formatCurrency(trade.price || trade.entryPrice || 0)}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

// Emergency Close Button Component - Uses multiple strategies to force close stuck positions
const EmergencyCloseButton = () => {
  const [isClosing, setIsClosing] = useState(false);
  const [result, setResult] = useState(null);

  const handleEmergencyClose = async () => {
    if (!confirm('🚨 EMERGENCY CLOSE: This will forcefully close ALL open positions using multiple strategies.\n\nThis is more aggressive than the regular close and will:\n- Try WebSocket API first\n- Fallback to REST API if needed\n- Use multiple retry attempts with different quantity calculations\n- Verify each position is actually closed\n\nAre you absolutely sure?')) {
      return;
    }

    setIsClosing(true);
    setResult(null);

    try {
      const response = await fetch('/api/trading/emergency-close-all', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      setResult(data);

      if (data.success !== false) {
        const successMsg = `✅ Emergency close executed!\n\n` +
          `📊 Results:\n` +
          `   • Total positions: ${data.total}\n` +
          `   • Successfully closed: ${data.closed}\n` +
          `   • Failed: ${data.errors?.length || 0}\n\n` +
          (data.details && data.details.length > 0
            ? `Details:\n${data.details.map(d => `   • ${d.symbol}: ${d.verified ? '✅ Verified' : '⚠️ Unverified'} (${d.method || 'unknown'})`).join('\n')}\n\n`
            : '') +
          (data.errors && data.errors.length > 0
            ? `Errors:\n${data.errors.map(e => `   • ${e.symbol}: ${e.error}`).join('\n')}`
            : 'All positions closed successfully!');

        alert(successMsg);
        // Refresh to update positions
        setTimeout(() => window.location.reload(), 1000);
      } else {
        alert(`❌ Emergency close failed: ${data.message || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Emergency close error:', error);
      alert(`❌ Failed to execute emergency close: ${error.message}`);
      setResult({ success: false, error: error.message });
    } finally {
      setIsClosing(false);
    }
  };

  return (
    <div className="flex flex-col items-end w-full md:w-auto">
      <button
        onClick={handleEmergencyClose}
        disabled={isClosing}
        className={`
          px-4 md:px-6 py-2 md:py-3 rounded-lg font-bold text-sm md:text-lg
          transition-all duration-200 w-full md:w-auto
          ${isClosing
            ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
            : 'bg-red-600 hover:bg-red-700 text-white hover:shadow-lg hover:shadow-red-500/50'
          }
          border-2 border-red-500
          active:scale-95
        `}
        title="🚨 EMERGENCY CLOSE: Force close all positions using multiple strategies (WebSocket + REST API fallback + verification)"
      >
        {isClosing ? '⏳ Closing...' : '🚨 EMERGENCY CLOSE'}
      </button>
      {result && (
        <div className={`mt-2 text-xs ${result.success ? 'text-green-400' : 'text-red-400'}`}>
          {result.success
            ? `✅ Closed ${result.closed}/${result.total} positions`
            : `❌ Failed: ${result.error || 'Unknown error'}`
          }
        </div>
      )}
    </div>
  );
};

const MarketEventsDetails = ({ data }) => {
  const { events, riskScore, riskLevel } = data || {};
  const score = Number(riskScore || 0);

  return (
    <div className="h-full overflow-auto p-4 space-y-4">
      <div className="text-hacker-green font-hacker text-xl mb-4">📅 Market Events & Sentiment</div>

      {/* Risk Score */}
      <div className="border-2 border-hacker-green rounded p-4 bg-black/50">
        <h3 className="text-hacker-green font-bold mb-3">Market Risk Level</h3>
        <div className="flex items-center space-x-6">
          <div className={`text-4xl font-bold ${score >= 0.8 ? 'text-red-400' : score >= 0.5 ? 'text-yellow-400' : 'text-green-400'
            }`}>
            {riskLevel || (score >= 0.8 ? 'HIGH' : score >= 0.5 ? 'MEDIUM' : 'LOW')}
          </div>
          <div className="flex-1">
            <div className="text-hacker-green/70 text-sm mb-1">Risk Score: {(score * 100).toFixed(0)}/100</div>
            <div className="w-full bg-gray-700 h-2 rounded-full overflow-hidden">
              <div
                className={`h-full ${score >= 0.8 ? 'bg-red-400' : score >= 0.5 ? 'bg-yellow-400' : 'bg-green-400'}`}
                style={{ width: `${score * 100}%` }}
              />
            </div>
          </div>
        </div>
        <div className="mt-4 text-hacker-green/80 text-sm">
          Based on {events?.length || 0} recent high-impact economic events and news sentiment.
        </div>
      </div>

      {/* Events List */}
      <div className="border-2 border-hacker-green rounded p-4 bg-black/50">
        <h3 className="text-hacker-green font-bold mb-3">Recent High-Impact Events</h3>
        {(!events || events.length === 0) ? (
          <div className="text-gray-500 italic">No significant events detected recently.</div>
        ) : (
          <div className="space-y-3">
            {events.map((event, idx) => (
              <div key={idx} className="border border-gray-700 rounded p-3 hover:bg-white/5 transition-colors">
                <div className="flex justify-between items-start">
                  <div className="font-bold text-hacker-green">{event.title}</div>
                  <div className="text-xs text-gray-400 whitespace-nowrap">
                    {new Date(event.date).toLocaleString()}
                  </div>
                </div>
                <div className="flex justify-between items-center mt-2">
                  <span className={`text-xs px-2 py-0.5 rounded ${(event.impact || '').toLowerCase() === 'high' ? 'bg-red-900/50 text-red-300' : 'bg-gray-800 text-gray-300'
                    }`}>
                    {event.impact || 'Unknown'} Impact
                  </span>
                  <span className="text-xs text-blue-300">{event.source || 'News'}</span>
                </div>
                {event.url && (
                  <a href={event.url} target="_blank" rel="noopener noreferrer" className="text-xs text-cyan-400 hover:underline mt-1 block truncate">
                    Read Source
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const DetailsPanel = ({ details, lastRequestType }) => {
  const [selectedTrade, setSelectedTrade] = useState(null);

  // CRITICAL: Fetch RL status and active positions in real-time (only when rl-manager is active)
  const isRLManager = details?.type === 'rl-manager';
  const { data: rlStatusData, isLoading: rlLoading } = useQuery({
    queryKey: ['rl-status-details'],
    queryFn: async () => {
      const response = await fetch('/api/rl/status');
      if (!response.ok) {
        if (response.status === 404 || response.status === 503) {
          return null; // Service not running or stale data
        }
        throw new Error(`Failed to fetch RL status: ${response.status}`);
      }
      const result = await response.json();
      return result.success ? result.data : null;
    },
    enabled: isRLManager, // Only fetch when RL manager panel is active
    refetchInterval: isRLManager ? 5000 : false, // Refresh every 5 seconds when active
    staleTime: 2000,
    retry: 1,
  });

  // CRITICAL: Fetch active positions count from real-time endpoint
  const { data: activeTradesData } = useQuery({
    queryKey: ['active-trades-for-rl'],
    queryFn: async () => {
      const response = await fetch('/api/details/active-trades');
      if (!response.ok) return { active: [] };
      const result = await response.json();
      return result.data || { active: [] };
    },
    enabled: isRLManager, // Only fetch when RL manager panel is active
    refetchInterval: isRLManager ? 5000 : false,
    staleTime: 2000,
  });

  const renderDetails = () => {
    switch (details?.type) {
      case 'dashboard':
        // Dashboard view - show a message or redirect (this shouldn't appear in DetailsPanel)
        return (
          <div className="h-full flex items-center justify-center">
            <div className="text-hacker-green text-sm font-hacker">
              Dashboard view - All functionality accessible via tabs
            </div>
          </div>
        );

      case 'market-events':
        return <MarketEventsDetails data={details.data} />;

      case 'show-logs':
        // Use enhanced logs viewer with Redis integration
        return <EnhancedLogsViewer />;

      case 'services-status':
        return <div className="h-full"><ServicesStatus /></div>;

      case 'account-balance-request':
      case 'account-balance-details':
        return (() => {
          // CRITICAL: Support both request (from unified endpoint) and details (from WebSocket)
          const snapshot = details.snapshot || details.data?.snapshot || details.data || {};
          const totalBalance = Number(snapshot.accountBalance || snapshot.total || 0);
          const amountInTrade = Number(snapshot.amountInTrade || 0);
          const amountInTradeNotional = Number(snapshot.amountInTradeNotional || 0);
          const available = Number(snapshot.availableBalance || (totalBalance - amountInTrade));
          const activePositionsCount = Number(snapshot.activePositionsCount || 0);

          // CRITICAL: Use details from unified endpoint if available
          const balance24hAgo = Number(snapshot.balance24hAgo || (totalBalance - (snapshot.profit24h || 0)) || 0);
          const balanceChange24h = Number(snapshot.balanceChange24h || snapshot.profit24h || 0);
          const balanceChangePercent24h = Number(snapshot.balanceChangePercent24h || (balance24hAgo > 0 ? (balanceChange24h / balance24hAgo) * 100 : 0));
          const isBalanceIncrease = balanceChange24h >= 0;

          return (
            <div>
              <div className="space-y-3 mb-4">
                <div className="p-3 md:p-4 border-2 border-hacker-green rounded bg-black/30">
                  <div className="text-base md:text-xl font-bold mb-2 text-hacker-green">💰 Total Balance</div>
                  <div className="text-xl md:text-3xl font-mono text-green-400">${totalBalance.toFixed(2)}</div>
                  {/* CRITICAL: Show 24h balance change */}
                  {balance24hAgo > 0 && (
                    <div className="mt-3 pt-3 border-t border-hacker-green/30">
                      <div className="text-xs md:text-sm text-gray-300 mb-1">24 Hours Change</div>
                      <div className="flex items-center gap-2">
                        <span className={`text-sm md:text-lg font-mono font-bold ${isBalanceIncrease ? 'text-green-400' : 'text-red-400'}`}>
                          {isBalanceIncrease ? '+' : ''}${balanceChange24h.toFixed(2)}
                        </span>
                        <span className={`text-xs md:text-sm font-mono ${isBalanceIncrease ? 'text-green-300' : 'text-red-300'}`}>
                          ({isBalanceIncrease ? '+' : ''}{balanceChangePercent24h.toFixed(2)}%)
                        </span>
                      </div>
                      <div className="text-2xs md:text-xs text-gray-400 mt-1">
                        Balance 24h ago: ${balance24hAgo.toFixed(2)}
                      </div>
                    </div>
                  )}
                </div>
                <div className="p-3 md:p-4 border-2 border-hacker-green rounded bg-black/30">
                  <div className="text-sm md:text-lg font-bold mb-2 text-hacker-green">💵 Available Balance</div>
                  <div className="text-lg md:text-2xl font-mono text-green-400">${available.toFixed(2)}</div>
                  <div className="text-xs md:text-sm text-gray-300 mt-2">Total - In Trade</div>
                </div>
                <div className="p-3 md:p-4 border-2 border-hacker-green rounded bg-black/30">
                  <div className="text-sm md:text-lg font-bold mb-2 text-hacker-green">📊 Amount In Trade</div>
                  <div className="text-lg md:text-2xl font-mono text-yellow-400">${amountInTrade.toFixed(2)}</div>
                  <div className="text-xs md:text-sm text-gray-300 mt-2">Currently invested in positions</div>
                  {amountInTradeNotional > 0 && (
                    <div className="text-xs md:text-sm text-gray-400 mt-1">
                      Notional (leveraged): ${amountInTradeNotional.toFixed(2)}
                    </div>
                  )}
                  {activePositionsCount > 0 && (
                    <div className="text-xs md:text-sm text-gray-400 mt-1">
                      Active Positions: {activePositionsCount}
                    </div>
                  )}
                </div>
              </div>
              {(details.data?.assets || []).length > 0 && (
                <div className="space-y-2">
                  <div className="font-bold">Asset Breakdown:</div>
                  {(details.data?.assets || []).map((a, i) => (
                    <div key={i} className="p-4 border-2 border-hacker-green rounded bg-black/30 mb-3">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm text-gray-300">Asset</span>
                        <span className="text-lg font-bold font-mono text-hacker-green">{a.asset}</span>
                      </div>
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm text-gray-300">Balance</span>
                        <span className="text-base font-mono text-green-400">{a.balance?.toFixed ? a.balance.toFixed(4) : a.balance}</span>
                      </div>
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm text-gray-300">Value</span>
                        <span className="text-base font-mono text-yellow-400">${a.value?.toFixed ? a.value.toFixed(2) : a.value}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-300">Share</span>
                        <span className="text-base font-mono text-hacker-green">{(a.percentage || 0).toFixed(1)}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })();

      case 'active-trades-details':
        // CRITICAL: Prioritize socket data (details.data.active) which has TP/SL prices from backend
        // Only fall back to snapshot if socket data is not available
        const activeTrades = details?.data?.active || details?.snapshot?.active || details?.snapshot?.positions || [];
        return (
          <div className="space-y-3">
            <div className="mb-3 md:mb-4 p-2 md:p-3 border-2 border-hacker-green rounded bg-black/50">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 mb-2">
                <div>
                  <div className="text-base md:text-xl font-bold text-hacker-green">📊 Active Positions</div>
                  <div className="text-sm md:text-lg font-bold text-green-400">Total: {activeTrades.length}</div>
                </div>
                {activeTrades.length > 0 && (
                  <EmergencyCloseButton />
                )}
              </div>
            </div>
            <div className="space-y-1.5">
              {activeTrades.map((t, i) => (
                <ActiveTradeCard key={i} trade={t} />
              ))}
            </div>
            {(!details.data?.active || details.data.active.length === 0) && (
              <div className="text-center p-4 border border-hacker-green rounded opacity-75">
                No active positions
              </div>
            )}
            <div className="mt-4">
              <div className="mb-2 text-sm font-bold">Live Logs</div>
              <InlineLogs mode="compact" />
            </div>
          </div>
        );

      case 'trade-balance-details':
        return (
          <div>
            <div className="mb-2">Trade Balance</div>
            <div className="space-y-2">
              {(() => {
                const snapshot = details.snapshot || details.data?.snapshot || details.data || {};
                const activePositions = snapshot.positions || details.data?.active || [];
                const rows = activePositions.map((t) => {
                  const entry = Number(t.entryPrice || 0);
                  const qty = Number(t.quantity || 0);
                  const lev = Number(t.leverage || 1);
                  const notional = entry * qty;
                  const margin = lev > 0 ? notional / lev : notional;
                  return { ...t, margin, notional };
                });
                const totalMargin = rows.reduce((s, r) => s + (r.margin || 0), 0);
                const totalNotional = rows.reduce((s, r) => s + (r.notional || 0), 0);
                return (
                  <div>
                    <div className="mb-2">Totals: Margin ${totalMargin.toFixed(2)} • Notional ${totalNotional.toFixed(2)}</div>
                    {rows.map((r, i) => (
                      <div key={i} className="p-2 border border-hacker-green rounded">
                        <div className="flex justify-between"><span>{r.symbol}</span><span>{r.side}</span></div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>Qty: {r.quantity}</div>
                          <div>Entry: ${r.entryPrice}</div>
                          <div>Mark: ${r.currentPrice}</div>
                          <div>Leverage: {r.leverage}x</div>
                          <div>Margin: ${r.margin.toFixed(2)}</div>
                          <div>Notional: ${r.notional.toFixed(2)}</div>
                        </div>
                      </div>
                    ))}
                    {rows.length === 0 && 'No positions open'}
                  </div>
                );
              })()}
            </div>
          </div>
        );

      case 'pnl24h-details':
      case 'pnl24h-request': {
        // Support both data and snapshot structures for backward compatibility
        const tradeData = details.data || details.snapshot || {};
        const trades = Array.isArray(tradeData.trades) ? tradeData.trades : [];
        const totalPnL = tradeData.pnl ?? tradeData.profit24h ?? trades.reduce((sum, t) => sum + (Number(t.realizedPnl ?? t.pnl ?? 0)), 0);

        // Enhanced console logging for browser debugging
        console.log('📊 24H P&L Details Panel:', {
          type: details.type,
          hasData: !!details.data,
          hasSnapshot: !!details.snapshot,
          tradesCount: trades.length,
          totalPnL: totalPnL,
          period: tradeData.period,
          fetchError: tradeData.fetchError,
          note: tradeData.note,
          tradeDataKeys: Object.keys(tradeData),
          sampleTrade: trades[0] || null
        });

        if (trades.length === 0) {
          console.warn('⚠️ No trades found in 24H P&L:', {
            tradeData,
            allKeys: Object.keys(tradeData),
            hasTradesArray: Array.isArray(tradeData.trades),
            tradesValue: tradeData.trades
          });
        }

        // Handler to show trade details when clicked
        const handleTradeClick = (trade) => {
          setSelectedTrade(trade);
          // Dispatch event to show trade in "last closed order" view
          window.dispatchEvent(new CustomEvent('ui:details', {
            detail: {
              type: 'last-closed-order',
              data: {
                trade: trade,
                isFrom24hPnL: true,
                originalData: details.data // Store original data for back button
              }
            }
          }));
        };

        return (
          <div className="flex flex-col h-full">
            <div className="mb-4 md:mb-6 p-3 md:p-4 border-2 border-hacker-green rounded bg-black/40">
              <div className="text-lg md:text-2xl font-bold text-hacker-green mb-2 flex items-center justify-between gap-3">
                <span>📈 {tradeData.period || 'Last 24 Hours - Closed Trades'}</span>
                <TickerNumber
                  value={totalPnL}
                  formatFn={(v) => {
                    const num = Number(v || 0);
                    return `${num >= 0 ? '+' : ''}$${Math.abs(num).toFixed(2)}`;
                  }}
                  className={`font-hacker text-xl md:text-3xl ${totalPnL >= 0 ? 'text-green-400' : 'text-red-400'}`}
                  color={totalPnL >= 0 ? 'text-green-400' : 'text-red-400'}
                />
              </div>
              <div className="text-xs md:text-sm text-hacker-green/70">
                Total Trades: {trades.length} | Click any trade to view details
              </div>
              {tradeData.note && (
                <div className="text-xs text-yellow-400 mt-1 italic">
                  ℹ️ {tradeData.note}
                </div>
              )}
              {tradeData.fetchError && (
                <div className="text-xs text-yellow-400 mt-1">
                  ⚠️ Warning: {tradeData.fetchError}
                </div>
              )}
            </div>
            <div className="space-y-2 max-h-[28rem] overflow-y-auto pr-1">
              {trades.length === 0 && (
                <div className="p-4 border-2 border-hacker-green/40 rounded bg-black/30 text-center">
                  <div className="text-hacker-green/70 text-sm md:text-base mb-2">
                    No closed trades found in the last 24 hours.
                  </div>
                  <div className="text-hacker-green/50 text-xs md:text-sm">
                    {tradeData.fetchError
                      ? 'Could not fetch trades from API. Check console for details.'
                      : 'Closed trades will appear here once positions are closed.'}
                  </div>
                </div>
              )}
              {trades.map((trade, index) => {
                const pnlValue = Number(trade.realizedPnl ?? trade.pnl ?? 0);
                const pnlPercent = Number(trade.pnlPercent ?? trade.percentagePnL ?? 0);
                const isProfit = pnlValue >= 0;
                const timestamp = Number(trade.timestamp || trade.closeTime || trade.time || Date.now());
                const formattedTime = new Date(timestamp).toLocaleString();

                // Get close reason with friendly labels
                const closeReason = trade.closeReason || trade.close_reason || 'UNKNOWN';
                const closeReasonLabels = {
                  'TP_HIT': '🎯 Take Profit',
                  'SL_HIT': '🛑 Stop Loss',
                  'MANUAL_CLOSE': '👤 Manual Close',
                  'SCRIPT_CLOSE': '🤖 Auto Close',
                  'ALREADY_CLOSED': '✅ Already Closed',
                  'take_profit': '🎯 Take Profit',
                  'stop_loss': '🛑 Stop Loss',
                  'manual_close': '👤 Manual Close'
                };
                const closeReasonLabel = closeReasonLabels[closeReason] || closeReason;

                return (
                  <div
                    key={`${trade.symbol || 'trade'}-${trade.orderId || trade.id || index}`}
                    onClick={() => handleTradeClick(trade)}
                    className={`p-3 md:p-4 border-2 rounded bg-black/25 backdrop-blur-sm transition-all cursor-pointer hover:bg-black/40 hover:scale-[1.02] active:scale-[0.98] ${isProfit ? 'border-green-400/60 hover:border-green-400' : 'border-red-400/60 hover:border-red-400'}`}
                    title="Click to view full trade details"
                  >
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 mb-2">
                      <div className="flex-1">
                        <div className="font-mono text-sm md:text-base text-hacker-green font-bold">{trade.symbol || 'UNKNOWN'}</div>
                        <div className="text-2xs md:text-xs text-hacker-green/60 uppercase tracking-wide">
                          {(trade.side || 'UNKNOWN').toUpperCase()} • {formattedTime}
                        </div>
                        <div className="text-2xs md:text-xs text-hacker-green/50 mt-1">
                          {closeReasonLabel}
                        </div>
                        {/* Show additional trade info */}
                        {trade.entryPrice && trade.exitPrice && (
                          <div className="text-2xs md:text-xs text-hacker-green/40 mt-1">
                            Entry: ${Number(trade.entryPrice).toFixed(4)} → Exit: ${Number(trade.exitPrice).toFixed(4)}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col items-end">
                        <TickerNumber
                          value={pnlValue}
                          formatFn={(v) => `${v >= 0 ? '+' : ''}$${Math.abs(v).toFixed(2)}`}
                          className={`font-hacker text-base md:text-xl ${isProfit ? 'text-green-400' : 'text-red-400'}`}
                          color={isProfit ? 'text-green-400' : 'text-red-400'}
                        />
                        <span className={`text-2xs md:text-xs font-mono ${isProfit ? 'text-green-300/80' : 'text-red-300/80'}`}>
                          {pnlPercent >= 0 ? '+' : ''}{pnlPercent.toFixed(2)}%
                        </span>
                        {trade.quantity && (
                          <span className="text-2xs md:text-xs text-hacker-green/50 mt-1">
                            Qty: {Number(trade.quantity).toFixed(4)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      }

      case 'current-pnl-request':
      case 'current-pnl-details':
        // Use React component for real-time updates
        return React.createElement(RealTimePnLView, { details });

      case 'last-closed-order': {
        const trade = details.data?.trade || selectedTrade;
        if (!trade) {
          return (
            <div className="p-4 border-2 border-hacker-green/40 rounded text-center">
              <div className="text-hacker-green/70 text-sm">No trade selected</div>
            </div>
          );
        }

        const pnlValue = Number(trade.realizedPnl ?? trade.pnl ?? 0);
        const pnlPercent = Number(trade.pnlPercent ?? trade.percentagePnL ?? 0);
        const isProfit = pnlValue >= 0;
        const timestamp = Number(trade.timestamp || trade.closeTime || trade.time || Date.now());
        const formattedTime = new Date(timestamp).toLocaleString();
        const entryTime = trade.openTime ? new Date(Number(trade.openTime)).toLocaleString() : 'N/A';

        // Get close reason with friendly labels
        const closeReason = trade.closeReason || trade.close_reason || 'UNKNOWN';
        const closeReasonLabels = {
          'TP_HIT': '🎯 Take Profit Hit',
          'SL_HIT': '🛑 Stop Loss Hit',
          'MANUAL_CLOSE': '👤 Manual Close',
          'SCRIPT_CLOSE': '🤖 Auto Close',
          'ALREADY_CLOSED': '✅ Already Closed',
          'take_profit': '🎯 Take Profit',
          'stop_loss': '🛑 Stop Loss',
          'manual_close': '👤 Manual Close'
        };
        const closeReasonLabel = closeReasonLabels[closeReason] || closeReason;

        return (
          <div className="flex flex-col h-full overflow-y-auto">
            <div className="mb-4 p-4 border-2 border-hacker-green rounded bg-black/40">
              <div className="text-xl md:text-2xl font-bold text-hacker-green mb-3 flex items-center justify-between">
                <span>📋 Last Closed Order</span>
                {details.data?.isFrom24hPnL && (
                  <button
                    onClick={() => {
                      window.dispatchEvent(new CustomEvent('ui:details', {
                        detail: { type: 'pnl24h-request', data: details.data?.originalData }
                      }));
                    }}
                    className="text-xs px-2 py-1 border border-hacker-green rounded hover:bg-hacker-green hover:text-black transition-colors"
                  >
                    ← Back to 24H P&L
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-4">
              {/* Trade Header */}
              <div className={`p-4 border-2 rounded ${isProfit ? 'border-green-400/60 bg-green-500/10' : 'border-red-400/60 bg-red-500/10'}`}>
                <div className="flex items-center justify-between mb-3">
                  <div className="font-mono text-xl md:text-2xl text-hacker-green font-bold">
                    {trade.symbol || 'UNKNOWN'}
                  </div>
                  <div className={`px-3 py-1 rounded text-sm font-bold ${(trade.side || '').toUpperCase() === 'LONG' || (trade.side || '').toUpperCase() === 'BUY'
                    ? 'bg-green-500/30 text-green-300'
                    : 'bg-red-500/30 text-red-300'
                    }`}>
                    {(trade.side || 'UNKNOWN').toUpperCase()}
                  </div>
                </div>
                <TickerNumber
                  value={pnlValue}
                  formatFn={(v) => `${v >= 0 ? '+' : ''}$${Math.abs(v).toFixed(2)}`}
                  className={`font-hacker text-3xl md:text-4xl ${isProfit ? 'text-green-400' : 'text-red-400'}`}
                  color={isProfit ? 'text-green-400' : 'text-red-400'}
                />
                <div className={`text-lg font-mono mt-2 ${isProfit ? 'text-green-300/80' : 'text-red-300/80'}`}>
                  {pnlPercent >= 0 ? '+' : ''}{pnlPercent.toFixed(2)}%
                </div>
              </div>

              {/* Trade Details Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Entry Price */}
                <div className="p-3 border border-hacker-green/40 rounded bg-black/25">
                  <div className="text-xs text-hacker-green/60 mb-1">Entry Price</div>
                  <div className="text-lg font-mono text-hacker-green font-bold">
                    ${Number(trade.entryPrice || trade.ep || 0).toFixed(4)}
                  </div>
                  <div className="text-xs text-hacker-green/50 mt-1">{entryTime}</div>
                </div>

                {/* Exit Price */}
                <div className="p-3 border border-hacker-green/40 rounded bg-black/25">
                  <div className="text-xs text-hacker-green/60 mb-1">Exit Price</div>
                  <div className="text-lg font-mono text-hacker-green font-bold">
                    ${Number(trade.exitPrice || trade.closePrice || trade.cp || 0).toFixed(4)}
                  </div>
                  <div className="text-xs text-hacker-green/50 mt-1">{formattedTime}</div>
                </div>

                {/* Quantity */}
                <div className="p-3 border border-hacker-green/40 rounded bg-black/25">
                  <div className="text-xs text-hacker-green/60 mb-1">Quantity</div>
                  <div className="text-lg font-mono text-hacker-green font-bold">
                    {Number(trade.quantity || trade.qty || 0).toFixed(4)}
                  </div>
                </div>

                {/* Leverage */}
                <div className="p-3 border border-hacker-green/40 rounded bg-black/25">
                  <div className="text-xs text-hacker-green/60 mb-1">Leverage</div>
                  <div className="text-lg font-mono text-hacker-green font-bold">
                    {Number(trade.leverage || trade.l || 1)}x
                  </div>
                </div>

                {/* Margin */}
                <div className="p-3 border border-hacker-green/40 rounded bg-black/25">
                  <div className="text-xs text-hacker-green/60 mb-1">Margin Used</div>
                  <div className="text-lg font-mono text-hacker-green font-bold">
                    ${Number(trade.marginUSDT || trade.initialMargin || trade.margin || 0).toFixed(2)}
                  </div>
                </div>

                {/* Notional */}
                <div className="p-3 border border-hacker-green/40 rounded bg-black/25">
                  <div className="text-xs text-hacker-green/60 mb-1">Notional Value</div>
                  <div className="text-lg font-mono text-hacker-green font-bold">
                    ${Number(trade.notional || (trade.quantity || 0) * (trade.entryPrice || 0)).toFixed(2)}
                  </div>
                </div>
              </div>

              {/* Close Reason */}
              <div className="p-4 border-2 border-hacker-green/40 rounded bg-black/25">
                <div className="text-xs text-hacker-green/60 mb-2">Close Reason</div>
                <div className="text-base font-mono text-hacker-green font-bold">
                  {closeReasonLabel}
                </div>
              </div>

              {/* Order IDs */}
              {(trade.orderId || trade.id) && (
                <div className="p-3 border border-hacker-green/40 rounded bg-black/25">
                  <div className="text-xs text-hacker-green/60 mb-1">Order ID</div>
                  <div className="text-sm font-mono text-hacker-green/80 break-all">
                    {trade.orderId || trade.id}
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      }

      case 'total-trades-details':
        const trades = details.data?.trades || [];
        const showNetworks = details.data?.showNetworks || false;
        const isSessionTrades = details.data?.isSessionTrades || false;

        // Group trades by network if showNetworks is true
        const groupedTrades = showNetworks ? {
          mainnet: trades.filter(t => (t.network || '').toUpperCase() === 'MAINNET'),
          testnet: trades.filter(t => (t.network || '').toUpperCase() === 'TESTNET')
        } : null;

        return (
          <div>
            <div className="mb-3 md:mb-4 p-3 md:p-4 border-2 border-hacker-green rounded bg-black/50">
              <div className="text-lg md:text-2xl font-bold mb-2 text-hacker-green">📊 {details.data?.period || (isSessionTrades ? 'Session Trades (Current Run)' : 'All Trades')}</div>
              <div className="text-base md:text-xl font-bold text-green-400">Total: {details.data?.count || trades.length || 0}</div>
              {showNetworks && (
                <div className="text-sm text-hacker-green/70 mt-1">
                  Mainnet: {groupedTrades?.mainnet?.length || 0} | Testnet: {groupedTrades?.testnet?.length || 0}
                </div>
              )}
            </div>
            <div className="space-y-2 md:space-y-3 max-h-96 overflow-y-auto">
              {isSessionTrades ? (
                trades.length === 0 ? (
                  <div className="p-4 border-2 border-hacker-green/40 rounded bg-black/30 text-center">
                    <div className="text-hacker-green/70 text-sm md:text-base">
                      No closed trades in the current run yet.
                    </div>
                    <div className="text-hacker-green/50 text-xs md:text-sm mt-2">
                      Closed trades will appear here once positions are closed.
                    </div>
                  </div>
                ) : (
                  // SIMPLIFIED: Display session trades with only: coin, direction, percentage, time
                  trades.map((tr, i) => {
                    const marginUSDT = Number(tr.marginUSDT || 0);
                    const totalPnL = Number(tr.totalPnL || tr.pnl || 0);
                    const percentagePnL = Number(tr.percentagePnL || (marginUSDT > 0 ? (totalPnL / marginUSDT) * 100 : 0));
                    const isProfit = totalPnL >= 0;
                    const side = (tr.side || 'UNKNOWN').toUpperCase();
                    const tradeTime = new Date(tr.timestamp || Date.now());
                    const timeStr = tradeTime.toLocaleTimeString('en-US', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                      hour12: false
                    });

                    return (
                      <div
                        key={i}
                        className={`p-2 md:p-3 border-2 ${isProfit ? 'border-green-400/60' : 'border-red-400/60'} rounded bg-black/30 hover:bg-black/50 transition-colors cursor-pointer active:scale-95`}
                        onClick={() => setSelectedTrade(tr)}
                        title="Click to view LLM analysis"
                      >
                        <div className="flex flex-row justify-between items-center gap-3">
                          {/* Coin */}
                          <div className="text-sm md:text-base font-bold text-hacker-green font-mono flex-shrink-0">
                            {tr.symbol || 'UNKNOWN'}
                          </div>

                          {/* Direction */}
                          <div className={`px-2 py-1 rounded text-xs md:text-sm font-bold flex-shrink-0 ${side === 'LONG' || side === 'BUY'
                            ? 'bg-green-500/20 text-green-300'
                            : 'bg-red-500/20 text-red-300'
                            }`}>
                            {side === 'BUY' ? 'LONG' : side === 'SELL' ? 'SHORT' : side}
                          </div>

                          {/* Percentage */}
                          <div className={`text-sm md:text-base font-bold font-mono flex-shrink-0 ${isProfit ? 'text-green-400' : 'text-red-400'
                            }`}>
                            {isProfit ? '+' : ''}{percentagePnL.toFixed(2)}%
                          </div>

                          {/* Time */}
                          <div className="text-xs md:text-sm text-hacker-green/70 font-mono flex-shrink-0">
                            {timeStr}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )
              ) : showNetworks && groupedTrades ? (
                // Display grouped by network (legacy format)
                <>
                  {/* Mainnet Trades */}
                  {groupedTrades.mainnet.length > 0 && (
                    <div className="mb-4">
                      <div className="text-sm md:text-base font-bold text-green-400 mb-2 border-b border-green-400/30 pb-1">
                        🌐 MAINNET ({groupedTrades.mainnet.length})
                      </div>
                      {groupedTrades.mainnet.map((tr, i) => {
                        const pnl = Number(tr.realizedPnl || tr.pnl || 0);
                        const isProfit = pnl >= 0;
                        const tradeTime = new Date(tr.timestamp || tr.time || Date.now());
                        return (
                          <div
                            key={`mainnet-${i}`}
                            className="p-3 md:p-4 border-2 border-green-400/50 rounded bg-black/30 hover:bg-black/50 transition-colors mb-2 cursor-pointer active:scale-95"
                            onClick={() => setSelectedTrade(tr)}
                            title="Click to view LLM analysis"
                          >
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2">
                              <div className="flex-1">
                                <div className="text-base md:text-lg font-bold text-hacker-green font-mono">
                                  {tr.symbol || 'UNKNOWN'}
                                </div>
                              </div>
                              <div className="flex flex-col items-end">
                                <div className={`text-lg md:text-xl font-bold font-mono ${isProfit ? 'text-green-400' : 'text-red-400'}`}>
                                  {isProfit ? '+' : ''}${pnl.toFixed(2)}
                                </div>
                              </div>
                            </div>
                            <div className="mt-2 pt-2 border-t border-green-400/30">
                              <div className="text-xs md:text-sm text-hacker-green/70 font-mono">
                                {tradeTime.toLocaleString()}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Testnet Trades */}
                  {groupedTrades.testnet.length > 0 && (
                    <div className="mb-4">
                      <div className="text-sm md:text-base font-bold text-yellow-400 mb-2 border-b border-yellow-400/30 pb-1">
                        🧪 TESTNET ({groupedTrades.testnet.length})
                      </div>
                      {groupedTrades.testnet.map((tr, i) => {
                        const pnl = Number(tr.realizedPnl || tr.pnl || 0);
                        const isProfit = pnl >= 0;
                        const tradeTime = new Date(tr.timestamp || tr.time || Date.now());
                        return (
                          <div
                            key={`testnet-${i}`}
                            className="p-3 md:p-4 border-2 border-yellow-400/50 rounded bg-black/30 hover:bg-black/50 transition-colors mb-2 cursor-pointer active:scale-95"
                            onClick={() => setSelectedTrade(tr)}
                            title="Click to view LLM analysis"
                          >
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2">
                              <div className="flex-1">
                                <div className="text-base md:text-lg font-bold text-hacker-green font-mono">
                                  {tr.symbol || 'UNKNOWN'}
                                </div>
                              </div>
                              <div className="flex flex-col items-end">
                                <div className={`text-lg md:text-xl font-bold font-mono ${isProfit ? 'text-green-400' : 'text-red-400'}`}>
                                  {isProfit ? '+' : ''}${pnl.toFixed(2)}
                                </div>
                              </div>
                            </div>
                            <div className="mt-2 pt-2 border-t border-yellow-400/30">
                              <div className="text-xs md:text-sm text-hacker-green/70 font-mono">
                                {tradeTime.toLocaleString()}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : (
                // Display all trades (legacy format)
                trades.map((tr, i) => {
                  const pnl = Number(tr.realizedPnl || tr.pnl || 0);
                  const isProfit = pnl >= 0;
                  const tradeTime = new Date(tr.timestamp || tr.time || Date.now());
                  return (
                    <div
                      key={i}
                      className="p-3 md:p-4 border-2 border-hacker-green rounded bg-black/30 hover:bg-black/50 transition-colors cursor-pointer active:scale-95"
                      onClick={() => setSelectedTrade(tr)}
                      title="Click to view LLM analysis"
                    >
                      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2">
                        <div className="flex-1">
                          <div className="text-base md:text-lg font-bold text-hacker-green font-mono">
                            {tr.symbol || 'UNKNOWN'}
                          </div>
                        </div>
                        <div className="flex flex-col items-end">
                          <div className={`text-lg md:text-xl font-bold font-mono ${isProfit ? 'text-green-400' : 'text-red-400'}`}>
                            {isProfit ? '+' : ''}${pnl.toFixed(2)}
                          </div>
                        </div>
                      </div>
                      <div className="mt-2 pt-2 border-t border-hacker-green/30">
                        <div className="text-xs md:text-sm text-hacker-green/70 font-mono">
                          {tradeTime.toLocaleString()}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              {trades.length === 0 && (
                <div className="text-center p-4 border border-hacker-green rounded opacity-75">
                  {isSessionTrades ? 'No session trades yet. Start trading to see trades from current run.' : 'No closed trades found'}
                </div>
              )}
            </div>
          </div>
        );

      case 'ml-validated-opportunity':
      case 'ml-predictions-details':
        return <MLPredictionsDetails />;

      case 'ml-patterns-details':
        return (
          <div>
            <div className="mb-2">Detected Patterns</div>
            <div className="space-y-2">
              {(details.data?.patterns || []).map((pt, i) => (
                <div key={i} className="p-2 border border-hacker-green rounded">
                  <div className="flex justify-between"><span>{pt.symbol}</span><span>{pt.pattern}</span></div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>Confidence: {(Number(pt.confidence || 0) * 100).toFixed(1)}%</div>
                    <div>Strength: {pt.strength}</div>
                    <div>Direction: {pt.direction}</div>
                    <div>{new Date(pt.timestamp || Date.now()).toLocaleString()}</div>
                  </div>
                </div>
              ))}
              {(!details.data?.patterns || details.data.patterns.length === 0) && 'No patterns yet'}
            </div>
          </div>
        );

      case 'ml-learning-details':
      case 'ml-chat':
      case 'ml-chat-full':
        return <MLChat isFullSize={true} />;

      case 'ml-training-progress':
      case 'ml-accuracy-details':
      case 'ml-accuracy-request':
      case 'ml-visuals':
      case 'ml-training-full':
        return <MLTrainingVisualization isFullSize={true} />;

      case 'system-health':
      case 'system-health-dashboard':
      case 'health-dashboard':
        return <SystemHealthDashboard />;

      case 'coin-checker-details':
        return (() => {
          const coinData = details.data || {};
          const symbol = coinData.symbol || 'UNKNOWN';

          return (
            <div className="space-y-4">
              {/* Header */}
              <div className="border-2 border-hacker-green rounded-lg p-4 bg-black/50">
                <h3 className="text-hacker-green font-hacker font-bold text-lg mb-2">
                  🔍 {symbol} - Complete Analysis
                </h3>
                {coinData.latestPrice && coinData.latestPrice.price && (
                  <div className="text-hacker-green font-hacker text-2xl font-bold">
                    ${Number(coinData.latestPrice.price).toFixed(2)}
                  </div>
                )}
              </div>

              {/* ML Prediction */}
              {coinData.prediction && (
                <div className="border-2 border-hacker-green rounded-lg p-4 bg-black/50">
                  <h4 className="text-hacker-green font-hacker font-bold text-base mb-3">🧠 ML Prediction</h4>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <span className="text-gray-400">Direction:</span>
                      <div className={`text-lg font-bold mt-1 ${coinData.prediction.direction === 'BUY' ? 'text-green-400' : 'text-red-400'}`}>
                        {coinData.prediction.direction || 'N/A'}
                      </div>
                    </div>
                    <div>
                      <span className="text-gray-400">Confidence:</span>
                      <div className="text-lg font-bold text-hacker-green mt-1">
                        {coinData.prediction.confidence ? `${(coinData.prediction.confidence * 100).toFixed(1)}%` : 'N/A'}
                      </div>
                    </div>
                    {coinData.prediction.priceTarget && (
                      <div>
                        <span className="text-gray-400">Price Target:</span>
                        <div className="text-lg font-bold text-hacker-green mt-1">
                          {coinData.prediction.priceTarget > 0 ? '+' : ''}{(coinData.prediction.priceTarget * 100).toFixed(2)}%
                        </div>
                      </div>
                    )}
                    {coinData.prediction.timeframe && (
                      <div>
                        <span className="text-gray-400">Timeframe:</span>
                        <div className="text-lg font-bold text-hacker-green mt-1">
                          {coinData.prediction.timeframe}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Technical Analysis */}
              {coinData.technicalAnalysis && coinData.technicalAnalysis.indicators && (
                <div className="border-2 border-hacker-green rounded-lg p-4 bg-black/50">
                  <h4 className="text-hacker-green font-hacker font-bold text-base mb-3">📊 Technical Analysis</h4>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                    {coinData.technicalAnalysis.indicators.rsi_14 !== undefined && (
                      <div>
                        <span className="text-gray-400">RSI (14):</span>
                        <div className="text-hacker-green font-bold mt-1">
                          {coinData.technicalAnalysis.indicators.rsi_14.toFixed(2)}
                        </div>
                      </div>
                    )}
                    {coinData.technicalAnalysis.indicators.macd !== undefined && (
                      <div>
                        <span className="text-gray-400">MACD:</span>
                        <div className="text-hacker-green font-bold mt-1">
                          {coinData.technicalAnalysis.indicators.macd.toFixed(4)}
                        </div>
                      </div>
                    )}
                    {coinData.technicalAnalysis.indicators.macd_signal !== undefined && (
                      <div>
                        <span className="text-gray-400">MACD Signal:</span>
                        <div className="text-hacker-green font-bold mt-1">
                          {coinData.technicalAnalysis.indicators.macd_signal.toFixed(4)}
                        </div>
                      </div>
                    )}
                    {coinData.technicalAnalysis.indicators.sma_20 !== undefined && (
                      <div>
                        <span className="text-gray-400">SMA 20:</span>
                        <div className="text-hacker-green font-bold mt-1">
                          {coinData.technicalAnalysis.indicators.sma_20.toFixed(2)}
                        </div>
                      </div>
                    )}
                    {coinData.technicalAnalysis.indicators.sma_50 !== undefined && (
                      <div>
                        <span className="text-gray-400">SMA 50:</span>
                        <div className="text-hacker-green font-bold mt-1">
                          {coinData.technicalAnalysis.indicators.sma_50.toFixed(2)}
                        </div>
                      </div>
                    )}
                    {coinData.technicalAnalysis.indicators.sma_200 !== undefined && (
                      <div>
                        <span className="text-gray-400">SMA 200:</span>
                        <div className="text-hacker-green font-bold mt-1">
                          {coinData.technicalAnalysis.indicators.sma_200.toFixed(2)}
                        </div>
                      </div>
                    )}
                    {coinData.technicalAnalysis.indicators.bb_upper !== undefined && (
                      <div>
                        <span className="text-gray-400">BB Upper:</span>
                        <div className="text-hacker-green font-bold mt-1">
                          {coinData.technicalAnalysis.indicators.bb_upper.toFixed(2)}
                        </div>
                      </div>
                    )}
                    {coinData.technicalAnalysis.indicators.bb_lower !== undefined && (
                      <div>
                        <span className="text-gray-400">BB Lower:</span>
                        <div className="text-hacker-green font-bold mt-1">
                          {coinData.technicalAnalysis.indicators.bb_lower.toFixed(2)}
                        </div>
                      </div>
                    )}
                    {coinData.technicalAnalysis.indicators.stoch_k !== undefined && (
                      <div>
                        <span className="text-gray-400">Stoch %K:</span>
                        <div className="text-hacker-green font-bold mt-1">
                          {coinData.technicalAnalysis.indicators.stoch_k.toFixed(2)}
                        </div>
                      </div>
                    )}
                    {coinData.technicalAnalysis.indicators.stoch_d !== undefined && (
                      <div>
                        <span className="text-gray-400">Stoch %D:</span>
                        <div className="text-hacker-green font-bold mt-1">
                          {coinData.technicalAnalysis.indicators.stoch_d.toFixed(2)}
                        </div>
                      </div>
                    )}
                    {coinData.technicalAnalysis.indicators.atr_14 !== undefined && (
                      <div>
                        <span className="text-gray-400">ATR (14):</span>
                        <div className="text-hacker-green font-bold mt-1">
                          {coinData.technicalAnalysis.indicators.atr_14.toFixed(4)}
                        </div>
                      </div>
                    )}
                    {coinData.technicalAnalysis.indicators.volume_ratio !== undefined && (
                      <div>
                        <span className="text-gray-400">Volume Ratio:</span>
                        <div className="text-hacker-green font-bold mt-1">
                          {coinData.technicalAnalysis.indicators.volume_ratio.toFixed(2)}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* GARCH Analysis */}
              {coinData.garchAnalysis && (
                <div className="border-2 border-hacker-green rounded-lg p-4 bg-black/50">
                  <h4 className="text-hacker-green font-hacker font-bold text-base mb-3">📈 Volatility Analysis (GARCH)</h4>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    {coinData.garchAnalysis.volatility !== undefined && (
                      <div>
                        <span className="text-gray-400">Current Volatility:</span>
                        <div className="text-hacker-green font-bold mt-1">
                          {(coinData.garchAnalysis.volatility * 100).toFixed(2)}%
                        </div>
                      </div>
                    )}
                    {coinData.garchAnalysis.forecast !== undefined && (
                      <div>
                        <span className="text-gray-400">Forecast Volatility:</span>
                        <div className="text-hacker-green font-bold mt-1">
                          {(coinData.garchAnalysis.forecast * 100).toFixed(2)}%
                        </div>
                      </div>
                    )}
                    {coinData.garchAnalysis.alpha !== undefined && (
                      <div>
                        <span className="text-gray-400">Alpha:</span>
                        <div className="text-hacker-green font-bold mt-1">
                          {coinData.garchAnalysis.alpha.toFixed(4)}
                        </div>
                      </div>
                    )}
                    {coinData.garchAnalysis.beta !== undefined && (
                      <div>
                        <span className="text-gray-400">Beta:</span>
                        <div className="text-hacker-green font-bold mt-1">
                          {coinData.garchAnalysis.beta.toFixed(4)}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* No Data Message */}
              {!coinData.prediction && !coinData.technicalAnalysis && !coinData.garchAnalysis && !coinData.latestPrice && (
                <div className="border-2 border-yellow-500/50 rounded-lg p-4 bg-yellow-500/10 text-center">
                  <div className="text-yellow-400 font-hacker text-sm">
                    ⚠️ No comprehensive data available for {symbol}
                  </div>
                  <div className="text-yellow-400/70 font-hacker text-xs mt-2">
                    The symbol may not be monitored yet, or data is still being collected.
                  </div>
                </div>
              )}
            </div>
          );
        })();

      case 'redis-inspector':
      case 'redis-data':
        return <RedisInspector isFullSize={true} />;

      case 'redis-freshness-details':
        // Check if this is TA, GARCH, or Historical indicator
        const pattern = details.data?.pattern || '';
        if (pattern === 'coin:indicators:*') {
          return <TAGARCHDetails type="ta" />;
        } else if (pattern === 'coin:garch:*') {
          return <TAGARCHDetails type="garch" />;
        } else if (pattern === 'coin:historical:*' || pattern === 'coin:history:*') {
          return <HistoricalDataAnalysisDetails />;
        } else if (pattern === 'ml:opportunities:shortlist:50:method_a' || pattern === 'ml:opportunities:shortlist:50:method_b') {
          // Special detailed view for Top 50 A and B
          return <Top50DetailsPanel pattern={pattern} label={details.data?.label || (pattern.includes('method_a') ? 'Top 50 A' : 'Top 50 B')} />;
        }
        // Fallback to original view for other patterns
        return (
          <div className="h-full overflow-auto">
            <div className="p-4 space-y-4">
              <h3 className="text-lg font-bold text-hacker-green mb-4">
                Redis Data Freshness: {details.data?.label || 'Unknown'}
              </h3>
              {details.data?.summary && (
                <div className="space-y-3">
                  <div className="border border-hacker-green rounded p-3">
                    <div className="text-sm font-bold text-hacker-green mb-2">Status</div>
                    <div className="text-base capitalize">
                      {details.data.summary.status?.replace('_', ' ') || 'Unknown'}
                    </div>
                  </div>

                  {/* Refresh Button */}
                  <div className="border border-hacker-green rounded p-3">
                    <div className="text-sm font-bold text-hacker-green mb-2">Control</div>
                    <div className="space-y-2">
                      <button
                        onClick={async () => {
                          try {
                            const response = await fetch('/api/data-refresh/all', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' }
                            });

                            if (response.ok) {
                              const result = await response.json();
                              const redisMsg = result.results?.redis?.success
                                ? `Redis: ${result.results.redis.symbolsUpdated || 0} symbols updated. `
                                : 'Redis: Failed. ';
                              const mlMsg = result.results?.mlServices?.success
                                ? `ML Services: ${result.results.mlServices.wasRunning ? 'Already running' : 'Started'}.`
                                : 'ML Services: Failed.';
                              alert(`✅ ${redisMsg}${mlMsg} Refreshing page...`);
                              // Invalidate React Query cache
                              if (window.queryClient) {
                                window.queryClient.invalidateQueries(['redis-freshness-indicators']);
                                window.queryClient.invalidateQueries(['ml-training-status']);
                              }
                              // Reload the page to refresh all data
                              setTimeout(() => {
                                window.location.reload();
                              }, 2000);
                            } else {
                              const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
                              alert(`Failed to refresh: ${errorData.error || 'HTTP ' + response.status}`);
                            }
                          } catch (error) {
                            console.error('Error refreshing all data:', error);
                            alert(`Error: ${error.message}`);
                          }
                        }}
                        className="w-full px-4 py-2 rounded border-2 font-bold bg-green-600 border-green-400 text-white hover:bg-green-700 transition-all duration-200 active:scale-95"
                      >
                        🚀 REFRESH ALL DATA & SERVICES
                      </button>
                      <button
                        onClick={async () => {
                          try {
                            const response = await fetch('/api/data-refresh/redis', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' }
                            });

                            if (response.ok) {
                              const result = await response.json();
                              alert(`✅ Redis data refreshed! Updated ${result.symbolsUpdated || 0} symbols. Refreshing page...`);
                              // Invalidate React Query cache
                              if (window.queryClient) {
                                window.queryClient.invalidateQueries(['redis-freshness-indicators']);
                              }
                              // Reload the page to refresh all data
                              setTimeout(() => {
                                window.location.reload();
                              }, 1000);
                            } else {
                              const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
                              alert(`Failed to refresh Redis data: ${errorData.error || 'HTTP ' + response.status}`);
                            }
                          } catch (error) {
                            console.error('Error refreshing Redis data:', error);
                            alert(`Error: ${error.message}`);
                          }
                        }}
                        className="w-full px-4 py-2 rounded border-2 font-bold bg-blue-600 border-blue-400 text-white hover:bg-blue-700 transition-all duration-200 active:scale-95"
                      >
                        🔄 REFRESH REDIS DATA ONLY
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="border border-hacker-green rounded p-3">
                      <div className="text-xs text-gray-400 mb-1">Total Keys</div>
                      <div className="text-lg font-bold text-hacker-green">
                        {details.data.summary.total || 0}
                      </div>
                    </div>
                    <div className="border border-hacker-green rounded p-3">
                      <div className="text-xs text-gray-400 mb-1">Fresh Keys</div>
                      <div className="text-lg font-bold text-green-400">
                        {details.data.summary.activeCount || 0}
                      </div>
                    </div>
                    <div className="border border-hacker-green rounded p-3">
                      <div className="text-xs text-gray-400 mb-1">Latest Age</div>
                      <div className="text-lg font-bold text-hacker-green">
                        {details.data.summary.latestAgeSec !== null
                          ? `${Math.round(details.data.summary.latestAgeSec)}s`
                          : 'N/A'}
                      </div>
                    </div>
                    <div className="border border-hacker-green rounded p-3">
                      <div className="text-xs text-gray-400 mb-1">Stalest Age</div>
                      <div className="text-lg font-bold text-hacker-green">
                        {details.data.summary.stalestAgeSec !== null
                          ? `${Math.round(details.data.summary.stalestAgeSec)}s`
                          : 'N/A'}
                      </div>
                    </div>
                  </div>
                  <div className="border border-hacker-green rounded p-3">
                    <div className="text-sm font-bold text-hacker-green mb-2">Pattern</div>
                    <div className="text-xs font-mono text-gray-400 break-all">
                      {details.data?.pattern || 'N/A'}
                    </div>
                  </div>

                  {/* Detailed Keys List - Clickable */}
                  <div className="border border-hacker-green rounded p-3">
                    <div className="text-sm font-bold text-hacker-green mb-2">Sample Keys (Click to Inspect)</div>
                    <RedisKeysList pattern={details.data?.pattern} />
                  </div>
                </div>
              )}
            </div>
          </div>
        );

      case 'pipeline-service-details':
        return (
          <div className="h-full overflow-auto">
            <div className="p-4 space-y-4">
              <h3 className="text-lg font-bold text-hacker-green mb-4">
                ML Service: {details.data?.serviceLabel || 'Unknown'}
              </h3>
              {details.data && (
                <div className="space-y-3">
                  <div className="border border-hacker-green rounded p-3">
                    <div className="text-sm font-bold text-hacker-green mb-2">Status</div>
                    <div className={`text-base font-bold ${details.data.status === 'running' ? 'text-green-400' : 'text-red-400'
                      }`}>
                      {details.data.status?.toUpperCase() || 'UNKNOWN'}
                    </div>
                  </div>

                  {/* Start/Stop Control Button */}
                  <div className="border border-hacker-green rounded p-3">
                    <div className="text-sm font-bold text-hacker-green mb-2">Control</div>
                    <div className="space-y-2">
                      <button
                        onClick={async () => {
                          try {
                            const action = details.data.status === 'running' ? 'stop' : 'start';
                            // All ML services are controlled via the ML Service
                            const serviceName = 'ML Service';

                            const response = await fetch(`/api/system-services/${encodeURIComponent(serviceName)}/control`, {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ action })
                            });

                            if (response.ok) {
                              const result = await response.json();
                              if (result.success !== false) {
                                alert(`Service ${action} command sent successfully. Refreshing...`);
                                // Refresh status after a short delay
                                setTimeout(() => {
                                  window.location.reload();
                                }, 2000);
                              } else {
                                alert(`Failed to ${action} service: ${result.message || result.error || 'Unknown error'}`);
                              }
                            } else {
                              const errorText = await response.text();
                              let errorData;
                              try {
                                errorData = JSON.parse(errorText);
                              } catch {
                                errorData = { error: errorText || 'Unknown error' };
                              }
                              alert(`Failed to ${action} service: ${errorData.error || 'HTTP ' + response.status}`);
                            }
                          } catch (error) {
                            console.error('Error controlling service:', error);
                            alert(`Error: ${error.message}`);
                          }
                        }}
                        className={`
                          w-full px-4 py-2 rounded border-2 font-bold
                          ${details.data.status === 'running'
                            ? 'bg-red-600 border-red-400 text-white hover:bg-red-700'
                            : 'bg-green-600 border-green-400 text-white hover:bg-green-700'}
                          transition-all duration-200
                          active:scale-95
                        `}
                      >
                        {details.data.status === 'running' ? '⏹ STOP' : '▶ START'}
                      </button>
                      <button
                        onClick={async () => {
                          try {
                            const response = await fetch('/api/data-refresh/ml-services', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' }
                            });

                            if (response.ok) {
                              const result = await response.json();
                              alert(`✅ ${result.message || 'ML Services refreshed'}. Refreshing page...`);
                              setTimeout(() => {
                                window.location.reload();
                              }, 2000);
                            } else {
                              const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
                              alert(`Failed to refresh ML services: ${errorData.error || 'HTTP ' + response.status}`);
                            }
                          } catch (error) {
                            console.error('Error refreshing ML services:', error);
                            alert(`Error: ${error.message}`);
                          }
                        }}
                        className="w-full px-4 py-2 rounded border-2 font-bold bg-blue-600 border-blue-400 text-white hover:bg-blue-700 transition-all duration-200 active:scale-95"
                      >
                        🔄 REFRESH ML SERVICES
                      </button>
                    </div>
                    <div className="mt-2 text-xs text-gray-400">
                      Note: This controls the ML Service. All ML components run within it.
                    </div>
                  </div>

                  {/* Service-specific telemetry based on serviceKey */}
                  {details.data?.serviceKey === 'continuousAnalysisEngine' && details.data.telemetry?.analysis && (
                    <div className="border border-hacker-green rounded p-3">
                      <div className="text-sm font-bold text-hacker-green mb-2">Orchestrator Details</div>
                      <div className="space-y-2 text-xs">
                        <div><span className="text-gray-400">State: </span><span className="text-hacker-green">{details.data.telemetry.analysis.state || 'idle'}</span></div>
                        <div><span className="text-gray-400">Stage: </span><span className="text-hacker-green">{details.data.telemetry.analysis.stage || 'N/A'}</span></div>
                        <div><span className="text-gray-400">Symbols Processed: </span><span className="text-hacker-green">{details.data.telemetry.analysis.symbolsProcessed || 0}</span></div>
                        {details.data.telemetry.analysis.lastCompletedAt && (
                          <div><span className="text-gray-400">Last Completed: </span><span className="text-hacker-green">{new Date(details.data.telemetry.analysis.lastCompletedAt).toLocaleTimeString()}</span></div>
                        )}
                        {details.data.telemetry.analysis.lastError && (
                          <div><span className="text-red-400">Last Error: </span><span className="text-red-300">{details.data.telemetry.analysis.lastError}</span></div>
                        )}
                      </div>
                    </div>
                  )}

                  {details.data?.serviceKey === 'tensorFlowPredictionEngine' && details.data.telemetry?.training && (
                    <div className="border border-hacker-green rounded p-3">
                      <div className="text-sm font-bold text-hacker-green mb-2">LSTM Models Details</div>
                      <div className="space-y-2 text-xs">
                        <div><span className="text-gray-400">State: </span><span className="text-hacker-green">{details.data.telemetry.training.state || 'idle'}</span></div>
                        {details.data.telemetry.training.mode && <div><span className="text-gray-400">Mode: </span><span className="text-hacker-green">{details.data.telemetry.training.mode}</span></div>}
                        {details.data.telemetry.training.totalSymbols && <div><span className="text-gray-400">Total Symbols: </span><span className="text-hacker-green">{details.data.telemetry.training.totalSymbols}</span></div>}
                        {details.data.telemetry.training.completedSymbols !== undefined && <div><span className="text-gray-400">Completed: </span><span className="text-hacker-green">{details.data.telemetry.training.completedSymbols}/{details.data.telemetry.training.totalSymbols || 0}</span></div>}
                        {details.data.telemetry.training.currentSymbol && <div><span className="text-gray-400">Current Symbol: </span><span className="text-hacker-green">{details.data.telemetry.training.currentSymbol}</span></div>}
                        {details.data.telemetry.training.lastError && <div><span className="text-red-400">Last Error: </span><span className="text-red-300">{details.data.telemetry.training.lastError}</span></div>}
                      </div>
                    </div>
                  )}

                  {details.data?.serviceKey === 'continuousLearning' && details.data.telemetry?.training && (
                    <div className="border border-hacker-green rounded p-3">
                      <div className="text-sm font-bold text-hacker-green mb-2">Continuous Learning Details</div>
                      <div className="space-y-2 text-xs">
                        <div><span className="text-gray-400">State: </span><span className="text-hacker-green">{details.data.telemetry.training.state || 'idle'}</span></div>
                        {details.data.telemetry.training.mode && <div><span className="text-gray-400">Mode: </span><span className="text-hacker-green">{details.data.telemetry.training.mode}</span></div>}
                        {details.data.telemetry.training.totalSymbols && <div><span className="text-gray-400">Total Symbols: </span><span className="text-hacker-green">{details.data.telemetry.training.totalSymbols}</span></div>}
                        {details.data.telemetry.training.completedSymbols !== undefined && <div><span className="text-gray-400">Completed: </span><span className="text-hacker-green">{details.data.telemetry.training.completedSymbols}/{details.data.telemetry.training.totalSymbols || 0}</span></div>}
                      </div>
                    </div>
                  )}

                  {details.data?.serviceKey === 'opportunityRanker' && (
                    <div className="border border-hacker-green rounded p-3">
                      <div className="text-sm font-bold text-hacker-green mb-2">Opportunity Ranker Details</div>
                      <div className="space-y-2 text-xs">
                        <div><span className="text-gray-400">Status: </span><span className="text-hacker-green">{details.data.status === 'running' ? 'ACTIVE' : 'INACTIVE'}</span></div>
                        <div><span className="text-gray-400">Shortlist Size: </span><span className="text-hacker-green">50 coins</span></div>
                        <div><span className="text-gray-400">Validated Opportunities: </span><span className="text-hacker-green">{details.data.validatedOpportunity ? '1 available' : 'None'}</span></div>
                      </div>
                    </div>
                  )}

                  {(details.data?.serviceKey === 'technicalAnalysisModule' || details.data?.serviceKey === 'garchAnalysisModule') && details.data.telemetry?.analysis && (
                    <div className="border border-hacker-green rounded p-3">
                      <div className="text-sm font-bold text-hacker-green mb-2">
                        {details.data.serviceKey === 'technicalAnalysisModule' ? 'Technical Analysis Details' : 'GARCH Analysis Details'}
                      </div>
                      <div className="space-y-2 text-xs">
                        <div><span className="text-gray-400">State: </span><span className="text-hacker-green">{details.data.telemetry.analysis.state || 'idle'}</span></div>
                        <div><span className="text-gray-400">Symbols Processed: </span><span className="text-hacker-green">{details.data.telemetry.analysis.symbolsProcessed || 0}</span></div>
                        {details.data.telemetry.analysis.lastError && (
                          <div><span className="text-red-400">Last Error: </span><span className="text-red-300">{details.data.telemetry.analysis.lastError}</span></div>
                        )}
                      </div>
                    </div>
                  )}

                  {details.data?.serviceKey === 'validatedCoins' && (
                    <div className="border border-hacker-green rounded p-3">
                      <div className="text-sm font-bold text-hacker-green mb-2">🎯 Validated Opportunities</div>
                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between items-center">
                          <span className="text-gray-400">Status:</span>
                          <span className={`font-bold ${(details.data.validatedList?.length > 0 || details.data.validatedOpportunity) ? 'text-green-400' : 'text-yellow-400'}`}>
                            {(details.data.validatedList?.length > 0 || details.data.validatedOpportunity) ? '● ACTIVE' : '○ SCANNING'}
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-gray-400">Total Validated:</span>
                          <span className="text-hacker-green font-bold">{details.data.validatedList?.length || (details.data.validatedOpportunity ? 1 : 0)}</span>
                        </div>

                        {/* All Validated Opportunities List */}
                        {Array.isArray(details.data.validatedList) && details.data.validatedList.length > 0 ? (
                          <div className="mt-3 border-t border-hacker-green/30 pt-2">
                            <div className="text-xs font-bold text-hacker-green mb-2">📊 All Validated Coins (Real-Time)</div>
                            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
                              {details.data.validatedList.map((coin, idx) => (
                                <div key={`${coin.symbol}-${idx}`} className="bg-black/60 rounded-lg p-2 border border-hacker-green/30 hover:border-hacker-green/60 transition-colors">
                                  {/* Header row */}
                                  <div className="flex justify-between items-center mb-1">
                                    <div className="flex items-center gap-2">
                                      <span className="font-bold text-green-400 text-sm">{coin.symbol || 'N/A'}</span>
                                      <span className={`text-[9px] px-1.5 py-0.5 rounded ${coin.validationMethod === 'A' ? 'bg-blue-500/30 text-blue-300' :
                                        coin.validationMethod === 'B' ? 'bg-purple-500/30 text-purple-300' :
                                          'bg-gray-500/30 text-gray-300'
                                        }`}>
                                        Method {coin.validationMethod || '?'}
                                      </span>
                                    </div>
                                    <span className={`text-xs font-bold px-2 py-0.5 rounded ${(coin.direction === 'UP' || coin.direction === 'LONG' || coin.side === 'BUY')
                                      ? 'bg-green-500/30 text-green-400'
                                      : 'bg-red-500/30 text-red-400'
                                      }`}>
                                      {coin.direction || coin.side || 'N/A'}
                                    </span>
                                  </div>

                                  {/* Stats grid */}
                                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px]">
                                    {(coin.score !== undefined || coin.confidence !== undefined || coin.confidence_score !== undefined) && (
                                      <div className="flex justify-between">
                                        <span className="text-gray-500">Score:</span>
                                        <span className="text-hacker-green font-bold">{Number(coin.score || coin.confidence || coin.confidence_score || 0).toFixed(2)}</span>
                                      </div>
                                    )}
                                    {(coin.confidence !== undefined || coin.confidence_score !== undefined) && (
                                      <div className="flex justify-between items-center">
                                        <span className="text-gray-500">Confidence:</span>
                                        {coin.confidence_boosted ? (
                                          <div className="flex items-center gap-1">
                                            <span className="text-gray-500 text-[9px]">{((coin.confidence_original || coin.confidence || coin.confidence_score || 0) * 100).toFixed(0)}%</span>
                                            <span className="text-cyan-400 font-bold">{(coin.confidence_boosted * 100).toFixed(0)}%</span>
                                            {coin.confidence_boost_percent && (
                                              <span className="text-yellow-400 text-[8px]">(+{coin.confidence_boost_percent.toFixed(1)}%)</span>
                                            )}
                                          </div>
                                        ) : (
                                          <span className="text-cyan-400 font-bold">{((coin.confidence || coin.confidence_score || 0) * 100).toFixed(0)}%</span>
                                        )}
                                      </div>
                                    )}
                                    {(coin.expectedReturn !== undefined || coin.expected_return !== undefined) && (
                                      <div className="flex justify-between">
                                        <span className="text-gray-500">Expected:</span>
                                        <span className="text-yellow-400 font-bold">{((coin.expectedReturn || coin.expected_return || 0) * 100).toFixed(2)}%</span>
                                      </div>
                                    )}
                                    {coin.entryPrice !== undefined && (
                                      <div className="flex justify-between">
                                        <span className="text-gray-500">Entry:</span>
                                        <span className="text-white font-mono">${Number(coin.entryPrice).toFixed(6)}</span>
                                      </div>
                                    )}
                                    {(coin.stop_loss !== undefined || coin.stopLoss !== undefined) && (
                                      <div className="flex justify-between">
                                        <span className="text-gray-500">Stop Loss:</span>
                                        <span className="text-red-400 font-bold">{((coin.stop_loss || coin.stopLoss || 0) * 100).toFixed(1)}%</span>
                                      </div>
                                    )}
                                    {(coin.take_profit !== undefined || coin.takeProfit !== undefined) && (
                                      <div className="flex justify-between">
                                        <span className="text-gray-500">Take Profit:</span>
                                        <span className="text-green-400 font-bold">{((coin.take_profit || coin.takeProfit || 0) * 100).toFixed(1)}%</span>
                                      </div>
                                    )}
                                    {(coin.strategy_name || coin.strategy) && (
                                      <div className="flex justify-between col-span-2">
                                        <span className="text-gray-500">Strategy:</span>
                                        <span className="text-purple-400">{coin.strategy_name || coin.strategy}</span>
                                      </div>
                                    )}
                                    {coin.riskReward !== undefined && (
                                      <div className="flex justify-between">
                                        <span className="text-gray-500">Risk/Reward:</span>
                                        <span className="text-orange-400 font-bold">{Number(coin.riskReward).toFixed(2)}:1</span>
                                      </div>
                                    )}
                                    {coin.volatility !== undefined && (
                                      <div className="flex justify-between">
                                        <span className="text-gray-500">Volatility:</span>
                                        <span className="text-pink-400">{(coin.volatility * 100).toFixed(2)}%</span>
                                      </div>
                                    )}
                                  </div>

                                  {/* Timestamp */}
                                  {(coin.timestamp || coin.stored_at || coin.validated_at) && (
                                    <div className="mt-1 text-[9px] text-gray-600 text-right">
                                      {new Date(coin.timestamp || coin.stored_at || coin.validated_at).toLocaleTimeString()}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : details.data.validatedOpportunity ? (
                          /* Single validated opportunity fallback */
                          <div className="mt-3 border-t border-hacker-green/30 pt-2">
                            <div className="text-xs font-bold text-hacker-green mb-2">📊 Current Validated Opportunity</div>
                            <div className="bg-black/60 rounded-lg p-2 border border-hacker-green/30">
                              <div className="flex justify-between items-center mb-1">
                                <span className="font-bold text-green-400 text-sm">{details.data.validatedOpportunity.symbol || 'N/A'}</span>
                                <span className={`text-xs font-bold px-2 py-0.5 rounded ${(details.data.validatedOpportunity.direction === 'UP' || details.data.validatedOpportunity.direction === 'LONG')
                                  ? 'bg-green-500/30 text-green-400'
                                  : 'bg-red-500/30 text-red-400'
                                  }`}>
                                  {details.data.validatedOpportunity.direction || 'N/A'}
                                </span>
                              </div>
                              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px]">
                                <div className="flex justify-between">
                                  <span className="text-gray-500">Score:</span>
                                  <span className="text-hacker-green font-bold">{details.data.validatedOpportunity.score || 'N/A'}</span>
                                </div>
                                {details.data.validatedOpportunity.confidence !== undefined && (
                                  <div className="flex justify-between items-center">
                                    <span className="text-gray-500">Confidence:</span>
                                    {details.data.validatedOpportunity.confidence_boosted ? (
                                      <div className="flex items-center gap-1">
                                        <span className="text-gray-500 text-[9px]">{((details.data.validatedOpportunity.confidence_original || details.data.validatedOpportunity.confidence) * 100).toFixed(0)}%</span>
                                        <span className="text-cyan-400 font-bold">{(details.data.validatedOpportunity.confidence_boosted * 100).toFixed(0)}%</span>
                                        {details.data.validatedOpportunity.confidence_boost_percent && (
                                          <span className="text-yellow-400 text-[8px]">(+{details.data.validatedOpportunity.confidence_boost_percent.toFixed(1)}%)</span>
                                        )}
                                      </div>
                                    ) : (
                                      <span className="text-cyan-400 font-bold">{(details.data.validatedOpportunity.confidence * 100).toFixed(0)}%</span>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="mt-3 border-t border-hacker-green/30 pt-2">
                            <div className="text-gray-500 text-[11px] text-center py-4">
                              <div className="animate-pulse">⏳ Scanning for validated opportunities...</div>
                              <div className="text-[10px] mt-1">ML service is analyzing 500+ symbols</div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Only show shortlisted coins for RANK/Scoring service */}
                  {details.data?.serviceKey === 'opportunityRanker' && (
                    <>
                      <ShortlistedCoinsSection />
                      <ValidatedCoinsSection />
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        );

      case 'service-details':
        return <ServiceDetails serviceName={details.data?.serviceName || 'Unknown'} />;

      case 'system-overview-details':
        return <SystemOverviewDetails metrics={details.data?.metrics} />;

      case 'system-processes-details':
        return <SystemProcessesDetails metrics={details.data?.metrics} />;

      case 'market-volatility-details':
        return (
          <div>
            <div className="mb-2">Market Volatility</div>
            <div>Volatility: {Number(details.data?.volatility || 0).toFixed(2)}%</div>
          </div>
        );

      case 'market-strength-details':
        return (
          <div>
            <div className="mb-2">Market Strength</div>
            <div>Strength: {Number(details.data?.strength || 0).toFixed(2)}%</div>
          </div>
        );

      case 'garch-overview-details':
        return (() => {
          const stats = details.data?.stats || {};
          const hasStats = stats && Object.keys(stats).length > 0;
          const lastUpdated = details.data?.timestamp || null;

          if (!hasStats) {
            return (
              <div className="text-center p-4 border border-hacker-green rounded opacity-75">
                GARCH statistics are not available yet.
              </div>
            );
          }

          const distribution = [
            { label: 'LOW', value: stats.lowVolatilityCount || 0, color: 'text-green-400' },
            { label: 'MED', value: stats.mediumVolatilityCount || 0, color: 'text-yellow-400' },
            { label: 'HIGH', value: stats.highVolatilityCount || 0, color: 'text-orange-400' },
            { label: 'EXTREME', value: stats.extremeVolatilityCount || 0, color: 'text-red-400' }
          ];

          const totalAnalyzed = stats.totalSymbolsAnalyzed || stats.symbolsWithForecast || 0;

          return (
            <div className="space-y-3">
              <div className="mb-3 md:mb-4 p-3 md:p-4 border-2 border-hacker-green rounded bg-black/50">
                <div className="text-base md:text-xl font-bold mb-1 text-hacker-green">📈 GARCH Overview</div>
                <div className="text-sm md:text-lg font-bold text-hacker-green/80">
                  Avg Volatility: {(stats.avgVolatility || 0).toFixed(2)}%
                </div>
                <div className="text-xs text-gray-400 mt-1">
                  Symbols analyzed: {stats.symbolsWithForecast || 0}{totalAnalyzed ? ` / ${totalAnalyzed}` : ''}
                </div>
              </div>

              <div className="p-3 md:p-4 border-2 border-hacker-green rounded bg-black/30">
                <div className="text-sm md:text-base font-bold text-hacker-green mb-2">Volatility Distribution</div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs md:text-sm">
                  {distribution.map(({ label, value, color }) => (
                    <div key={label} className="p-2 border border-hacker-green rounded bg-black/40 flex flex-col items-center">
                      <div className={`font-hacker text-lg ${color}`}>{value}</div>
                      <div className="text-hacker-green text-2xs">{label}</div>
                      {totalAnalyzed > 0 && (
                        <div className="text-gray-400 text-3xs mt-1">
                          {((value / totalAnalyzed) * 100).toFixed(1)}%
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3 md:p-4 border-2 border-hacker-green rounded bg-black/30 grid grid-cols-1 md:grid-cols-2 gap-2 text-xs md:text-sm">
                <div>
                  <div className="text-gray-400">Symbols with forecast</div>
                  <div className="text-hacker-green font-mono text-lg">
                    {stats.symbolsWithForecast || 0}
                  </div>
                </div>
                <div>
                  <div className="text-gray-400">Total analyzed</div>
                  <div className="text-hacker-green font-mono text-lg">
                    {totalAnalyzed}
                  </div>
                </div>
              </div>

              {lastUpdated && (
                <div className="text-xs text-gray-400 text-center">
                  Last updated: {new Date(lastUpdated).toLocaleString()}
                </div>
              )}
            </div>
          );
        })();

      case 'ta-analysis':
        return <TAGARCHDetails type="ta" />;

      case 'garch-analysis-details':
      case 'garch-analysis':
        return (() => {
          const symbol = details.data?.symbol || details.symbol;
          const { data: garchData, isLoading, error } = useGARCHAnalysis(symbol);

          if (isLoading) {
            return (
              <div className="text-center p-4 border border-hacker-green rounded opacity-75">
                Loading GARCH analysis...
              </div>
            );
          }

          if (error || !garchData || garchData.error) {
            return (
              <div className="text-center p-4 border border-hacker-green rounded opacity-75">
                {garchData?.error || 'GARCH analysis data not available'}
              </div>
            );
          }

          const garch = garchData.garch || {};

          return (
            <div className="space-y-3">
              <div className="mb-3 md:mb-4 p-3 md:p-4 border-2 border-hacker-green rounded bg-black/50">
                <div className="text-base md:text-xl font-bold mb-2 text-hacker-green">📊 GARCH Analysis</div>
                <div className="text-sm md:text-lg font-bold text-hacker-green">{symbol || 'N/A'}</div>
              </div>

              <div className="space-y-3">
                {/* Volatility Forecasts */}
                <div className="p-3 md:p-4 border-2 border-hacker-green rounded bg-black/30">
                  <div className="text-sm md:text-base font-bold text-hacker-green mb-2">Volatility Forecasts</div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2 md:gap-3 text-xs md:text-sm">
                    <div>
                      <span className="text-gray-400">Current:</span>
                      <span className="ml-2 font-mono text-hacker-green">{((garch.garch_volatility || 0) * 100).toFixed(2)}%</span>
                    </div>
                    <div>
                      <span className="text-gray-400">1h Ahead:</span>
                      <span className="ml-2 font-mono text-hacker-green">{((garch.garch_volatility_1h || 0) * 100).toFixed(2)}%</span>
                    </div>
                    <div>
                      <span className="text-gray-400">24h Ahead:</span>
                      <span className="ml-2 font-mono text-hacker-green">{((garch.garch_volatility_24h || 0) * 100).toFixed(2)}%</span>
                    </div>
                  </div>
                </div>

                {/* Liquidity & Spread */}
                <div className="p-3 md:p-4 border-2 border-hacker-green rounded bg-black/30">
                  <div className="text-sm md:text-base font-bold text-hacker-green mb-2">Liquidity & Spread</div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-3 text-xs md:text-sm">
                    <div>
                      <span className="text-gray-400">Liquidity Score:</span>
                      <span className="ml-2 font-mono text-hacker-green">{(garch.liquidity_score || 0).toFixed(1)}/100</span>
                    </div>
                    <div>
                      <span className="text-gray-400">Spread:</span>
                      <span className="ml-2 font-mono text-hacker-green">{(garch.spread_percent || 0).toFixed(3)}%</span>
                    </div>
                    <div>
                      <span className="text-gray-400">Bid-Ask Spread:</span>
                      <span className="ml-2 font-mono text-hacker-green">${(garch.bid_ask_spread || 0).toFixed(4)}</span>
                    </div>
                    <div>
                      <span className="text-gray-400">Mid Price:</span>
                      <span className="ml-2 font-mono text-hacker-green">${(garch.mid_price || 0).toFixed(4)}</span>
                    </div>
                  </div>
                </div>

                {/* Overflow Risk */}
                <div className="p-3 md:p-4 border-2 border-hacker-green rounded bg-black/30">
                  <div className="text-sm md:text-base font-bold text-hacker-green mb-2">Overflow Risk</div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2 md:gap-3 text-xs md:text-sm">
                    <div>
                      <span className="text-gray-400">Price Overflow:</span>
                      <span className="ml-2 font-mono text-hacker-green">{((garch.price_overflow_risk || 0) * 100).toFixed(1)}%</span>
                    </div>
                    <div>
                      <span className="text-gray-400">Volume Overflow:</span>
                      <span className="ml-2 font-mono text-hacker-green">{((garch.volume_overflow_risk || 0) * 100).toFixed(1)}%</span>
                    </div>
                    <div>
                      <span className="text-gray-400">Overall Score:</span>
                      <span className="ml-2 font-mono text-hacker-green">{((garch.overflow_score || 0) * 100).toFixed(1)}%</span>
                    </div>
                  </div>
                </div>

                {/* Market Impact & Slippage */}
                <div className="p-3 md:p-4 border-2 border-hacker-green rounded bg-black/30">
                  <div className="text-sm md:text-base font-bold text-hacker-green mb-2">Market Impact & Slippage</div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-3 text-xs md:text-sm">
                    <div>
                      <span className="text-gray-400">Market Impact:</span>
                      <span className="ml-2 font-mono text-hacker-green">{((garch.market_impact || 0) * 100).toFixed(2)}%</span>
                    </div>
                    <div>
                      <span className="text-gray-400">Slippage Estimate:</span>
                      <span className="ml-2 font-mono text-hacker-green">{((garch.slippage_estimate || 0) * 100).toFixed(2)}%</span>
                    </div>
                  </div>
                </div>

                {/* GARCH Model Parameters */}
                <div className="p-3 md:p-4 border-2 border-hacker-green rounded bg-black/30">
                  <div className="text-sm md:text-base font-bold text-hacker-green mb-2">GARCH Model Parameters</div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2 md:gap-3 text-xs md:text-sm">
                    <div>
                      <span className="text-gray-400">Omega (ω):</span>
                      <span className="ml-2 font-mono text-hacker-green">{(garch.garch_omega || 0).toExponential(2)}</span>
                    </div>
                    <div>
                      <span className="text-gray-400">Alpha (α):</span>
                      <span className="ml-2 font-mono text-hacker-green">{(garch.garch_alpha || 0).toFixed(4)}</span>
                    </div>
                    <div>
                      <span className="text-gray-400">Beta (β):</span>
                      <span className="ml-2 font-mono text-hacker-green">{(garch.garch_beta || 0).toFixed(4)}</span>
                    </div>
                  </div>
                </div>

                {garchData.timestamp && (
                  <div className="text-xs text-gray-400 text-center">
                    Last updated: {new Date(garchData.timestamp).toLocaleString()}
                  </div>
                )}
              </div>
            </div>
          );
        })();

      case 'market-top-risers':
        return (
          <div className="space-y-3">
            <div className="mb-3 md:mb-4 p-3 md:p-4 border-2 border-hacker-green rounded bg-black/50">
              <div className="text-base md:text-xl font-bold mb-2 text-hacker-green">📈 Top Risers</div>
              <div className="text-sm md:text-lg font-bold text-green-400">Total: {details.data?.count || details.data?.risers?.length || 0}</div>
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {(details.data?.risers || []).map((r, i) => (
                <div key={i} className="p-2 md:p-3 border-2 border-green-400 rounded bg-black/30">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 mb-2">
                    <span className="text-base md:text-lg font-bold text-hacker-green">{r.symbol || 'N/A'}</span>
                    <span className={`px-2 md:px-3 py-1 rounded text-xs md:text-sm font-bold ${(r.change || 0) >= 0 ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                      {((r.change || 0) * 100).toFixed(2)}%
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs md:text-sm">
                    <div>Price: ${Number(r.price || 0).toFixed(4)}</div>
                    <div>Volume: ${Number(r.volume || 0).toFixed(2)}</div>
                    {r.timestamp && <div className="col-span-2 text-xs opacity-75">{new Date(r.timestamp).toLocaleString()}</div>}
                  </div>
                </div>
              ))}
              {(!details.data?.risers || details.data.risers.length === 0) && (
                <div className="text-center p-4 border border-hacker-green rounded opacity-75">
                  No top risers data available
                </div>
              )}
            </div>
          </div>
        );

      case 'market-top-fallers':
        return (
          <div className="space-y-3">
            <div className="mb-3 md:mb-4 p-3 md:p-4 border-2 border-hacker-green rounded bg-black/50">
              <div className="text-base md:text-xl font-bold mb-2 text-hacker-green">📉 Top Fallers</div>
              <div className="text-sm md:text-lg font-bold text-red-400">Total: {details.data?.count || details.data?.fallers?.length || 0}</div>
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {(details.data?.fallers || []).map((f, i) => (
                <div key={i} className="p-2 md:p-3 border-2 border-red-400 rounded bg-black/30">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 mb-2">
                    <span className="text-base md:text-lg font-bold text-hacker-green">{f.symbol || 'N/A'}</span>
                    <span className={`px-2 md:px-3 py-1 rounded text-xs md:text-sm font-bold ${(f.change || 0) >= 0 ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                      {((f.change || 0) * 100).toFixed(2)}%
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs md:text-sm">
                    <div>Price: ${Number(f.price || 0).toFixed(4)}</div>
                    <div>Volume: ${Number(f.volume || 0).toFixed(2)}</div>
                    {f.timestamp && <div className="col-span-2 text-xs opacity-75">{new Date(f.timestamp).toLocaleString()}</div>}
                  </div>
                </div>
              ))}
              {(!details.data?.fallers || details.data.fallers.length === 0) && (
                <div className="text-center p-4 border border-hacker-green rounded opacity-75">
                  No top fallers data available
                </div>
              )}
            </div>
          </div>
        );

      case 'market-volume-spikes':
        return (
          <div className="space-y-3">
            <div className="mb-3 md:mb-4 p-3 md:p-4 border-2 border-hacker-green rounded bg-black/50">
              <div className="text-base md:text-xl font-bold mb-2 text-hacker-green">📊 Volume Spikes</div>
              <div className="text-sm md:text-lg font-bold text-yellow-400">Total: {details.data?.count || details.data?.spikes?.length || 0}</div>
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {(details.data?.spikes || []).map((s, i) => (
                <div key={i} className="p-2 md:p-3 border-2 border-yellow-400 rounded bg-black/30">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 mb-2">
                    <span className="text-base md:text-lg font-bold text-hacker-green">{s.symbol || 'N/A'}</span>
                    <span className="px-2 md:px-3 py-1 rounded text-xs md:text-sm font-bold bg-yellow-500/20 text-yellow-400">
                      {(s.volumeChange || 0).toFixed(1)}x
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs md:text-sm">
                    <div>Price: ${Number(s.price || 0).toFixed(4)}</div>
                    <div>Volume: ${Number(s.volume || 0).toFixed(2)}</div>
                    {s.timestamp && <div className="col-span-2 text-xs opacity-75">{new Date(s.timestamp).toLocaleString()}</div>}
                  </div>
                </div>
              ))}
              {(!details.data?.spikes || details.data.spikes.length === 0) && (
                <div className="text-center p-4 border border-hacker-green rounded opacity-75">
                  No volume spikes detected
                </div>
              )}
            </div>
          </div>
        );

      case 'market-vwap-opportunities':
        return (
          <div className="space-y-3">
            <div className="mb-3 md:mb-4 p-3 md:p-4 border-2 border-hacker-green rounded bg-black/50">
              <div className="text-base md:text-xl font-bold mb-2 text-hacker-green">🎯 VWAP Entry Opportunities</div>
              <div className="text-sm md:text-lg font-bold text-green-400">Total: {details.data?.count || details.data?.opportunities?.length || 0}</div>
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {(details.data?.opportunities || []).map((o, i) => (
                <div key={i} className="p-2 md:p-3 border-2 border-hacker-green rounded bg-black/30">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 mb-2">
                    <span className="text-base md:text-lg font-bold text-hacker-green">{o.symbol || 'N/A'}</span>
                    <span className={`px-2 md:px-3 py-1 rounded text-xs md:text-sm font-bold ${(o.priceDistance || 0) >= 0 ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                      {((o.priceDistance || 0) * 100).toFixed(2)}%
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs md:text-sm">
                    <div>Price: ${Number(o.price || 0).toFixed(4)}</div>
                    <div>VWAP: ${Number(o.vwap || 0).toFixed(4)}</div>
                    <div className="col-span-2">
                      {o.aboveVWAP ? 'Above VWAP' : o.belowVWAP ? 'Below VWAP' : 'At VWAP'}
                    </div>
                  </div>
                </div>
              ))}
              {(!details.data?.opportunities || details.data.opportunities.length === 0) && (
                <div className="text-center p-4 border border-hacker-green rounded opacity-75">
                  No VWAP opportunities available
                </div>
              )}
            </div>
          </div>
        );

      case 'most-profitable-trades':
        return (
          <div className="space-y-3">
            <div className="mb-3 md:mb-4 p-3 md:p-4 border-2 border-green-400 rounded bg-black/50">
              <div className="text-base md:text-xl font-bold mb-2 text-hacker-green">💰 Top 5 Most Profitable Trades (24H)</div>
              <div className="text-sm md:text-lg font-bold text-green-400">Total: {details.data?.count || details.data?.trades?.length || 0}</div>
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {(details.data?.trades || []).map((tr, i) => (
                <div key={i} className="p-3 md:p-4 border-2 border-green-400 rounded bg-black/30 hover:bg-black/50 transition-colors">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 mb-2 md:mb-3">
                    <span className="text-base md:text-lg font-bold text-hacker-green">{tr.symbol || 'UNKNOWN'}</span>
                    <span className={`px-2 md:px-3 py-1 rounded text-xs md:text-sm font-bold ${(Number(tr.realizedPnl || tr.pnl || 0) >= 0) ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                      ${Number(tr.realizedPnl || tr.pnl || 0).toFixed(2)}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-3 text-xs md:text-sm">
                    <div className="flex flex-col">
                      <span className="text-xs opacity-75 mb-1">Quantity</span>
                      <span className="text-base font-mono">{Number(tr.quantity || 0).toFixed(4)}</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs opacity-75 mb-1">Entry Price</span>
                      <span className="text-base font-mono">${Number(tr.entryPrice || tr.price || 0).toFixed(4)}</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs opacity-75 mb-1">Exit Price</span>
                      <span className="text-base font-mono">${Number(tr.exitPrice || tr.price || 0).toFixed(4)}</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs opacity-75 mb-1">Leverage</span>
                      <span className="text-base font-mono">{Number(tr.leverage || 1)}x</span>
                    </div>
                    <div className="flex flex-col col-span-2">
                      <span className="text-xs opacity-75 mb-1">Realized P&L</span>
                      <span className={`text-xl font-bold ${(Number(tr.realizedPnl || tr.pnl || 0) >= 0) ? 'text-green-400' : 'text-red-400'}`}>
                        ${Number(tr.realizedPnl || tr.pnl || 0).toFixed(2)}
                      </span>
                    </div>
                    <div className="flex flex-col col-span-2">
                      <span className="text-xs opacity-75 mb-1">Time</span>
                      <span className="text-sm font-mono opacity-90">{new Date(tr.timestamp || Date.now()).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              ))}
              {(!details.data?.trades || details.data.trades.length === 0) && (
                <div className="text-center p-4 border border-hacker-green rounded opacity-75">
                  No profitable trades in the last 24 hours
                </div>
              )}
            </div>
          </div>
        );

      case 'most-lossable-trades':
        return (
          <div className="space-y-3">
            <div className="mb-3 md:mb-4 p-3 md:p-4 border-2 border-red-400 rounded bg-black/50">
              <div className="text-base md:text-xl font-bold mb-2 text-hacker-green">📉 Top 5 Most Lossable Trades (24H)</div>
              <div className="text-sm md:text-lg font-bold text-red-400">Total: {details.data?.count || details.data?.trades?.length || 0}</div>
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {(details.data?.trades || []).map((tr, i) => (
                <div key={i} className="p-3 md:p-4 border-2 border-red-400 rounded bg-black/30 hover:bg-black/50 transition-colors">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 mb-2 md:mb-3">
                    <span className="text-base md:text-lg font-bold text-hacker-green">{tr.symbol || 'UNKNOWN'}</span>
                    <span className={`px-2 md:px-3 py-1 rounded text-xs md:text-sm font-bold ${(Number(tr.realizedPnl || tr.pnl || 0) >= 0) ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                      ${Number(tr.realizedPnl || tr.pnl || 0).toFixed(2)}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-3 text-xs md:text-sm">
                    <div className="flex flex-col">
                      <span className="text-xs opacity-75 mb-1">Quantity</span>
                      <span className="text-base font-mono">{Number(tr.quantity || 0).toFixed(4)}</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs opacity-75 mb-1">Entry Price</span>
                      <span className="text-base font-mono">${Number(tr.entryPrice || tr.price || 0).toFixed(4)}</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs opacity-75 mb-1">Exit Price</span>
                      <span className="text-base font-mono">${Number(tr.exitPrice || tr.price || 0).toFixed(4)}</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs opacity-75 mb-1">Leverage</span>
                      <span className="text-base font-mono">{Number(tr.leverage || 1)}x</span>
                    </div>
                    <div className="flex flex-col col-span-2">
                      <span className="text-xs opacity-75 mb-1">Realized P&L</span>
                      <span className={`text-xl font-bold ${(Number(tr.realizedPnl || tr.pnl || 0) >= 0) ? 'text-green-400' : 'text-red-400'}`}>
                        ${Number(tr.realizedPnl || tr.pnl || 0).toFixed(2)}
                      </span>
                    </div>
                    <div className="flex flex-col col-span-2">
                      <span className="text-xs opacity-75 mb-1">Time</span>
                      <span className="text-sm font-mono opacity-90">{new Date(tr.timestamp || Date.now()).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              ))}
              {(!details.data?.trades || details.data.trades.length === 0) && (
                <div className="text-center p-4 border border-hacker-green rounded opacity-75">
                  No lossable trades in the last 24 hours
                </div>
              )}
            </div>
          </div>
        );

      case 'trading-strategy-details':
        return React.createElement(TradingStrategyDetails, { details });

      case 'websocket-status-details':
        return (() => {
          const wsData = details.data || {};
          const websocketKey = wsData.websocketKey || 'unknown';
          const websocketLabel = wsData.websocketLabel || 'Unknown WebSocket';
          const status = wsData.status || 'stopped';
          const wsDetails = wsData.details || {};
          const fullStatus = wsData.fullStatus || {};

          const formatTimestamp = (ts) => {
            if (!ts) return 'N/A';
            return new Date(ts).toLocaleString();
          };

          const formatDuration = (ms) => {
            if (!ms || typeof ms !== 'number') return 'N/A';
            const seconds = Math.floor(ms / 1000);
            const minutes = Math.floor(seconds / 60);
            const hours = Math.floor(minutes / 60);
            if (hours > 0) return `${hours}h ${minutes % 60}m`;
            if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
            return `${seconds}s`;
          };

          return (
            <div className="h-full overflow-auto space-y-4 p-4">
              {/* Header */}
              <div className="border-2 border-hacker-green rounded-lg p-4 bg-black/50">
                <h3 className="text-hacker-green font-hacker font-bold text-lg mb-3">
                  🔌 {websocketLabel}
                </h3>
                <div className="flex items-center gap-3 mb-3">
                  <div className={`w-3 h-3 rounded-full ${status === 'running' ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
                  <span className={`font-hacker text-sm font-bold ${status === 'running' ? 'text-green-400' : 'text-red-400'}`}>
                    {status.toUpperCase()}
                  </span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                  <div>
                    <span className="text-gray-400">Connection Status:</span>
                    <div className={`text-lg font-bold mt-1 ${wsDetails.isConnected ? 'text-green-400' : 'text-red-400'}`}>
                      {wsDetails.isConnected ? 'CONNECTED' : 'DISCONNECTED'}
                    </div>
                  </div>
                  {wsDetails.readyState !== undefined && (
                    <div>
                      <span className="text-gray-400">Ready State:</span>
                      <div className="text-lg font-bold text-hacker-green mt-1">
                        {wsDetails.readyState === 1 ? 'OPEN' : wsDetails.readyState === 0 ? 'CONNECTING' : 'CLOSED'}
                      </div>
                    </div>
                  )}
                  {wsDetails.lastMessageTime && (
                    <div>
                      <span className="text-gray-400">Last Message:</span>
                      <div className="text-xs font-mono text-hacker-green mt-1">
                        {formatTimestamp(wsDetails.lastMessageTime)}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Connection Details */}
              <div className="border-2 border-hacker-green rounded-lg p-4 bg-black/50">
                <h4 className="text-hacker-green font-hacker font-bold text-base mb-3">📡 Connection Details</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                  {wsDetails.url && (
                    <div>
                      <span className="text-gray-400">URL:</span>
                      <div className="text-xs font-mono text-hacker-green mt-1 break-all">
                        {wsDetails.url}
                      </div>
                    </div>
                  )}
                  {wsDetails.connectedAt && (
                    <div>
                      <span className="text-gray-400">Connected At:</span>
                      <div className="text-xs font-mono text-hacker-green mt-1">
                        {formatTimestamp(wsDetails.connectedAt)}
                      </div>
                    </div>
                  )}
                  {wsDetails.disconnectedAt && (
                    <div>
                      <span className="text-gray-400">Disconnected At:</span>
                      <div className="text-xs font-mono text-red-400 mt-1">
                        {formatTimestamp(wsDetails.disconnectedAt)}
                      </div>
                    </div>
                  )}
                  {wsDetails.reconnectAttempts !== undefined && (
                    <div>
                      <span className="text-gray-400">Reconnect Attempts:</span>
                      <div className="text-lg font-bold text-hacker-green mt-1">
                        {wsDetails.reconnectAttempts}
                      </div>
                    </div>
                  )}
                  {wsDetails.messageCount !== undefined && (
                    <div>
                      <span className="text-gray-400">Messages Received:</span>
                      <div className="text-lg font-bold text-hacker-green mt-1">
                        {wsDetails.messageCount.toLocaleString()}
                      </div>
                    </div>
                  )}
                  {wsDetails.errorCount !== undefined && (
                    <div>
                      <span className="text-gray-400">Errors:</span>
                      <div className={`text-lg font-bold mt-1 ${wsDetails.errorCount > 0 ? 'text-red-400' : 'text-green-400'}`}>
                        {wsDetails.errorCount}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* All WebSocket Status */}
              {fullStatus.websockets && (
                <div className="border-2 border-hacker-green rounded-lg p-4 bg-black/50">
                  <h4 className="text-hacker-green font-hacker font-bold text-base mb-3">🌐 All WebSocket Connections</h4>
                  <div className="space-y-3">
                    {Object.entries(fullStatus.websockets || {}).map(([key, ws]) => (
                      <div key={key} className="border border-hacker-green rounded p-3 bg-black/30">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-bold text-hacker-green">{key}</span>
                          <span className={`text-xs font-bold ${ws.isConnected ? 'text-green-400' : 'text-red-400'}`}>
                            {ws.isConnected ? 'CONNECTED' : 'DISCONNECTED'}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          {ws.readyState !== undefined && (
                            <div>
                              <span className="text-gray-400">State:</span>
                              <div className="text-hacker-green font-mono">
                                {ws.readyState === 1 ? 'OPEN' : ws.readyState === 0 ? 'CONNECTING' : 'CLOSED'}
                              </div>
                            </div>
                          )}
                          {ws.lastMessageTime && (
                            <div>
                              <span className="text-gray-400">Last Msg:</span>
                              <div className="text-hacker-green font-mono text-[10px]">
                                {formatTimestamp(ws.lastMessageTime)}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Error Logs */}
              {wsDetails.errors && wsDetails.errors.length > 0 && (
                <div className="border-2 border-red-400 rounded-lg p-4 bg-black/50">
                  <h4 className="text-red-400 font-hacker font-bold text-base mb-3">⚠️ Recent Errors</h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {wsDetails.errors.slice(0, 10).map((error, idx) => (
                      <div key={idx} className="border border-red-400/30 rounded p-2 bg-black/30 text-xs font-mono text-red-400">
                        <div className="text-gray-400">{formatTimestamp(error.timestamp)}</div>
                        <div>{error.message || error}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })();

      case 'rl-manager':
        return (() => {
          const rlStatus = rlStatusData || details.data?.rlStatus || {};
          const liveActivePositions = rlStatusData?.active_positions || activeTradesData?.active?.length || details.data?.liveActivePositions || 0;

          if (rlLoading) {
            return (
              <div className="h-full flex items-center justify-center">
                <div className="text-hacker-green text-sm">Loading RL Manager status...</div>
              </div>
            );
          }

          if (!rlStatusData && !rlStatus.running) {
            return (
              <div className="h-full flex items-center justify-center p-4">
                <div className="text-center">
                  <div className="text-red-400 text-lg mb-2">❌ RL Position Manager Not Running</div>
                  <div className="text-hacker-green/70 text-sm">
                    The RL Position Manager service may not be running or has not reported status yet.
                  </div>
                </div>
              </div>
            );
          }

          return (
            <div className="h-full overflow-auto p-4 space-y-4">
              <div className="text-hacker-green font-hacker text-xl mb-4">🤖 RL Position Manager</div>

              {/* Status Overview */}
              <div className="border-2 border-hacker-green rounded p-4 bg-black/50">
                <h3 className="text-hacker-green font-bold mb-3">Service Status</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-hacker-green/70 text-sm">Running</div>
                    <div className={`text-lg font-bold ${rlStatus.running ? 'text-green-400' : 'text-red-400'}`}>
                      {rlStatus.running ? '✅ Active' : '❌ Stopped'}
                    </div>
                  </div>
                  <div>
                    <div className="text-hacker-green/70 text-sm">Connected to Positions</div>
                    <div className={`text-lg font-bold ${rlStatus.ws_health?.connected ? 'text-green-400' : 'text-red-400'}`}>
                      {rlStatus.ws_health?.connected ? '✅ Connected' : '❌ Disconnected'}
                    </div>
                    {rlStatus.ws_health?.connected && liveActivePositions > 0 && (
                      <div className="text-xs text-green-400 mt-1">
                        Managing {liveActivePositions} position{liveActivePositions !== 1 ? 's' : ''}
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="text-hacker-green/70 text-sm">Active Positions</div>
                    <div className="text-lg font-bold text-blue-400">{liveActivePositions}</div>
                    {liveActivePositions > 0 && (
                      <div className="text-xs text-blue-400 mt-1">
                        {rlStatus.ws_health?.connected ? '✅ Real-time data' : '⚠️ No connection'}
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="text-hacker-green/70 text-sm">Models Loaded</div>
                    <div className="text-lg font-bold text-purple-400">
                      {Object.values(rlStatus.models_loaded || {}).filter(Boolean).length}/3
                    </div>
                  </div>
                  <div>
                    <div className="text-hacker-green/70 text-sm">TensorFlow</div>
                    <div className={`text-lg font-bold ${rlStatus.tensorflow_available ? 'text-green-400' : 'text-red-400'}`}>
                      {rlStatus.tensorflow_available ? '✅ Available' : '❌ Unavailable'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Performance Stats */}
              <div className="border-2 border-hacker-green rounded p-4 bg-black/50">
                <h3 className="text-hacker-green font-bold mb-3">Performance Statistics</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-hacker-green/70 text-sm">Decisions Made</div>
                    <div className="text-lg font-bold text-yellow-400">{rlStatus.decisions_made || 0}</div>
                  </div>
                  <div>
                    <div className="text-hacker-green/70 text-sm">Commands Issued</div>
                    <div className="text-lg font-bold text-orange-400">{rlStatus.commands_issued || 0}</div>
                  </div>
                  <div>
                    <div className="text-hacker-green/70 text-sm">Commands Successful</div>
                    <div className="text-lg font-bold text-green-400">{rlStatus.commands_successful || 0}</div>
                    <div className="text-xs text-hacker-green/50">
                      {rlStatus.commands_issued > 0 ?
                        `${((rlStatus.commands_successful || 0) / rlStatus.commands_issued * 100).toFixed(1)}%` :
                        '0%'
                      } success rate
                    </div>
                  </div>
                  <div>
                    <div className="text-hacker-green/70 text-sm">Last Update</div>
                    <div className="text-sm font-mono text-cyan-400">
                      {rlStatus.last_update ? new Date(rlStatus.last_update).toLocaleTimeString() : 'Never'}
                    </div>
                  </div>
                </div>
              </div>

              {/* WebSocket Health */}
              <div className="border-2 border-hacker-green rounded p-4 bg-black/50">
                <h3 className="text-hacker-green font-bold mb-3">WebSocket Health</h3>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-hacker-green/70">Connected</span>
                    <span className={rlStatus.ws_health?.connected ? 'text-green-400' : 'text-red-400'}>
                      {rlStatus.ws_health?.connected ? '✅ Yes' : '❌ No'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-hacker-green/70">Reconnects</span>
                    <span className="text-yellow-400">{rlStatus.ws_health?.reconnect_count || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-hacker-green/70">Disconnects</span>
                    <span className="text-red-400">{rlStatus.ws_health?.disconnects || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-hacker-green/70">Last Message</span>
                    <span className="text-sm font-mono text-cyan-400">
                      {rlStatus.ws_health?.last_message_time ?
                        new Date(rlStatus.ws_health.last_message_time).toLocaleTimeString() :
                        'Never'
                      }
                    </span>
                  </div>
                </div>
              </div>

              {/* Active Positions Section */}
              {liveActivePositions > 0 && (
                <div className="border-2 border-hacker-green rounded p-4 bg-black/50">
                  <h3 className="text-hacker-green font-bold mb-3">Active Positions Under RL Management</h3>
                  <div className="text-hacker-green/70">
                    RL is actively managing {liveActivePositions} position{liveActivePositions !== 1 ? 's' : ''}.
                    Click on individual positions in the trades panel to see RL-specific actions and decisions.
                  </div>
                </div>
              )}

              {/* Training Stats */}
              <div className="border-2 border-hacker-green rounded p-4 bg-black/50">
                <h3 className="text-hacker-green font-bold mb-3">Training Progress</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-hacker-green/70 text-sm">Episodes Processed</div>
                    <div className="text-lg font-bold text-purple-400">{rlStatus.training_stats?.episodes_processed || 0}</div>
                  </div>
                  <div>
                    <div className="text-hacker-green/70 text-sm">Total Samples</div>
                    <div className="text-lg font-bold text-blue-400">{rlStatus.training_stats?.total_samples || 0}</div>
                  </div>
                  <div>
                    <div className="text-hacker-green/70 text-sm">Best Reward</div>
                    <div className="text-lg font-bold text-green-400">
                      {rlStatus.training_stats?.best_reward !== null && rlStatus.training_stats?.best_reward !== undefined ?
                        rlStatus.training_stats.best_reward.toFixed(4) :
                        'Not trained'
                      }
                    </div>
                  </div>
                  <div>
                    <div className="text-hacker-green/70 text-sm">Last Training</div>
                    <div className="text-sm font-mono text-cyan-400">
                      {rlStatus.training_stats?.last_training_time ?
                        new Date(rlStatus.training_stats.last_training_time).toLocaleString() :
                        'Never'
                      }
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })();

      case 'market-regime':
        return (() => {
          const regimeData = details.data || {};

          return (
            <div className="h-full overflow-auto p-4 space-y-4">
              <div className="text-hacker-green font-hacker text-xl mb-4">📊 Market Regime Analysis</div>

              {/* Current Regime */}
              <div className="border-2 border-hacker-green rounded p-4 bg-black/50">
                <h3 className="text-hacker-green font-bold mb-3">Current Market Regime</h3>
                <div className="flex items-center space-x-4">
                  <div className={`text-2xl font-bold px-3 py-2 rounded border-2 ${regimeData.regime === 'TREND' ? 'border-green-400 text-green-400 bg-green-400/10' :
                    regimeData.regime === 'RANGE' ? 'border-blue-400 text-blue-400 bg-blue-400/10' :
                      regimeData.regime === 'CHOP' ? 'border-yellow-400 text-yellow-400 bg-yellow-400/10' :
                        regimeData.regime === 'VOLATILITY_EXPLOSION' ? 'border-red-400 text-red-400 bg-red-400/10' :
                          'border-gray-400 text-gray-400 bg-gray-400/10'
                    }`}>
                    {regimeData.regime || 'UNKNOWN'}
                  </div>
                  <div>
                    <div className="text-hacker-green/70 text-sm">Confidence</div>
                    <div className="text-xl font-bold text-cyan-400">
                      {regimeData.confidence ? `${(regimeData.confidence * 100).toFixed(1)}%` : 'N/A'}
                    </div>
                  </div>
                  <div>
                    <div className="text-hacker-green/70 text-sm">Last Updated</div>
                    <div className="text-sm font-mono text-cyan-400">
                      {regimeData.computed_at ? new Date(regimeData.computed_at).toLocaleTimeString() : 'Never'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Regime Explanation */}
              <div className="border-2 border-hacker-green rounded p-4 bg-black/50">
                <h3 className="text-hacker-green font-bold mb-3">Regime Characteristics</h3>
                <div className="text-hacker-green/90 leading-relaxed">
                  {regimeData.regime === 'TREND' && (
                    <div>
                      <strong className="text-green-400">TREND</strong> regime indicates strong directional movement in the market.
                      Prices are moving consistently in one direction with good momentum. This is typically a good environment
                      for trend-following strategies and holding positions longer.
                    </div>
                  )}
                  {regimeData.regime === 'RANGE' && (
                    <div>
                      <strong className="text-blue-400">RANGE</strong> regime indicates sideways price movement within defined boundaries.
                      The market is consolidating and lacking clear direction. This favors mean-reversion strategies and
                      shorter holding periods.
                    </div>
                  )}
                  {regimeData.regime === 'CHOP' && (
                    <div>
                      <strong className="text-yellow-400">CHOP</strong> regime indicates choppy, whipsaw conditions with frequent
                      direction changes. High volatility with low trend strength makes it difficult to profit consistently.
                      Consider reducing position sizes and using tighter stops.
                    </div>
                  )}
                  {regimeData.regime === 'VOLATILITY_EXPLOSION' && (
                    <div>
                      <strong className="text-red-400">VOLATILITY EXPLOSION</strong> regime indicates extreme volatility spikes.
                      This could be due to major news events or market panic. Exercise extreme caution - consider
                      closing positions or reducing exposure.
                    </div>
                  )}
                  {regimeData.regime === 'RISK_OFF' && (
                    <div>
                      <strong className="text-orange-400">RISK OFF</strong> regime indicates flight to safety. Long positions
                      are being sold off (funding rates spiking) while safe-haven assets are being bought. Consider
                      closing leveraged long positions.
                    </div>
                  )}
                  {!regimeData.regime && (
                    <div className="text-yellow-400">
                      Unable to determine current market regime. The system may still be initializing or experiencing data issues.
                    </div>
                  )}
                </div>
              </div>

              {/* Technical Features */}
              {regimeData.features && (
                <div className="border-2 border-hacker-green rounded p-4 bg-black/50">
                  <h3 className="text-hacker-green font-bold mb-3">Technical Indicators</h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    <div>
                      <div className="text-hacker-green/70 text-sm">Volatility (1h)</div>
                      <div className="text-lg font-bold text-orange-400">
                        {(regimeData.features.vol_1h_normalized * 100).toFixed(2)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-hacker-green/70 text-sm">Vol Expansion (1h/4h)</div>
                      <div className="text-lg font-bold text-red-400">
                        {(regimeData.features.vol_expansion_1h_4h).toFixed(2)}x
                      </div>
                    </div>
                    <div>
                      <div className="text-hacker-green/70 text-sm">Trend Alignment</div>
                      <div className="text-lg font-bold text-green-400">
                        {(regimeData.features.trend_sma_alignment * 100).toFixed(1)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-hacker-green/70 text-sm">Trend Strength</div>
                      <div className="text-lg font-bold text-blue-400">
                        {(regimeData.features.trend_strength * 100).toFixed(1)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-hacker-green/70 text-sm">Market Breadth</div>
                      <div className="text-lg font-bold text-purple-400">
                        {(regimeData.features.market_breadth * 100).toFixed(1)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-hacker-green/70 text-sm">RSI Neutral</div>
                      <div className="text-lg font-bold text-cyan-400">
                        {(regimeData.features.rsi_neutral * 100).toFixed(1)}%
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Trading Implications */}
              <div className="border-2 border-hacker-green rounded p-4 bg-black/50">
                <h3 className="text-hacker-green font-bold mb-3">Trading Implications</h3>
                <div className="space-y-2 text-hacker-green/90">
                  <div className="flex items-start space-x-2">
                    <span className="text-green-400 mt-1">✓</span>
                    <span>
                      <strong>Position Sizing:</strong> {
                        regimeData.regime === 'TREND' ? 'Can use normal to larger position sizes' :
                          regimeData.regime === 'RANGE' ? 'Use smaller position sizes, focus on entries' :
                            regimeData.regime === 'CHOP' ? 'Significantly reduce position sizes' :
                              'Extreme caution - consider closing positions'
                      }
                    </span>
                  </div>
                  <div className="flex items-start space-x-2">
                    <span className="text-blue-400 mt-1">✓</span>
                    <span>
                      <strong>Stop Losses:</strong> {
                        regimeData.regime === 'TREND' ? 'Can use wider stops to let winners run' :
                          regimeData.regime === 'RANGE' ? 'Use tighter stops near support/resistance' :
                            regimeData.regime === 'CHOP' ? 'Very tight stops, consider reducing leverage' :
                              'Emergency stops - get out immediately'
                      }
                    </span>
                  </div>
                  <div className="flex items-start space-x-2">
                    <span className="text-purple-400 mt-1">✓</span>
                    <span>
                      <strong>Take Profits:</strong> {
                        regimeData.regime === 'TREND' ? 'Let winners run, scale out gradually' :
                          regimeData.regime === 'RANGE' ? 'Take profits quickly at targets' :
                            regimeData.regime === 'CHOP' ? 'Take profits immediately when available' :
                              'Take any available profits immediately'
                      }
                    </span>
                  </div>
                  <div className="flex items-start space-x-2">
                    <span className="text-orange-400 mt-1">✓</span>
                    <span>
                      <strong>RL Behavior:</strong> The RL Position Manager will automatically adjust its strategy based on this regime analysis.
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })();

      default:
        return (
          <div className="h-full flex items-center justify-center">
            <div className="text-hacker-green text-sm font-hacker">
              Click a button on the left to view details, or click LOG button at the top to view logs.
            </div>
          </div>
        );
    }
  };

  const getTitle = () => {
    const type = details?.type;
    if (type === 'dashboard') return '📊 Dashboard';
    if (type === 'account-balance-request' || type === 'account-balance-details') return '💰 Balance Details';
    if (type === 'trade-balance-request' || type === 'active-trades-details') return '📊 Active Trades';
    if (type === 'total-trades-request' || type === 'total-trades-details') return '📊 Trade History (Past 6 Hours)';
    if (type === 'pnl24h-request' || type === 'pnl24h-details') return '📈 24H P&L';
    if (type === 'current-pnl-request' || type === 'current-pnl-details') return '💰 Current P&L';
    if (type === 'ml-predictions-details') return '🧠 ML Predictions';
    if (type === 'ml-patterns-details') return '🧠 ML Patterns';
    if (type === 'ml-accuracy-details') return '🧠 ML Accuracy';
    if (type === 'ml-learning-details' || type === 'ml-chat' || type === 'ml-chat-full') return '🤖 ML TensorFlow Chat';
    if (type === 'ml-training-progress' || type === 'ml-visuals' || type === 'ml-training-full') return '📊 ML Training Visualization';
    if (type === 'redis-inspector' || type === 'redis-data') return '🔍 Redis Data Inspector';
    if (type === 'redis-freshness-details') {
      const pattern = details.data?.pattern || '';
      if (pattern === 'coin:indicators:*') return '📈 Technical Analysis';
      if (pattern === 'coin:garch:*') return '📉 GARCH Volatility Analysis';
      if (pattern === 'coin:historical:*' || pattern === 'coin:history:*') return '📊 Historical Data Analysis';
      return `🔍 Redis: ${details.data?.label || 'Data Freshness'}`;
    }
    if (type === 'pipeline-service-details') return `⚙️ Pipeline: ${details.data?.serviceLabel || 'Service'}`;
    if (type === 'service-details') return `🔧 ${details.data?.serviceName || 'Service'} Details`;
    if (type === 'market-volatility-details') return '📈 Market Volatility';
    if (type === 'market-strength-details') return '📈 Market Strength';
    if (type === 'market-top-risers') return '📈 Top Risers';
    if (type === 'market-top-fallers') return '📉 Top Fallers';
    if (type === 'market-volume-spikes') return '📊 Volume Spikes';
    if (type === 'market-vwap-opportunities') return '🎯 VWAP Opportunities';
    if (type === 'most-profitable-trades') return '💰 Most Profitable Trades';
    if (type === 'most-lossable-trades') return '📉 Most Lossable Trades';
    if (type === 'services-status') return '⚙️ Services Status';
    if (type === 'coin-checker-details') return `🔍 ${details.data?.symbol || 'Coin'} Analysis`;
    if (type === 'websocket-status-details') return `🔌 ${details.data?.websocketLabel || 'WebSocket'} Status`;
    if (type === 'rl-manager') return '🤖 RL Position Manager';
    if (type === 'market-regime') return '📊 Market Regime Analysis';
    if (type === 'market-events') return '📅 Market Events & Sentiment';
    return 'Details/Logs';
  };

  const handleClose = () => {
    // Dispatch event to go back to dashboard on mobile
    window.dispatchEvent(new CustomEvent('ui:details', {
      detail: { type: 'dashboard' }
    }));
  };

  return (
    <div className="flex flex-col h-full overflow-hidden relative">
      <div className="text-hacker-green font-hacker text-sm md:text-lg font-bold mb-2 md:mb-4 pb-2 border-b-2 border-hacker-green flex-shrink-0 flex items-center justify-between">
        <span>{getTitle()}</span>
        {/* Close button - visible on mobile, hidden on desktop */}
        <button
          onClick={handleClose}
          className="md:hidden w-9 h-9 flex items-center justify-center rounded-full bg-red-500/20 hover:bg-red-500/40 active:bg-red-500/60 border-2 border-red-500 text-red-400 transition-all duration-200 active:scale-90 shadow-lg shadow-red-500/30 hover:shadow-red-500/50"
          title="Close & Return to Dashboard"
          aria-label="Close details"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      <div className="text-hacker-green font-hacker text-xs md:text-sm overflow-auto flex-1 px-1 md:px-2">
        {renderDetails()}
      </div>
      {selectedTrade && (
        <TradeAnalysisModal
          trade={selectedTrade}
          onClose={() => setSelectedTrade(null)}
        />
      )}
    </div>
  );
};

export default DetailsPanel;

