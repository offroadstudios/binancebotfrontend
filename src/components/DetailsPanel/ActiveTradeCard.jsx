import React, { useEffect, useState, useRef, useCallback } from 'react';
import dataStream from '../../services/dataStream.js';

/**
 * ActiveTradeCard - Displays a single active trade with real-time price updates
 * and animated progress bar showing position between SL and TP
 */
const ActiveTradeCard = ({ trade }) => {
  const [closing, setClosing] = useState(false);
  const [attachingHelper, setAttachingHelper] = useState(false);
  const [expanded, setExpanded] = useState(false);
  // CRITICAL: Initialize currentPrice from trade prop, but NEVER use entryPrice as fallback
  // Using entryPrice as fallback makes currentPrice === entryPrice, causing bar to be centered!
  const getCurrentPrice = (t) => {
    return Number(t.currentPrice || t.markPrice || t.mp || 0);
  };
  
  const [currentPrice, setCurrentPrice] = useState(getCurrentPrice(trade));
  
  // Use ref to track latest price for comparison without causing re-renders
  const lastPriceRef = useRef(currentPrice);
  
  // Subscribe to real-time price updates
  useEffect(() => {
    const symbol = trade.symbol;
    if (!symbol || !dataStream) return;
    
    // Handler for trades updates
    const onTradeUpdate = (data) => {
      const trades = data?.trades || data || {};
      const activePositions = Array.isArray(trades.active) ? trades.active : 
                              Array.isArray(trades) ? trades : [];
      const updatedTrade = activePositions.find(p => p.symbol === symbol);
      
      if (updatedTrade) {
        const newPrice = Number(
          updatedTrade.currentPrice || 
          updatedTrade.markPrice || 
          updatedTrade.mp || 
          0
        );
        if (newPrice > 0 && Math.abs(newPrice - lastPriceRef.current) > 0.00001) {
          lastPriceRef.current = newPrice;
          setCurrentPrice(newPrice);
        }
      }
    };
    
    // Handler for position delta updates (real-time from Binance WebSocket)
    const onPositionDelta = (data) => {
      if (data?.position?.symbol === symbol) {
        const newPrice = Number(
          data.position.markPrice || 
          data.position.currentPrice || 
          data.position.mp || 
          0
        );
        if (newPrice > 0 && Math.abs(newPrice - lastPriceRef.current) > 0.00001) {
          lastPriceRef.current = newPrice;
          setCurrentPrice(newPrice);
        }
      }
    };
    
    // Handler for direct price updates
    const onPriceUpdate = (data) => {
      if (data && data.symbol === symbol && data.price) {
        const newPrice = Number(data.price);
        if (newPrice > 0 && Math.abs(newPrice - lastPriceRef.current) > 0.00001) {
          lastPriceRef.current = newPrice;
          setCurrentPrice(newPrice);
        }
      }
    };
    
    // Subscribe to all relevant events
    const unsubTrades = dataStream.subscribe('trades', onTradeUpdate);
    const unsubPositionDelta = dataStream.subscribe('positionDelta', onPositionDelta);
    const unsubPrices = dataStream.subscribe('prices', onPriceUpdate);
    const unsubActiveTrades = dataStream.subscribe('activeTrades', (positions) => {
      if (Array.isArray(positions)) {
        onTradeUpdate({ active: positions });
      }
    });
    
    // Get latest data immediately
    const latestTrades = dataStream.getLatest('trades');
    if (latestTrades) onTradeUpdate(latestTrades);
    
    // Poll for latest price every 500ms as fallback
    const pricePollInterval = setInterval(() => {
      const latest = dataStream.getLatest('trades');
      if (latest) onTradeUpdate(latest);
    }, 500);
    
    return () => {
      clearInterval(pricePollInterval);
      try { unsubTrades(); } catch {}
      try { unsubPositionDelta(); } catch {}
      try { unsubPrices(); } catch {}
      try { unsubActiveTrades(); } catch {}
    };
  }, [trade.symbol]);
  
  // CRITICAL: Update currentPrice when trade prop changes
  // This ensures progress bar moves as price updates
  useEffect(() => {
    const newPrice = getCurrentPrice(trade);
    const oldPrice = lastPriceRef.current;
    
    if (newPrice > 0) {
      // Always update if price changed (even slightly) to keep progress bar moving
      if (oldPrice === 0 || Math.abs(newPrice - oldPrice) > 0.000001) {
        lastPriceRef.current = newPrice;
        setCurrentPrice(newPrice);
        console.log(`[ActiveTradeCard] ${trade.symbol} price updated:`, {
          old: oldPrice,
          new: newPrice,
          entry: trade.entryPrice,
          diff: newPrice - (trade.entryPrice || 0),
          moved: oldPrice > 0 ? (newPrice - oldPrice) : 0
        });
      } else if (oldPrice > 0) {
        // Price hasn't changed - this is normal, but log it once
        console.debug(`[ActiveTradeCard] ${trade.symbol} price unchanged: ${newPrice}`);
      }
    } else {
      // If no price in trade prop, log warning
      console.warn(`[ActiveTradeCard] ${trade.symbol}: No current price in trade prop!`, {
        currentPrice: trade.currentPrice,
        markPrice: trade.markPrice,
        mp: trade.mp,
        entryPrice: trade.entryPrice
      });
    }
  }, [trade.currentPrice, trade.markPrice, trade.mp, trade.symbol, trade.entryPrice]);
  
  // CRITICAL: Declare entryPrice FIRST before any calculations that use it
  const entryPrice = Number(trade.entryPrice || 0);
  
  // Use position helper data from backend (already enriched)
  const hasPositionHelper = trade.hasPositionHelper !== undefined ? trade.hasPositionHelper : null;
  const positionHelperActive = trade.positionHelperActive;
  const positionHelperObserving = trade.positionHelperObserving;
  
  const handleClosePosition = async () => {
    if (!confirm(`Are you sure you want to close ${trade.symbol}?`)) return;
    
    setClosing(true);
    try {
      const response = await fetch(`/api/trading/close-position/${trade.symbol}`, {
        method: 'POST'
      });
      const result = await response.json();
      if (result.success) {
        alert(`Position ${trade.symbol} closed successfully`);
        window.location.reload();
      } else {
        alert(`Failed to close position: ${result.message || 'Unknown error'}`);
      }
    } catch (error) {
      alert(`Error closing position: ${error.message}`);
    } finally {
      setClosing(false);
    }
  };
  
  const validationMethod = trade.validationMethod || 'N/A';
  const helperAttached = trade.hasPositionHelper === true || trade.hasPositionHelper === 'true';
  
  // Calculate SL/TP from prices
  let stopLoss = null;
  let takeProfit = null;
  
  if (trade.stopLossPrice && entryPrice > 0) {
    const isLong = (trade.side === 'LONG' || trade.side === 'BUY');
    const slPercent = isLong
      ? (entryPrice - trade.stopLossPrice) / entryPrice
      : (trade.stopLossPrice - entryPrice) / entryPrice;
    stopLoss = Math.abs(slPercent);
  } else if (trade.stopLoss || trade.stopLossPercent) {
    stopLoss = trade.stopLoss || trade.stopLossPercent;
  }
  
  if (trade.takeProfitPrice && entryPrice > 0) {
    const isLong = (trade.side === 'LONG' || trade.side === 'BUY');
    const tpPercent = isLong
      ? (trade.takeProfitPrice - entryPrice) / entryPrice
      : (entryPrice - trade.takeProfitPrice) / entryPrice;
    takeProfit = Math.abs(tpPercent);
  } else if (trade.takeProfit || trade.takeProfitPercent) {
    takeProfit = trade.takeProfit || trade.takeProfitPercent;
  }
  
  // Calculate real-time PnL
  const quantity = Number(trade.quantity || 0);
  const isLong = (trade.side === 'LONG' || trade.side === 'BUY');
  const margin = Number(trade.initialMargin || trade.margin || 0);
  
  let pnl = 0;
  let pnlPercent = 0;
  if (entryPrice > 0 && currentPrice > 0 && quantity > 0) {
    if (isLong) {
      pnl = (currentPrice - entryPrice) * quantity;
    } else {
      pnl = (entryPrice - currentPrice) * quantity;
    }
    
    if (margin > 0) {
      pnlPercent = (pnl / margin) * 100;
    } else {
      const notional = Number(trade.notional || (quantity * entryPrice) || 0);
      const leverage = Number(trade.leverage || trade.l || 1);
      const calculatedMargin = notional / leverage;
      if (calculatedMargin > 0) {
        pnlPercent = (pnl / calculatedMargin) * 100;
      }
    }
  } else {
    pnl = Number(trade.pnl || trade.unrealizedPnl || trade.up || 0);
    pnlPercent = Number(trade.pnlPercent || 0);
  }
  
  // SIMPLE FIX: Calculate TP/SL prices if not provided, using defaults if needed
  // This ensures progress bar ALWAYS works, even if backend doesn't send TP/SL
  let slPrice = Number(trade.stopLossPrice || 0);
  let tpPrice = Number(trade.takeProfitPrice || 0);
  
  // If TP/SL prices are missing, calculate from percentages or use defaults
  if ((!slPrice || !tpPrice) && entryPrice > 0) {
    const stopLossPercent = Number(trade.stopLoss || trade.stopLossPercent || 0.02); // Default 2%
    const takeProfitPercent = Number(trade.takeProfit || trade.takeProfitPercent || 0.06); // Default 6%
    
    if (!slPrice) {
      slPrice = isLong
        ? entryPrice * (1 - stopLossPercent)
        : entryPrice * (1 + stopLossPercent);
    }
    
    if (!tpPrice) {
      tpPrice = isLong
        ? entryPrice * (1 + takeProfitPercent)
        : entryPrice * (1 - takeProfitPercent);
    }
  }
  
  const hasSL = slPrice > 0;
  const hasTP = tpPrice > 0;
  
  let positionPercent = 50; // Default to center
  let isMovingToTP = false;
  let isMovingToSL = false;
  let distanceToTP = 0;
  let distanceToSL = 0;
  let slPercentFromEntry = 0;
  let tpPercentFromEntry = 0;
  
  // SIMPLE PROGRESS BAR CALCULATION - Just needs entry, current, SL, TP
  // DEBUG: Always log the values so we can see what's happening
  const canCalculate = entryPrice > 0 && currentPrice > 0 && hasSL && hasTP;
  console.log(`[ProgressBar] ${trade.symbol}:`, {
    entryPrice,
    currentPrice,
    slPrice,
    tpPrice,
    hasSL,
    hasTP,
    isLong,
    side: trade.side,
    canCalculate,
    tradeData: {
      stopLossPrice: trade.stopLossPrice,
      takeProfitPrice: trade.takeProfitPrice,
      stopLoss: trade.stopLoss,
      takeProfit: trade.takeProfit,
      currentPrice: trade.currentPrice,
      markPrice: trade.markPrice,
      mp: trade.mp
    }
  });
  
  if (canCalculate) {
    if (isLong) {
      // Calculate SL and TP percentages from entry
      const slRange = entryPrice - slPrice;
      if (slRange > 0) {
        slPercentFromEntry = (slRange / entryPrice) * 100;
      }
      const tpRange = tpPrice - entryPrice;
      if (tpRange > 0) {
        tpPercentFromEntry = (tpRange / entryPrice) * 100;
      }
      
      // Calculate current position between SL and TP
      if (currentPrice >= entryPrice) {
        // Moving toward TP
        isMovingToTP = true;
        const tpRange = tpPrice - entryPrice;
        if (tpRange > 0) {
          distanceToTP = Math.min(1, Math.max(0, (currentPrice - entryPrice) / tpRange));
          positionPercent = 50 + (distanceToTP * 50);
        }
      } else {
        // Moving toward SL
        isMovingToSL = true;
        const slRange = entryPrice - slPrice;
        if (slRange > 0) {
          distanceToSL = Math.min(1, Math.max(0, (entryPrice - currentPrice) / slRange));
          positionPercent = 50 - (distanceToSL * 50);
        }
      }
    } else {
      // SHORT position
      const slRange = slPrice - entryPrice;
      if (slRange > 0) {
        slPercentFromEntry = (slRange / entryPrice) * 100;
      }
      const tpRange = entryPrice - tpPrice;
      if (tpRange > 0) {
        tpPercentFromEntry = (tpRange / entryPrice) * 100;
      }
      
      // Calculate current position between SL and TP
      if (currentPrice <= entryPrice) {
        // Moving toward TP (price going down for SHORT)
        isMovingToTP = true;
        const tpRange = entryPrice - tpPrice;
        if (tpRange > 0) {
          distanceToTP = Math.min(1, Math.max(0, (entryPrice - currentPrice) / tpRange));
          positionPercent = 50 + (distanceToTP * 50);
        }
      } else {
        // Moving toward SL (price going up for SHORT)
        isMovingToSL = true;
        const slRange = slPrice - entryPrice;
        if (slRange > 0) {
          distanceToSL = Math.min(1, Math.max(0, (currentPrice - entryPrice) / slRange));
          positionPercent = 50 - (distanceToSL * 50);
          
          // DEBUG: Log calculation for SHORT moving to SL
          if (process.env.NODE_ENV === 'development') {
            console.log(`[ActiveTradeCard] ${trade.symbol} SHORT->SL:`, {
              currentPrice,
              entryPrice,
              slPrice,
              slRange,
              distanceToSL,
              positionPercent
            });
          }
        } else {
          // DEBUG: Invalid SL range
          if (process.env.NODE_ENV === 'development') {
            console.warn(`[ActiveTradeCard] ${trade.symbol} SHORT: Invalid SL range`, { slPrice, entryPrice, slRange });
          }
        }
      }
    }
  } else {
    // DEBUG: Missing required data
    if (process.env.NODE_ENV === 'development') {
      console.warn(`[ActiveTradeCard] ${trade.symbol}: Missing data for progress bar`, {
        entryPrice,
        currentPrice,
        hasSL,
        hasTP,
        slPrice,
        tpPrice
      });
    }
  }
  
  const progressPercent = isMovingToTP ? distanceToTP * 100 : isMovingToSL ? distanceToSL * 100 : 0;
  const barColor = isMovingToTP ? 'bg-green-500' : isMovingToSL ? 'bg-red-500' : 'bg-yellow-500';
  const indicatorColor = isMovingToTP ? 'border-green-400 bg-green-500' : isMovingToSL ? 'border-red-400 bg-red-500' : 'border-yellow-400 bg-yellow-500';
  
  // Enhanced visual styling for smoother animations
  const progressGradient = isMovingToTP 
    ? 'linear-gradient(90deg, rgba(34, 197, 94, 0.8) 0%, rgba(34, 197, 94, 1) 50%, rgba(16, 185, 129, 0.8) 100%)'
    : isMovingToSL 
    ? 'linear-gradient(90deg, rgba(239, 68, 68, 0.8) 0%, rgba(239, 68, 68, 1) 50%, rgba(220, 38, 38, 0.8) 100%)'
    : 'linear-gradient(90deg, rgba(234, 179, 8, 0.8) 0%, rgba(234, 179, 8, 1) 50%, rgba(202, 138, 4, 0.8) 100%)';
  
  const indicatorGlow = isMovingToTP 
    ? '0 0 20px rgba(34, 197, 94, 0.9), 0 0 40px rgba(34, 197, 94, 0.5), 0 0 60px rgba(34, 197, 94, 0.3)'
    : isMovingToSL 
    ? '0 0 20px rgba(239, 68, 68, 0.9), 0 0 40px rgba(239, 68, 68, 0.5), 0 0 60px rgba(239, 68, 68, 0.3)'
    : '0 0 20px rgba(234, 179, 8, 0.9), 0 0 40px rgba(234, 179, 8, 0.5), 0 0 60px rgba(234, 179, 8, 0.3)';
  
  // Compact view: just symbol and progress bar
  if (!expanded) {
    return (
      <div 
        className="p-1.5 border border-hacker-green rounded bg-black/30 hover:bg-black/50 transition-all cursor-pointer"
        onClick={() => setExpanded(true)}
      >
        {/* Compact Header - Just Symbol */}
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-hacker-green">{trade.symbol || 'UNKNOWN'}</span>
            <span className={`px-1.5 py-0.5 rounded text-xs font-bold ${trade.side === 'LONG' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
              {trade.side || 'N/A'}
            </span>
            <span className={`text-xs font-mono ${pnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              ${pnl.toFixed(2)} ({pnlPercent >= 0 ? '+' : ''}{pnlPercent.toFixed(1)}%)
            </span>
          </div>
          <span className="text-xs text-gray-400">Click to expand ▼</span>
        </div>
        
        {/* Compact Progress Bar - Enhanced */}
        <div className="relative w-full h-8 bg-gray-900 rounded-lg overflow-hidden border border-gray-700 shadow-inner">
          {/* Animated background gradient with subtle pulse */}
          <div 
            className="absolute inset-0 bg-gradient-to-r from-red-600/30 via-yellow-500/30 to-green-600/30"
            style={{
              animation: 'pulse 3s ease-in-out infinite',
            }}
          />
          
          {/* Progress fill from center with gradient */}
          {progressPercent > 0 && (
            <div
              className={`absolute top-0 h-full ${
                isMovingToTP ? 'left-1/2' : 'right-1/2'
              }`}
              style={{
                width: `${progressPercent / 2}%`,
                background: progressGradient,
                transition: 'width 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
                boxShadow: isMovingToTP 
                  ? 'inset 0 0 10px rgba(34, 197, 94, 0.5)' 
                  : 'inset 0 0 10px rgba(239, 68, 68, 0.5)',
                filter: 'blur(0.5px)',
              }}
            />
          )}
          
          {/* Shimmer effect for active movement */}
          {progressPercent > 0 && (
            <div
              className={`absolute top-0 h-full w-20 ${
                isMovingToTP ? 'left-1/2' : 'right-1/2'
              }`}
              style={{
                width: `${Math.min(progressPercent / 2, 20)}%`,
                background: isMovingToTP
                  ? 'linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.3) 50%, transparent 100%)'
                  : 'linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.3) 50%, transparent 100%)',
                animation: 'shimmer-slide 2s ease-in-out infinite',
                transition: 'width 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
                pointerEvents: 'none',
              }}
            />
          )}
          
          {/* Center line (Entry Price) with glow */}
          <div 
            className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-yellow-400 z-10" 
            style={{ 
              transform: 'translateX(-50%)',
              boxShadow: '0 0 8px rgba(234, 179, 8, 0.8)',
            }} 
          />
          
          {/* Current Price Indicator with enhanced glow */}
          <div
            className={`absolute top-0 bottom-0 w-1.5 ${indicatorColor} z-20 rounded-full`}
            style={{
              left: `${positionPercent}%`,
              transform: 'translateX(-50%)',
              transition: 'left 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
              boxShadow: indicatorGlow,
              filter: 'drop-shadow(0 0 4px currentColor)',
            }}
          />
          
          {/* Animated pulse ring for active indicator */}
          {progressPercent > 0 && (
            <div
              className={`absolute top-1/2 w-3 h-3 ${indicatorColor} z-15 rounded-full`}
              style={{
                left: `${positionPercent}%`,
                transform: 'translate(-50%, -50%)',
                transition: 'left 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
                animation: 'ping 2s cubic-bezier(0, 0, 0.2, 1) infinite',
                opacity: 0.4,
              }}
            />
          )}
        </div>
      </div>
    );
  }
  
  // Expanded view: full details
  return (
    <div className="p-2 md:p-3 border-2 border-hacker-green rounded bg-black/30 hover:bg-black/50 transition-colors">
      {/* Expandable Header */}
      <div 
        className="flex items-center justify-between mb-2 cursor-pointer"
        onClick={(e) => {
          e.stopPropagation();
          setExpanded(false);
        }}
      >
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm md:text-base font-bold text-hacker-green">{trade.symbol || 'UNKNOWN'}</span>
          <span className={`px-2 py-0.5 rounded text-xs font-bold ${trade.side === 'LONG' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
            {trade.side || 'N/A'}
          </span>
          {validationMethod !== 'N/A' && (
            <span className={`px-2 py-0.5 rounded text-xs font-bold ${validationMethod === 'A' || validationMethod === 'method_a' ? 'bg-blue-500/20 text-blue-400' : 'bg-purple-500/20 text-purple-400'}`}>
              M{validationMethod === 'A' || validationMethod === 'method_a' ? 'A' : 'B'}
            </span>
          )}
          {helperAttached && (
            <span className="px-2 py-0.5 rounded text-xs font-bold text-green-300 border border-green-500/60 bg-green-500/10">
              🛡 Helper
            </span>
          )}
          <span className="text-xs text-gray-400">Click to collapse ▲</span>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleClosePosition();
          }}
          disabled={closing}
          className={`px-2 py-1 rounded text-xs font-bold transition-colors ${
            closing 
              ? 'bg-gray-500/20 text-gray-400 cursor-not-allowed' 
              : 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
          }`}
        >
          {closing ? 'Closing...' : 'Close'}
        </button>
      </div>
      
      {/* Compact PnL Display */}
      <div className="mb-2 p-2 border border-hacker-green/40 rounded bg-black/40">
        <div className="flex justify-between items-center">
          <div className="flex items-baseline gap-3">
            <span className="text-xs text-gray-400">P&L:</span>
            <span className={`text-base md:text-lg font-bold font-mono transition-all duration-300 ${pnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              ${pnl.toFixed(2)}
            </span>
            <span className={`text-sm font-bold font-mono transition-all duration-300 ${pnlPercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              ({pnlPercent >= 0 ? '+' : ''}{pnlPercent.toFixed(2)}%)
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <span>Entry: ${entryPrice.toFixed(2)}</span>
            <span>•</span>
            <span className="transition-all duration-200">Current: ${currentPrice.toFixed(2)}</span>
          </div>
        </div>
      </div>
      
      {/* Progress Bar Section */}
      <div className="mb-2">
        {/* Percentage labels on top edges */}
        <div className="flex justify-between items-start mb-1">
          {slPrice && slPercentFromEntry > 0 && (
            <span className="text-xs text-red-400 font-bold font-mono">
              SP: {slPercentFromEntry.toFixed(2)}%
            </span>
          )}
          {tpPrice && tpPercentFromEntry > 0 && (
            <span className="text-xs text-green-400 font-bold font-mono">
              TP: {tpPercentFromEntry.toFixed(2)}%
            </span>
          )}
        </div>
        
        {/* Animated Progress Bar with centered labels - Enhanced */}
        <div className="relative w-full h-10 md:h-12 bg-gray-900 rounded-lg overflow-hidden border-2 border-gray-700 shadow-lg">
          {/* Animated background gradient with subtle pulse */}
          <div 
            className="absolute inset-0 bg-gradient-to-r from-red-600/30 via-yellow-500/30 to-green-600/30 rounded-lg"
            style={{
              animation: 'pulse 3s ease-in-out infinite',
            }}
          />
          
          {/* Progress fill from center with enhanced gradient */}
          {progressPercent > 0 && (
            <div
              className={`absolute top-0 h-full ${
                isMovingToTP ? 'left-1/2' : 'right-1/2'
              }`}
              style={{
                width: `${progressPercent / 2}%`,
                background: progressGradient,
                transition: 'width 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
                boxShadow: isMovingToTP 
                  ? 'inset 0 0 15px rgba(34, 197, 94, 0.6), 0 0 20px rgba(34, 197, 94, 0.4)' 
                  : 'inset 0 0 15px rgba(239, 68, 68, 0.6), 0 0 20px rgba(239, 68, 68, 0.4)',
                filter: 'blur(0.5px)',
              }}
            />
          )}
          
          {/* Shimmer effect for active movement */}
          {progressPercent > 0 && (
            <div
              className={`absolute top-0 h-full w-24 ${
                isMovingToTP ? 'left-1/2' : 'right-1/2'
              }`}
              style={{
                width: `${Math.min(progressPercent / 2, 24)}%`,
                background: 'linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.4) 50%, transparent 100%)',
                animation: 'shimmer-slide 2s ease-in-out infinite',
                transition: 'width 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
                pointerEvents: 'none',
              }}
            />
          )}
          
          {/* Center line (Entry Price) with enhanced glow */}
          <div 
            className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-yellow-400 z-10 rounded-full" 
            style={{ 
              transform: 'translateX(-50%)',
              boxShadow: '0 0 10px rgba(234, 179, 8, 0.9), 0 0 20px rgba(234, 179, 8, 0.5)',
            }} 
          />
          
          {/* SL Label - Centered on left side */}
          {hasSL && (
            <div 
              className="absolute top-1/2 left-0 transform -translate-y-1/2 z-30 flex flex-col items-center pointer-events-none"
              style={{ left: '8%' }}
            >
              <span className="text-xs text-red-400 font-mono font-bold whitespace-nowrap drop-shadow-[0_0_3px_rgba(0,0,0,0.8)]">
                SL
              </span>
              <span className="text-2xs text-red-300 font-mono whitespace-nowrap drop-shadow-[0_0_2px_rgba(0,0,0,0.8)]">
                ${slPrice.toFixed(2)}
              </span>
            </div>
          )}
          
          {/* Entry Label - Centered on bar */}
          <div 
            className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-30 flex flex-col items-center pointer-events-none"
          >
            <span className="text-xs text-yellow-400 font-mono font-bold whitespace-nowrap drop-shadow-[0_0_3px_rgba(0,0,0,0.8)]">
              Entry
            </span>
            <span className="text-2xs text-yellow-300 font-mono whitespace-nowrap drop-shadow-[0_0_2px_rgba(0,0,0,0.8)]">
              ${entryPrice.toFixed(2)}
            </span>
          </div>
          
          {/* TP Label - Centered on right side */}
          {hasTP && (
            <div 
              className="absolute top-1/2 right-0 transform -translate-y-1/2 z-30 flex flex-col items-center pointer-events-none"
              style={{ right: '8%' }}
            >
              <span className="text-xs text-green-400 font-mono font-bold whitespace-nowrap drop-shadow-[0_0_3px_rgba(0,0,0,0.8)]">
                TP
              </span>
              <span className="text-2xs text-green-300 font-mono whitespace-nowrap drop-shadow-[0_0_2px_rgba(0,0,0,0.8)]">
                ${tpPrice.toFixed(2)}
              </span>
            </div>
          )}
          
          {/* Show warning if no SL/TP data */}
          {!hasSL && !hasTP && (
            <div 
              className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-30 flex flex-col items-center pointer-events-none"
            >
              <span className="text-xs text-gray-400 font-mono font-bold whitespace-nowrap drop-shadow-[0_0_3px_rgba(0,0,0,0.8)]">
                No SL/TP
              </span>
            </div>
          )}
          
          {/* Current Price Indicator - Enhanced with smooth animations */}
          <div
            className={`absolute top-0 bottom-0 w-2 ${indicatorColor} z-20 rounded-full`}
            style={{
              left: `${positionPercent}%`,
              transform: 'translateX(-50%)',
              transition: 'left 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
              boxShadow: indicatorGlow,
              filter: 'drop-shadow(0 0 6px currentColor)',
            }}
          />
          
          {/* Animated pulse rings for active movement */}
          {progressPercent > 0 && (
            <>
              <div
                className={`absolute top-1/2 w-4 h-4 ${indicatorColor} z-15 rounded-full`}
                style={{
                  left: `${positionPercent}%`,
                  transform: 'translate(-50%, -50%)',
                  transition: 'left 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
                  animation: 'ping 2s cubic-bezier(0, 0, 0.2, 1) infinite',
                  opacity: 0.3,
                }}
              />
              <div
                className={`absolute top-1/2 w-6 h-6 ${indicatorColor} z-15 rounded-full`}
                style={{
                  left: `${positionPercent}%`,
                  transform: 'translate(-50%, -50%)',
                  transition: 'left 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
                  animation: 'ping 2s cubic-bezier(0, 0, 0.2, 1) infinite 0.5s',
                  opacity: 0.2,
                }}
              />
            </>
          )}
        </div>
        
        {/* Progress percentage display */}
        <div className="flex justify-center mt-1">
          <span className={`text-xs font-bold font-mono transition-all duration-200 ${isMovingToTP ? 'text-green-400' : isMovingToSL ? 'text-red-400' : 'text-yellow-400'}`}>
            {isMovingToTP 
              ? `→ TP ${progressPercent.toFixed(2)}%` 
              : isMovingToSL 
              ? `← SL ${progressPercent.toFixed(2)}%` 
              : (!hasSL && !hasTP)
              ? 'No SL/TP Data'
              : 'At Entry'}
          </span>
        </div>
        
        {/* Compact metrics below bar */}
        <div className="grid grid-cols-4 gap-1 mt-1 text-xs">
          <div className="text-center">
            <div className="text-gray-400">Qty</div>
            <div className="text-hacker-green font-mono">{Number(trade.quantity || 0).toFixed(2)}</div>
          </div>
          <div className="text-center">
            <div className="text-gray-400">Lev</div>
            <div className="text-hacker-green font-mono">
              {(() => {
                let lev = Number(trade.leverage || trade.l || 0);
                if (!lev || lev <= 0 || lev > 125) {
                  const notional = Number(trade.notional || (trade.quantity * trade.entryPrice) || 0);
                  const marginVal = Number(trade.initialMargin || trade.margin || 0);
                  if (notional > 0 && marginVal > 0) {
                    lev = notional / marginVal;
                  }
                }
                if (!lev || lev <= 0 || lev > 125) lev = 1;
                return lev.toFixed(0) + 'x';
              })()}
            </div>
          </div>
          <div className="text-center">
            <div className="text-gray-400">Margin</div>
            <div className="text-yellow-400 font-mono">
              ${(() => {
                const marginVal = Number(trade.initialMargin || trade.margin || 0);
                if (marginVal > 0) return marginVal.toFixed(0);
                const notional = Number(trade.notional || (trade.quantity * trade.entryPrice) || 0);
                const leverage = Number(trade.leverage || trade.l || 1);
                if (notional > 0 && leverage > 0) return (notional / leverage).toFixed(0);
                return '0';
              })()}
            </div>
          </div>
          <div className="text-center">
            <div className="text-gray-400">Notional</div>
            <div className="text-blue-400 font-mono">${Number(trade.notional || 0).toFixed(0)}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ActiveTradeCard;
















