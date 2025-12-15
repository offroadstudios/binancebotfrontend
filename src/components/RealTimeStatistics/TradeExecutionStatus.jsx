import React, { useEffect, useState, useCallback } from 'react';
import { useWebSocket } from '../../contexts/WebSocketContext.jsx';

/**
 * Trade Execution Status Component
 * Shows progress bars for each trade being executed
 * 
 * Progress stages:
 * - 0%: Empty (waiting for opportunities)
 * - 25%: Opportunity found
 * - 50%: Trade approved (about to execute)
 * - 75%: Trade executing
 * - 100%: Position opened
 */
const TradeExecutionStatus = () => {
  const { socketService } = useWebSocket();
  const [trades, setTrades] = useState(new Map()); // symbol -> { progress, status, symbol, side, timestamp }
  const [isTradingActive, setIsTradingActive] = useState(true); // Track trading status

  // Listen to trading status changes
  useEffect(() => {
    if (!socketService) return;

    const handleTradingStatus = (data) => {
      setIsTradingActive(data.isRunning || false);
      
      // Clear all trades when trading stops
      if (!data.isRunning) {
        setTrades(new Map());
      }
    };

    const unsubStatus = socketService.subscribe('tradingStatusChanged', handleTradingStatus);
    const unsubStarted = socketService.subscribe('tradingStarted', () => setIsTradingActive(true));
    const unsubStopped = socketService.subscribe('tradingStopped', () => {
      setIsTradingActive(false);
      setTrades(new Map()); // Clear all trades
    });

    return () => {
      if (unsubStatus) unsubStatus();
      if (unsubStarted) unsubStarted();
      if (unsubStopped) unsubStopped();
    };
  }, [socketService]);

  // Clear all trades when trading stops
  useEffect(() => {
    if (!isTradingActive) {
      setTrades(new Map());
    }
  }, [isTradingActive]);

  // Listen to trade execution events
  useEffect(() => {
    if (!socketService || !isTradingActive) {
      // Clear trades if trading is not active
      setTrades(new Map());
      return;
    }

    const handleTradeProgress = (data) => {
      const { symbol, progress, status, side, message } = data;
      
      if (!symbol) return;

      setTrades(prev => {
        const newTrades = new Map(prev);
        
        if (progress === 100 || status === 'success' || status === 'opened') {
          // Keep completed trades for 5 seconds, then remove
          const trade = newTrades.get(symbol);
          if (trade) {
            newTrades.set(symbol, {
              ...trade,
              progress: 100,
              status: 'opened',
              side: side || trade.side,
              message: message || 'Position opened',
              timestamp: Date.now()
            });
            
            // Remove after 5 seconds
            setTimeout(() => {
              setTrades(prevTrades => {
                const updated = new Map(prevTrades);
                updated.delete(symbol);
                return updated;
              });
            }, 5000);
          }
        } else if (status === 'rejected') {
          // Keep rejected trades visible for 10 seconds to show why they were rejected
          newTrades.set(symbol, {
            symbol,
            progress: 0,
            status: 'rejected',
            side: side || 'LONG',
            message: message || 'Trade rejected',
            timestamp: Date.now()
          });
          
          // Remove after 10 seconds
          setTimeout(() => {
            setTrades(prevTrades => {
              const updated = new Map(prevTrades);
              updated.delete(symbol);
              return updated;
            });
          }, 10000);
        } else {
          // Update or add trade (keep existing progress if higher)
          const existing = newTrades.get(symbol);
          const newProgress = progress || 0;
          const existingProgress = existing?.progress || 0;
          
          // Only update if new progress is higher (don't go backwards)
          if (newProgress >= existingProgress || !existing) {
            newTrades.set(symbol, {
              symbol,
              progress: newProgress,
              status: status || 'pending',
              side: side || existing?.side || 'LONG',
              message: message || existing?.message || '',
              timestamp: Date.now()
            });
          }
        }
        
        return newTrades;
      });
    };

    // Subscribe to trade execution events
    const unsub1 = socketService.subscribe('tradeOpportunityFound', (data) => {
      handleTradeProgress({ ...data, progress: 25, status: 'opportunity_found' });
    });

    const unsub2 = socketService.subscribe('tradeApproved', (data) => {
      handleTradeProgress({ ...data, progress: 50, status: 'approved' });
    });

    const unsub3 = socketService.subscribe('tradeExecuting', (data) => {
      handleTradeProgress({ ...data, progress: 75, status: 'executing' });
    });

    const unsub4 = socketService.subscribe('tradeExecuted', (data) => {
      handleTradeProgress({ ...data, progress: 100, status: 'opened' });
    });

    const unsub5 = socketService.subscribe('positionOpened', (data) => {
      handleTradeProgress({ ...data, progress: 100, status: 'opened' });
    });

    const unsub6 = socketService.subscribe('tradeRejected', (data) => {
      handleTradeProgress({ ...data, progress: 0, status: 'rejected' });
    });

    return () => {
      if (unsub1) unsub1();
      if (unsub2) unsub2();
      if (unsub3) unsub3();
      if (unsub4) unsub4();
      if (unsub5) unsub5();
      if (unsub6) unsub6();
    };
  }, [socketService]);

  // Clean up old trades (older than 15 seconds for pending, 10 seconds for rejected, 5 seconds for completed)
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setTrades(prev => {
        const updated = new Map();
        for (const [symbol, trade] of prev) {
          const age = now - trade.timestamp;
          // Keep if:
          // - Completed (100%): keep for 5 seconds
          // - Rejected: keep for 10 seconds
          // - Pending/In progress: keep for 15 seconds
          if (trade.progress === 100 && age < 5000) {
            updated.set(symbol, trade);
          } else if (trade.status === 'rejected' && age < 10000) {
            updated.set(symbol, trade);
          } else if (trade.progress < 100 && trade.status !== 'rejected' && age < 15000) {
            updated.set(symbol, trade);
          }
        }
        return updated;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const tradesArray = Array.from(trades.values());

  if (tradesArray.length === 0) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center border border-hacker-green rounded bg-black box-glow">
        <div className="text-hacker-green font-hacker text-2xs mb-1">⚡ TRADE EXECUTION</div>
        <div className="text-hacker-green text-2xs opacity-50">Waiting for opportunities...</div>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col border border-hacker-green rounded bg-black box-glow overflow-hidden">
      <div className="text-hacker-green font-hacker text-2xs mb-1 px-2 pt-1 flex-shrink-0">
        ⚡ TRADE EXECUTION ({tradesArray.length})
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto px-2 pb-1 space-y-1">
        {tradesArray.map((trade) => (
          <TradeProgressBar key={trade.symbol} trade={trade} />
        ))}
      </div>
    </div>
  );
};

/**
 * Individual Trade Progress Bar
 */
const TradeProgressBar = ({ trade }) => {
  const { symbol, progress, status, side, message } = trade;

  const getStatusColor = () => {
    if (status === 'rejected') return 'bg-red-400';
    if (progress === 100) return 'bg-green-400';
    if (progress >= 75) return 'bg-yellow-400';
    if (progress >= 50) return 'bg-cyan-400';
    return 'bg-blue-400';
  };

  const getStatusText = () => {
    if (status === 'rejected') return 'Rejected';
    if (progress === 100) return 'Opened';
    if (progress >= 75) return 'Executing';
    if (progress >= 50) return 'Approved';
    if (progress >= 25) return 'Opportunity';
    return 'Pending';
  };

  const getSideColor = () => {
    return side === 'LONG' ? 'text-green-400' : 'text-red-400';
  };

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-0.5">
        <div className="flex items-center gap-1">
          <span className={`text-xs font-hacker font-bold ${getSideColor()}`}>
            {symbol}
          </span>
          <span className="text-hacker-green text-2xs opacity-75">
            {side || 'LONG'}
          </span>
        </div>
        <div className="text-hacker-green text-2xs opacity-75">
          {getStatusText()}
        </div>
      </div>
      <div className="w-full h-2 bg-black/50 rounded overflow-hidden">
        <div
          className={`h-full ${getStatusColor()} transition-all duration-300 ease-out`}
          style={{ width: status === 'rejected' ? '100%' : `${progress}%` }}
        />
      </div>
      {message && (
        <div className={`text-2xs mt-0.5 truncate ${status === 'rejected' ? 'text-red-400 opacity-90' : 'text-hacker-green opacity-50'}`}>
          {message}
        </div>
      )}
    </div>
  );
};

export default TradeExecutionStatus;

