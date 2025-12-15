import React, { useState, useCallback, useMemo, memo } from 'react';
import { useAccountData, useTradingStatus } from '../../hooks/useAccountData.js';
import { useSocketEmit } from '../../hooks/useSocket.js';
import { formatCurrency, getValueColor } from '../../utils/formatters.js';

const Trades = ({ onItemClick }) => {
  const [lastClickedBox, setLastClickedBox] = useState(null);
  const [previousData, setPreviousData] = useState({});
  const [animatingValues, setAnimatingValues] = useState({});
  const [animationDirection, setAnimationDirection] = useState({});
  const [displayValues, setDisplayValues] = useState({});
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  
  // Get account and trading data
  const { data: accountData } = useAccountData();
  const { isTrading, isInitialized } = useTradingStatus();
  
  // Socket emit function
  const emit = useSocketEmit();
  
  // Calculate current data
  const currentData = useMemo(() => {
    const activeTrades = accountData?.positions || [];
    const tradeHistory = accountData?.tradeHistory || [];
    const totalActivePositions = activeTrades.length;
    // CRITICAL: Use session trades count from server (trades from current run)
    // Don't fall back to tradeHistory.length (all-time trades) - use 0 if not available
    // This ensures dashboard shows session trades, resets to 0 when trading stops
    const totalTrades = accountData?.todaysTrades ?? accountData?.totalTrades ?? 0;
    const totalPnL = activeTrades.reduce((sum, trade) => sum + (parseFloat(trade.pnl) || 0), 0);
    const avgLeverage = totalActivePositions > 0 ? 
      (activeTrades.reduce((sum, trade) => sum + (parseFloat(trade.leverage) || 0), 0) / totalActivePositions) : 0;
    
    return {
      activePositions: totalActivePositions,
      totalTrades: totalTrades,
      totalPnL: totalPnL,
      avgLeverage: parseFloat(avgLeverage.toFixed(1))
    };
  }, [accountData]);

  // Initialize display values
  React.useEffect(() => {
    if (Object.keys(displayValues).length === 0) {
      setDisplayValues(currentData);
    }
  }, [currentData, displayValues]);

  // Stock ticker number transition animation
  React.useEffect(() => {
    const keys = ['activePositions', 'totalTrades', 'totalPnL', 'avgLeverage'];
    const newAnimatingValues = {};
    const newAnimationDirection = {};
    
    keys.forEach(key => {
      if (previousData[key] !== undefined && previousData[key] !== currentData[key]) {
        newAnimatingValues[key] = true;
        // Determine direction: up or down
        newAnimationDirection[key] = currentData[key] > previousData[key] ? 'up' : 'down';
        
        // Start transition animation
        setIsTransitioning(true);
        
        // Create ticker effect by showing intermediate values
        const startValue = previousData[key];
        const endValue = currentData[key];
        const steps = 5;
        const stepDelay = 150;
        
        for (let i = 1; i <= steps; i++) {
          setTimeout(() => {
            const intermediateValue = startValue + ((endValue - startValue) * i / steps);
            setDisplayValues(prev => ({ ...prev, [key]: Math.round(intermediateValue * 100) / 100 }));
          }, i * stepDelay);
        }
        
        // Remove animation after animation completes
        setTimeout(() => {
          setAnimatingValues(prev => ({ ...prev, [key]: false }));
          setAnimationDirection(prev => ({ ...prev, [key]: null }));
          setIsTransitioning(false);
        }, steps * stepDelay + 200);
      }
    });
    
    if (Object.keys(newAnimatingValues).length > 0) {
      setAnimatingValues(newAnimatingValues);
      setAnimationDirection(newAnimationDirection);
    }
    
    setPreviousData(currentData);
  }, [currentData, previousData]);

  // Handle trading box clicks
  const handleTradingBoxClick = useCallback((boxType, boxData) => {
    setLastClickedBox(boxType);
    if (onItemClick && typeof onItemClick === 'function') {
      onItemClick(`trading-${boxType}`, boxData);
    }
  }, [onItemClick]);

  // Handle trading toggle
  const handleTradingToggle = useCallback(async () => {
    if (isLoading) return;
    
    setIsLoading(true);
    try {
      if (isTrading) {
        emit('stopTrading');
      } else {
        emit('startTrading');
      }
    } catch (error) {
      console.error('Trading toggle error:', error);
    } finally {
      setIsLoading(false);
    }
  }, [isTrading, isLoading, emit]);

  return (
    <div className="bg-black border-2 border-hacker-green rounded-lg p-3 shadow-glow">
      <div className="flex items-center justify-between">
        {/* Title */}
        <div className="flex items-center gap-3">
          <h3 className="text-hacker-green text-sm font-bold font-hacker glowing-text">
            💹 TRADING CONTROL
          </h3>
          <div className={`w-2 h-2 rounded-full ${isTrading ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
        </div>
        
        {/* Trading Control Button */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleTradingToggle}
            disabled={!isInitialized || isLoading}
            className={`px-3 py-1 text-xs font-hacker transition-all duration-200 rounded ${
              isTrading
                ? 'bg-red-500 text-white hover:bg-red-600'
                : 'bg-green-500 text-white hover:bg-green-600'
            } ${!isInitialized || isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            {isLoading ? 'PROCESSING...' : (isTrading ? 'STOP TRADING' : 'START TRADING')}
          </button>
        </div>
        
        {/* Key Metrics */}
        <div className="flex items-center gap-6">
          <div className="text-center">
            <div className="text-hacker-green text-xs font-hacker">POSITIONS</div>
            <div className={`text-hacker-green text-sm font-bold font-hacker ${
              animatingValues.activePositions ? 'animate-ticker-up' : ''
            }`}>
              {displayValues.activePositions || currentData.activePositions}
            </div>
          </div>
          <div className="text-center">
            <div className="text-hacker-green text-xs font-hacker">TOTAL TRADES</div>
            <div className={`text-hacker-green text-sm font-bold font-hacker ${
              animatingValues.totalTrades ? 'animate-ticker-up' : ''
            }`}>
              {displayValues.totalTrades || currentData.totalTrades}
            </div>
          </div>
          <div className="text-center">
            <div className="text-hacker-green text-xs font-hacker">TOTAL P&L</div>
            <div className={`text-sm font-bold font-hacker ${getValueColor(displayValues.totalPnL || currentData.totalPnL)} ${
              animatingValues.totalPnL ? 'animate-ticker-up' : ''
            }`}>
              {formatCurrency(displayValues.totalPnL || currentData.totalPnL)}
            </div>
          </div>
          <div className="text-center">
            <div className="text-hacker-green text-xs font-hacker">AVG LEVERAGE</div>
            <div className={`text-hacker-green text-sm font-bold font-hacker ${
              animatingValues.avgLeverage ? 'animate-ticker-up' : ''
            }`}>
              {displayValues.avgLeverage || currentData.avgLeverage}x
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default memo(Trades);