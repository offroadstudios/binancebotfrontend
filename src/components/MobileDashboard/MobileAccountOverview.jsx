import React, { useState, useEffect } from 'react';
import TickerNumber from '../TickerNumber.jsx';
import MobileSkeleton from './MobileSkeleton.jsx';
import MobileErrorBoundary from './MobileErrorBoundary.jsx';
import { useWebSocket } from '../../contexts/WebSocketContext.jsx';
import { useNetwork } from '../../contexts/NetworkContext.jsx';

const formatCurrency = (value) => {
  const num = Number(value || 0);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
};

const getPnLColor = (v) => (Number(v || 0) >= 0 ? 'text-green-400' : 'text-red-400');

/**
 * Mobile Account Overview with Slider
 * Shows one metric at a time: Balance, In Trade, or 24H P&L
 * Swipe left/right to navigate between metrics
 */
const MobileAccountOverview = () => {
  const { socketService } = useWebSocket();
  const { activeNetwork } = useNetwork();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [networkData, setNetworkData] = useState({
    mainnet: { accountBalance: 0, amountInTrade: 0, amountInTradeNotional: 0, profit24h: 0 },
    testnet: { accountBalance: 0, amountInTrade: 0, amountInTradeNotional: 0, profit24h: 0 },
  });

  const metrics = [
    { id: 'balance', label: '💰 BALANCE', key: 'accountBalance', color: 'text-hacker-green' },
    { id: 'inTrade', label: '💰 INTRADE BALANCE', key: 'amountInTrade', color: 'text-hacker-green' },
    { id: 'pnl24h', label: '📈 24H P&L', key: 'profit24h', color: null }, // Dynamic color
  ];

  const currentData = networkData[activeNetwork] || networkData.mainnet;
  const currentMetric = metrics[currentIndex];
  const currentValue = currentData[currentMetric.key] || 0;
  const displayColor = currentMetric.id === 'pnl24h' ? getPnLColor(currentValue) : currentMetric.color;

  // Fetch account data
  useEffect(() => {
    const fetchAccountData = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const response = await fetch('/api/status');
        if (!response.ok) throw new Error('Failed to fetch account data');
        const data = await response.json();
        
        const net = activeNetwork;
        setNetworkData(prev => ({
          ...prev,
          [net]: {
            accountBalance: data?.accountBalance || 0,
            amountInTrade: data?.amountInTrade || 0,
            amountInTradeNotional: data?.amountInTradeNotional || 0,
            profit24h: data?.profit24h || 0,
          },
        }));
        setIsLoading(false);
      } catch (error) {
        console.error(`Failed to fetch account data for ${activeNetwork}:`, error);
        setError(error.message);
        setIsLoading(false);
      }
    };

    fetchAccountData();
    const interval = setInterval(fetchAccountData, 10000);
    return () => clearInterval(interval);
  }, [activeNetwork]);

  // Subscribe to real-time updates
  useEffect(() => {
    const unsubStatus = socketService.subscribe('statusUpdate', (data) => {
      const net = (typeof data?.isTestnet === 'boolean')
        ? (data.isTestnet ? 'testnet' : 'mainnet')
        : 'mainnet';

      setNetworkData(prev => ({
        ...prev,
        [net]: {
          accountBalance: data?.accountBalance ?? prev[net].accountBalance,
          amountInTrade: data?.amountInTrade ?? prev[net].amountInTrade,
          amountInTradeNotional: data?.amountInTradeNotional ?? prev[net].amountInTradeNotional,
          profit24h: data?.profit24h ?? prev[net].profit24h,
        },
      }));
    });
    
    const unsubAcct = socketService.subscribe('accountUpdate', (data) => {
      const net = (typeof data?.isTestnet === 'boolean')
        ? (data.isTestnet ? 'testnet' : 'mainnet')
        : 'mainnet';

      setNetworkData(prev => ({
        ...prev,
        [net]: {
          accountBalance: data?.accountBalance ?? prev[net].accountBalance,
          amountInTrade: data?.amountInTrade ?? prev[net].amountInTrade,
          amountInTradeNotional: data?.amountInTradeNotional ?? prev[net].amountInTradeNotional,
          profit24h: data?.profit24h ?? prev[net].profit24h,
        },
      }));
    });
    
    return () => {
      try { unsubStatus(); } catch {}
      try { unsubAcct(); } catch {}
    };
  }, [socketService]);

  // Swipe handlers - Enhanced
  const [touchStart, setTouchStart] = useState(null);
  const [touchEnd, setTouchEnd] = useState(null);
  const [swiping, setSwiping] = useState(false);

  const minSwipeDistance = 30; // Reduced for easier swiping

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
    const isLeftSwipe = distance > minSwipeDistance;
    const isRightSwipe = distance < -minSwipeDistance;

    if (isLeftSwipe) {
      setCurrentIndex((prev) => (prev + 1) % metrics.length);
    } else if (isRightSwipe) {
      setCurrentIndex((prev) => (prev - 1 + metrics.length) % metrics.length);
    }
    
    setSwiping(false);
    setTouchStart(null);
    setTouchEnd(null);
  };

  const goToMetric = (index) => {
    setCurrentIndex(index);
  };

  const handleMetricClick = () => {
    // Dispatch event to open details in lightbox
    const detailType = currentMetric.id === 'balance' ? 'account-balance-request' :
                      currentMetric.id === 'inTrade' ? 'active-trades-request' :
                      'pnl24h-request';
    
    window.dispatchEvent(new CustomEvent('ui:details', {
      detail: {
        type: detailType,
        data: { network: activeNetwork, snapshot: currentData }
      }
    }));
  };

  if (error) {
    return (
      <MobileErrorBoundary>
        <div className="w-full h-full flex flex-col items-center justify-center p-4">
          <div className="text-4xl mb-2">⚠️</div>
          <div className="text-red-400 font-hacker text-sm text-center mb-2">{error}</div>
          <button
            onClick={() => window.location.reload()}
            className="px-3 py-1 text-xs font-hacker border border-red-500 rounded text-red-400 hover:bg-red-500/20"
          >
            Retry
          </button>
        </div>
      </MobileErrorBoundary>
    );
  }

  if (isLoading) {
    return <MobileSkeleton type="metric" />;
  }

  return (
    <MobileErrorBoundary>
      <div className="w-full h-full flex flex-col overflow-hidden">
        {/* Metric Display - Swipeable & Clickable */}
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
                value={currentValue}
                formatFn={formatCurrency}
                className={`font-hacker font-bold edgy-numbers ${displayColor} glowing-text w-full text-center transition-all duration-300`}
                color={displayColor}
                style={{ fontSize: 'clamp(2.5rem, 12vw, 6rem)' }}
              />
              </div>
            </div>
            {/* Show notional value for intrade balance */}
            {currentMetric.id === 'inTrade' && currentData.amountInTradeNotional > 0 && (
              <div className="mt-2 text-gray-400 font-hacker text-sm opacity-75">
                Notional: {formatCurrency(currentData.amountInTradeNotional)}
              </div>
            )}
            {/* Tap hint with animation */}
            <div className="mt-4 text-hacker-green/50 font-hacker text-xs animate-pulse">
              Tap for details →
            </div>
          </div>
        </div>

      {/* Slider Indicators - Enhanced */}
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
    </MobileErrorBoundary>
  );
};

export default MobileAccountOverview;

