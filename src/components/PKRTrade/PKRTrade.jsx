import React, { useMemo, useState, useEffect } from 'react';
import TickerNumber from '../TickerNumber.jsx';
import { useNetwork } from '../../contexts/NetworkContext.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import dataStream from '../../services/dataStream.js';
import PKRMetricSlider from './PKRMetricSlider.jsx';

/**
 * PKRTrade Component
 * Full-screen mobile-optimized trading view (clean) - PKR Version
 * Shows ONLY: Balance, Amount in Trade, Current PnL, 24h PnL
 * All values converted from USD to PKR
 * Swipe left/right or tap tabs to navigate.
 */
const PKRTrade = () => {
  const { activeNetwork } = useNetwork();
  const { isAuthenticated } = useAuth();
  const [balanceData, setBalanceData] = useState({
    accountBalance: 0,
    amountInTrade: 0,
    profit24h: 0,
    totalPnL: 0,
  });
  const [profitData, setProfitData] = useState({
    profit1w: 0,
    profit30d: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);

  // PKR conversion rate (can be made configurable)
  const USD_TO_PKR_RATE = 280;

  // Convert USD to PKR
  const convertToPKR = (usdValue) => {
    if (typeof usdValue !== 'number' || isNaN(usdValue)) return 0;
    return usdValue * USD_TO_PKR_RATE;
  };

  // Format currency in PKR with proper formatting
  const formatCurrency = (value) => {
    if (typeof value !== 'number' || isNaN(value)) return '₨0.00';
    // Format with comma separators and 2 decimal places
    const formatted = new Intl.NumberFormat('en-PK', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);
    return `₨${formatted}`;
  };

  // Fetch account balance data
  const fetchBalanceData = async () => {
    try {
      const networkParam = activeNetwork === 'mainnet' ? 'MAINNET' : 'TESTNET';
      const response = await fetch(`/api/account/balance?network=${networkParam}&t=${Date.now()}`);
      if (!response.ok) throw new Error('Failed to fetch balance');
      const data = await response.json();
      setBalanceData({
        accountBalance: data.accountBalance || 0,
        amountInTrade: data.amountInTrade || 0,
        profit24h: data.profit24h || 0,
        totalPnL: data.totalPnL || 0,
      });
      setError(null);
    } catch (err) {
      console.error('Error fetching balance:', err);
      setError('Failed to load balance data');
    }
  };

  // Fetch profit periods data
  const fetchProfitData = async () => {
    try {
      const networkParam = activeNetwork === 'mainnet' ? 'MAINNET' : 'TESTNET';
      const response = await fetch(`/api/account/profit-periods?network=${networkParam}&t=${Date.now()}`);
      if (!response.ok) throw new Error('Failed to fetch profit data');
      const data = await response.json();

      // Calculate 1 week and 30 day profits
      // profit1w is 7 days, profit1m is 30 days
      const profit1w = data.profit1w || 0;
      const profit30d = data.profit1m || 0;

      setProfitData({
        profit1w: Number(profit1w.toFixed(2)),
        profit30d: Number(profit30d.toFixed(2)),
      });
    } catch (err) {
      console.error('Error fetching profit data:', err);
      // Don't set error for profit data, it's secondary
    }
  };

  // Initial load and periodic updates
  useEffect(() => {
    if (!isAuthenticated) return;

    setLoading(true);
    console.log('⏳ PKRTrade - Starting initial data fetch, loading = true');
    Promise.all([fetchBalanceData(), fetchProfitData()]).finally(() => {
      console.log('✅ PKRTrade - Initial data fetch completed, setting loading to false');
      setLoading(false);
    });

    // Update ALL data every 1 second like the web view
    const dataInterval = setInterval(() => {
      fetchBalanceData();
      fetchProfitData();
    }, 1000);

    console.log('🚀 PKRTrade - Initial data fetch completed, setting loading to false');
    return () => clearInterval(dataInterval);
  }, [activeNetwork, isAuthenticated]);

  // Subscribe to real-time account updates (Current PnL / Balance / 24h PnL)
  useEffect(() => {
    const onAccount = (data) => {
      if (!data) return;
      setBalanceData((prev) => ({
        ...prev,
        accountBalance: typeof data.accountBalance === 'number' ? data.accountBalance : prev.accountBalance,
        amountInTrade: typeof data.amountInTrade === 'number' ? data.amountInTrade : prev.amountInTrade,
        profit24h: typeof data.profit24h === 'number' ? data.profit24h : prev.profit24h,
        totalPnL: typeof data.totalPnL === 'number' ? data.totalPnL : prev.totalPnL,
      }));
    };

    const unsub = dataStream.subscribe('account', onAccount);
    const latest = dataStream.getLatest('account');
    if (latest) onAccount(latest);

    return () => {
      try {
        unsub();
      } catch {}
    };
  }, []);

  const metrics = useMemo(() => {
    const currentPnL = Number(balanceData.totalPnL || 0);
    const pnl24h = Number(balanceData.profit24h || 0);
    const pnl1w = Number(profitData.profit1w || 0);
    const pnl30d = Number(profitData.profit30d || 0);
    const metricsArray = [
      {
        id: 'balance',
        tab: 'BALANCE',
        label: 'TOTAL BALANCE',
        value: convertToPKR(Number(balanceData.accountBalance || 0)),
        color: 'text-hacker-green',
        fontSize: 'clamp(5.5rem, 24vw, 10rem)', // Bigger text
        glow: 'shadow-hacker-green/50',
      },
      {
        id: 'inTrade',
        tab: 'IN TRADE',
        label: 'AMOUNT IN TRADE',
        value: convertToPKR(Number(balanceData.amountInTrade || 0)),
        color: 'text-yellow-400',
        fontSize: 'clamp(5rem, 22vw, 9rem)', // Bigger text
        glow: 'shadow-yellow-400/50',
      },
      {
        id: 'currentPnl',
        tab: 'CURRENT PNL',
        label: 'CURRENT P&L',
        value: convertToPKR(currentPnL),
        color: currentPnL >= 0 ? 'text-green-400' : 'text-red-400',
        fontSize: 'clamp(5rem, 22vw, 9rem)', // Bigger text
        glow: currentPnL >= 0 ? 'shadow-green-400/50' : 'shadow-red-400/50',
      },
      {
        id: 'pnl24h',
        tab: '24H PNL',
        label: 'P&L (24H)',
        value: convertToPKR(pnl24h),
        color: pnl24h >= 0 ? 'text-green-400' : 'text-red-400',
        fontSize: 'clamp(5rem, 22vw, 9rem)', // Bigger text
        glow: pnl24h >= 0 ? 'shadow-green-400/50' : 'shadow-red-400/50',
      },
      {
        id: 'pnl1w',
        tab: '1W PNL',
        label: 'P&L (1 WEEK)',
        value: convertToPKR(pnl1w),
        color: pnl1w >= 0 ? 'text-green-400' : 'text-red-400',
        fontSize: 'clamp(5rem, 22vw, 9rem)', // Bigger text
        glow: pnl1w >= 0 ? 'shadow-green-400/50' : 'shadow-red-400/50',
      },
      {
        id: 'pnl30d',
        tab: '30D PNL',
        label: 'P&L (30 DAYS)',
        value: convertToPKR(pnl30d),
        color: pnl30d >= 0 ? 'text-green-400' : 'text-red-400',
        fontSize: 'clamp(5rem, 22vw, 9rem)', // Bigger text
        glow: pnl30d >= 0 ? 'shadow-green-400/50' : 'shadow-red-400/50',
      },
    ];
    console.log('📊 PKRTrade - Created metrics array:', metricsArray.length, 'items');
    return metricsArray;
  }, [balanceData, profitData]);

  // Redirect to login if not authenticated
  console.log('🔐 PKRTrade - isAuthenticated:', isAuthenticated, 'loading:', loading);
  if (!isAuthenticated) {
    console.log('🚫 PKRTrade - Not authenticated, showing auth required');
    return (
      <div className="h-screen flex items-center justify-center bg-black">
        <div className="text-hacker-green font-hacker text-lg">
          <span className="cursor-blink">AUTHENTICATION REQUIRED</span>
        </div>
      </div>
    );
  }

  if (loading) {
    console.log('⏳ PKRTrade - Still loading, showing loading screen');
    return (
      <div className="h-screen flex items-center justify-center bg-black">
        <div className="text-hacker-green font-hacker text-lg">
          <span className="cursor-blink">LOADING...</span>
        </div>
      </div>
    );
  }

  console.log('✅ PKRTrade - Authenticated and loaded, rendering main content');

  return (
    <div className="w-full h-full bg-black text-hacker-green">
      <PKRMetricSlider
        metrics={metrics}
        currentIndex={currentIndex}
        onChangeIndex={setCurrentIndex}
        activeNetwork={activeNetwork}
        renderSlide={(metric) => (
          <div className="w-full h-full flex flex-col items-center justify-center text-center">
            {/* Label with Glow - Bigger text */}
            <div className="text-base font-hacker text-hacker-green/80 mb-4 uppercase tracking-wider font-bold drop-shadow-lg">
              {metric.label}
            </div>

            {/* Main Value - Massive Stock Ticker Style - Bigger */}
            <div className="font-hacker font-black mb-6 relative">
              <div className={`text-center ${metric.glow} drop-shadow-2xl`}>
                <TickerNumber
                  value={metric.value}
                  formatFn={formatCurrency}
                  color={metric.color}
                  className="edgy-numbers"
                  style={{
                    fontSize: metric.fontSize,
                    lineHeight: '0.9',
                    textShadow: '0 0 20px currentColor, 0 0 40px currentColor, 0 0 60px currentColor',
                    filter: 'brightness(1.2) contrast(1.1)'
                  }}
                />
              </div>

              {/* Animated Underline */}
              <div className={`h-1 w-32 mx-auto mt-2 rounded-full bg-gradient-to-r from-transparent via-current to-transparent opacity-60 animate-pulse ${metric.color.replace('text-', 'bg-')}`}></div>
            </div>

            {/* Page Indicators - Smaller */}
            <div className="flex items-center justify-center gap-1.5 mb-4">
              {metrics.map((m, i) => (
                <button
                  key={(m.id || i) + '_indicator'}
                  onClick={() => setCurrentIndex(i)}
                  className={[
                    'w-0.5 h-0.5 transition-all duration-200 border',
                    i === currentIndex
                      ? 'bg-hacker-green border-hacker-green shadow-md shadow-hacker-green/40'
                      : 'bg-black border-hacker-green/50 hover:border-hacker-green/70',
                  ].join(' ')}
                  title={m.label || m.tab || `Go to metric ${i + 1}`}
                />
              ))}
            </div>

            {/* Subtle Error Display */}
            {error && (
              <div className="mt-4 text-xs font-hacker text-red-400 bg-red-900/20 px-3 py-1 rounded border border-red-500/30 animate-pulse">
                {error}
              </div>
            )}

            {/* Matrix-style side decorations */}
            <div className="absolute left-4 top-1/2 transform -translate-y-1/2 text-hacker-green/20 font-mono text-xs animate-pulse">
              {'>'}
            </div>
            <div className="absolute right-4 top-1/2 transform -translate-y-1/2 text-hacker-green/20 font-mono text-xs animate-pulse">
              {'<'}
            </div>
          </div>
        )}
      />
    </div>
  );
};

export default PKRTrade;

