import React, { useState, useEffect } from 'react';

const MarketRegimeIndicatorBox = ({ onClick }) => {
  const [regimeData, setRegimeData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Initial fetch
    fetchRegimeData();

    // Set up polling every 60 seconds
    const interval = setInterval(fetchRegimeData, 60000);

    // Listen for WebSocket updates
    const handleRegimeUpdate = (data) => {
      setRegimeData(data);
    };

    if (window.socket) {
      window.socket.on('marketRegimeUpdate', handleRegimeUpdate);
    }

    return () => {
      clearInterval(interval);
      if (window.socket) {
        window.socket.off('marketRegimeUpdate', handleRegimeUpdate);
      }
    };
  }, []);

  const fetchRegimeData = async () => {
    try {
      const response = await fetch('/api/market-regime/state');
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      const data = await response.json();

      if (data.success) {
        setRegimeData(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch market regime:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const getRegimeStatus = (regime, confidence, freshness) => {
    if (!regime || !freshness?.isFresh) {
      return {
        color: 'bg-gray-500 border-gray-600',
        short: 'UNK',
        label: 'Unknown'
      };
    }

    const regimeUpper = regime.toUpperCase();
    const conf = confidence || 0;

    switch (regimeUpper) {
      case 'TREND':
        return conf > 0.7
          ? { color: 'bg-green-500 border-green-600', short: 'TRND', label: 'Trend' }
          : { color: 'bg-yellow-500 border-yellow-600', short: 'TRND', label: 'Trend' };
      case 'RANGE':
        return conf > 0.7
          ? { color: 'bg-blue-500 border-blue-600', short: 'RNG', label: 'Range' }
          : { color: 'bg-yellow-500 border-yellow-600', short: 'RNG', label: 'Range' };
      case 'CHOP':
        return { color: 'bg-yellow-500 border-yellow-600', short: 'CHP', label: 'Chop' };
      case 'VOLATILITY_EXPLOSION':
        return { color: 'bg-red-500 border-red-600', short: 'VEX', label: 'Vol Exp' };
      case 'RISK_OFF':
        return { color: 'bg-red-600 border-red-700', short: 'RSK', label: 'Risk Off' };
      default:
        return { color: 'bg-gray-500 border-gray-600', short: 'UNK', label: 'Unknown' };
    }
  };

  const status = getRegimeStatus(
    regimeData?.regime,
    regimeData?.confidence,
    regimeData ? { isFresh: true } : null // Simplified for now
  );

  const handleClick = () => {
    if (onClick) {
      onClick('market-regime', regimeData);
    }
  };

  return (
    <button
      onClick={handleClick}
      className={`
        relative group w-full h-full flex flex-col items-center justify-center
        cursor-pointer
        transition-all duration-300 ease-in-out
        min-w-0 min-h-0
        overflow-hidden
      `}
      title={`Market Regime: ${status.label}${regimeData?.confidence ? ` (${(regimeData.confidence * 100).toFixed(0)}% confidence)` : ''}`}
    >
      {/* Square indicator */}
      <div className={`
        relative
        w-10 h-10 md:w-12 md:h-12
        ${status.color}
        border-2 rounded-lg
        flex items-center justify-center
        shadow-[0_0_8px_rgba(34,197,94,0.3)]
        transition-all duration-300
        flex-shrink-0
        mx-auto
      `}>
        {/* Loading pulse */}
        {isLoading && (
          <div className="absolute inset-0 rounded-lg bg-gray-400 opacity-50 animate-pulse" />
        )}

        {/* Indicator label */}
        <span className="text-[10px] md:text-xs font-bold text-white uppercase tracking-tight z-10 leading-none">
          {status.short}
        </span>
      </div>

      {/* Label below */}
      <div className="mt-0.5 text-hacker-green text-[10px] md:text-xs font-mono font-bold text-center leading-tight break-words line-clamp-1 max-w-full overflow-hidden">
        {status.label}
      </div>
    </button>
  );
};

export default MarketRegimeIndicatorBox;