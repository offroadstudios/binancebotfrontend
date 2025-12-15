import React, { useState, useCallback } from 'react';
import TickerNumber from '../TickerNumber.jsx';
import { useNetwork } from '../../contexts/NetworkContext.jsx';
import dataStream from '../../services/dataStream.js';

const formatCurrency = (v) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(v||0));

/**
 * Mobile Trades with Slider
 * Shows one metric at a time: Active Positions, Total Trades, or Current P&L
 * Swipe left/right to navigate
 */
const MobileTrades = () => {
  const { activeNetwork } = useNetwork();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [tradesData, setTradesData] = useState({
    positions: 0,
    totalTrades: 0,
    currentPnL: 0,
    isTrading: false,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [pastHourTrades, setPastHourTrades] = useState([]);
  const [showPastHourTrades, setShowPastHourTrades] = useState(false);

  const metrics = [
    { id: 'positions', label: '⚡ ACTIVE POSITIONS', formatFn: (v) => v, color: 'text-hacker-green' },
    { id: 'trades', label: '💹 TOTAL TRADES', formatFn: (v) => v, color: 'text-hacker-green' },
    { id: 'pnl', label: '💰 CURRENT P&L', formatFn: formatCurrency, color: null }, // Dynamic
  ];

  // Fetch trades data
  React.useEffect(() => {
    const fetchTrades = async () => {
      try {
        // CRITICAL: Pass network parameter to get network-specific trades
        const response = await fetch(`/api/trades?period=month&limit=1000&network=${activeNetwork}`);
        if (response.ok) {
          const data = await response.json();
          const trades = Array.isArray(data.trades) ? data.trades : [];
          setTradesData(prev => ({ ...prev, totalTrades: trades.length }));
          
          // Filter trades from past hour
          const oneHourAgo = Date.now() - (60 * 60 * 1000);
          const recentTrades = trades.filter(trade => {
            const tradeTime = new Date(trade.timestamp || trade.time || 0).getTime();
            return tradeTime >= oneHourAgo;
          });
          setPastHourTrades(recentTrades);
        }
      } catch (error) {
        console.error('Failed to fetch trades:', error);
      }
    };
    
    fetchTrades();
    const interval = setInterval(fetchTrades, 30000);
    return () => clearInterval(interval);
  }, [activeNetwork]); // CRITICAL: Refetch when network changes

  // Subscribe to trades updates
  React.useEffect(() => {
    const onStatus = (data) => {
      const t = data?.trades || data || {};
      const activePositions = Array.isArray(t.active) ? t.active : [];
      setTradesData(prev => ({
        ...prev,
        positions: activePositions.length,
        isTrading: data?.isTrading ?? prev.isTrading,
      }));
    };
    
    const onAccountUpdate = (data) => {
      if (typeof data?.totalPnL === 'number') {
        setTradesData(prev => ({ ...prev, currentPnL: data.totalPnL }));
      }
    };
    
    const u1 = dataStream.subscribe('trades', onStatus);
    const u2 = dataStream.subscribe('account', onAccountUpdate);
    const latest = dataStream.getLatest('trades');
    if (latest) onStatus(latest);
    
    return () => {
      try { u1(); u2(); } catch {}
    };
  }, []);

  const currentMetric = metrics[currentIndex];
  const currentValue = currentIndex === 0 ? tradesData.positions 
    : currentIndex === 1 ? tradesData.totalTrades 
    : tradesData.currentPnL;
  const displayColor = currentIndex === 2 ? (currentValue >= 0 ? 'text-green-400' : 'text-red-400') : currentMetric.color;

  // Swipe handlers - Enhanced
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

  const handleStart = useCallback(async () => {
    if (isLoading) return;
    setIsLoading(true);
    try { 
      dataStream.send('startTrading'); 
    } finally { 
      setTimeout(() => setIsLoading(false), 400); 
    }
  }, [isLoading]);

  const handleStop = useCallback(async () => {
    if (isLoading) return;
    setIsLoading(true);
    try { 
      dataStream.send('stopTrading'); 
    } finally { 
      setTimeout(() => setIsLoading(false), 400); 
    }
  }, [isLoading]);

  const handleMetricClick = () => {
    const detailType = currentIndex === 0 ? 'active-trades-request' :
                      currentIndex === 1 ? 'total-trades-request' :
                      'active-trades-request';
    
    window.dispatchEvent(new CustomEvent('ui:details', {
      detail: {
        type: detailType,
        data: { snapshot: tradesData }
      }
    }));
  };

  return (
    <div className="w-full h-full flex flex-col overflow-hidden">
      <div 
        className={`flex-1 flex items-center justify-center relative overflow-hidden select-none cursor-grab active:cursor-grabbing transition-transform duration-150 ${swiping ? 'scale-98 opacity-90' : ''}`}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onClick={handleMetricClick}
        style={{ touchAction: 'pan-x pan-y' }}
      >
        <div className="w-full text-center px-2">
          <div className={`${displayColor} font-hacker text-base md:text-lg mb-4 md:mb-6 font-bold tracking-wider`}>
            {currentMetric.label}
          </div>
          <div className="w-full flex items-center justify-center overflow-visible px-2">
            <div className="w-full max-w-full overflow-visible">
              <TickerNumber 
              value={currentValue} 
              formatFn={currentMetric.formatFn}
              className={`font-hacker font-bold edgy-numbers ${displayColor} glowing-text w-full text-center`}
              color={displayColor}
              style={{ fontSize: 'clamp(2.5rem, 12vw, 6rem)' }}
            />
            </div>
          </div>
          {/* Tap hint */}
          <div className="mt-4 text-hacker-green/50 font-hacker text-xs">
            Tap for details →
          </div>
          {/* Trading Control Buttons - Always Visible */}
          <div className="mt-6 flex flex-col items-center gap-3">
            <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border-2 ${tradesData.isTrading ? 'bg-green-500/20 text-green-400 border-green-500/50' : 'bg-red-500/20 text-red-400 border-red-500/50'}`}>
              <div className={`w-2 h-2 rounded-full ${tradesData.isTrading ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
              <span className="text-xs font-hacker font-bold">{tradesData.isTrading ? 'TRADING' : 'STOPPED'}</span>
            </div>
            
            {/* Start/Stop Buttons */}
            <div className="flex items-center gap-3">
              <button
                className={`px-4 py-2 text-xs font-hacker border-2 rounded transition-all duration-200 active:scale-95 font-bold ${
                  isLoading && !tradesData.isTrading
                    ? 'opacity-50 cursor-not-allowed border-hacker-green/50 bg-hacker-green/10 text-hacker-green/50'
                    : tradesData.isTrading
                    ? 'opacity-50 cursor-not-allowed border-hacker-green/50 bg-hacker-green/10 text-hacker-green/50'
                    : 'border-green-500 bg-green-500/20 hover:bg-green-500/40 text-green-400 hover:shadow-lg hover:shadow-green-500/30'
                }`}
                onClick={handleStart}
                disabled={tradesData.isTrading || isLoading}
                title="Start Trading"
              >
                {isLoading && !tradesData.isTrading ? '⏳' : '▶ START'}
              </button>
              <button
                className={`px-4 py-2 text-xs font-hacker border-2 rounded transition-all duration-200 active:scale-95 font-bold ${
                  isLoading && tradesData.isTrading
                    ? 'opacity-50 cursor-not-allowed border-red-500/50 bg-red-500/10 text-red-400/50'
                    : !tradesData.isTrading
                    ? 'opacity-50 cursor-not-allowed border-red-500/50 bg-red-500/10 text-red-400/50'
                    : 'border-red-500 bg-red-500/20 hover:bg-red-500/40 text-red-400 hover:shadow-lg hover:shadow-red-500/30'
                }`}
                onClick={handleStop}
                disabled={!tradesData.isTrading || isLoading}
                title="Stop Trading"
              >
                {isLoading && tradesData.isTrading ? '⏳' : '■ STOP'}
              </button>
            </div>
          </div>
        </div>
      </div>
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
            title={metric.label}
          />
        ))}
      </div>
      
      <div className="flex-shrink-0 flex flex-col items-center gap-2 pb-2">
        {/* Total Trades Button - Past Hour */}
        <button
          onClick={() => setShowPastHourTrades(!showPastHourTrades)}
          className="px-4 py-2 text-xs font-hacker border-2 border-hacker-green rounded hover:bg-hacker-green hover:text-black transition-all duration-200 active:scale-95 font-bold"
          title="View trades from past hour"
        >
          📊 TOTAL TRADES (PAST HOUR): {pastHourTrades.length}
        </button>
        
        {showPastHourTrades && (
          <div className="w-full max-h-64 overflow-y-auto border-2 border-hacker-green rounded-lg p-3 bg-black/80 mt-2">
            <div className="text-hacker-green font-hacker text-xs font-bold mb-2">
              TRADES IN PAST HOUR ({pastHourTrades.length})
            </div>
            {pastHourTrades.length === 0 ? (
              <div className="text-hacker-green/50 font-hacker text-xs text-center py-4">
                No trades in the past hour
              </div>
            ) : (
              <div className="space-y-2">
                {pastHourTrades.map((trade, index) => {
                  const pnl = Number(trade.realizedPnl || trade.pnl || 0);
                  const isProfit = pnl >= 0;
                  return (
                    <div 
                      key={index}
                      className="flex items-center justify-between p-2 border border-hacker-green/30 rounded bg-black/50"
                    >
                      <div className="flex-1">
                        <div className="text-hacker-green font-hacker text-xs font-bold">
                          {trade.symbol || 'UNKNOWN'}
                        </div>
                        <div className={`text-xs font-mono ${isProfit ? 'text-green-400' : 'text-red-400'}`}>
                          {isProfit ? '+' : ''}{formatCurrency(pnl)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
        
        <p className="text-hacker-green/50 font-hacker text-xs">
          ← Swipe to navigate →
        </p>
        
        {/* Trade Analysis Button */}
        {showPastHourTrades && pastHourTrades.length > 0 && (
          <button
            onClick={() => {
              if (navigator.vibrate) navigator.vibrate(15);
              window.dispatchEvent(new CustomEvent('ui:details', {
                detail: { type: 'total-trades-request', data: { trades: pastHourTrades } }
              }));
            }}
            className="mt-2 w-full px-4 py-2 text-xs font-hacker border-2 border-hacker-green rounded-lg bg-hacker-green/10 hover:bg-hacker-green/20 text-hacker-green transition-all active:scale-95 glow-on-hover"
          >
            🤖 Analyze Trades with AI
          </button>
        )}
      </div>
    </div>
  );
};

export default MobileTrades;

