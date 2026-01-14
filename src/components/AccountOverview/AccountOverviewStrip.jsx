import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useNetwork } from '../../contexts/NetworkContext.jsx';
import dataStream from '../../services/dataStream.js';
import { detectNetworkFromPayload } from '../../utils/networkUtils.js';
import TickerNumber from '../TickerNumber.jsx';

// Memoize helper functions outside component to prevent recreation
const formatNumber = (value) => {
  const num = Number(value || 0);
  return num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const formatCurrency = (value) => `$${formatNumber(value)}`;

const formatPnL = (value) => {
  const num = Number(value || 0);
  const prefix = num >= 0 ? '+' : '';
  return `${prefix}$${formatNumber(num)}`;
};

const getPnLColor = (v) => (Number(v || 0) >= 0 ? 'text-green-400' : 'text-red-400');

// Deep comparison helper for account data
const isAccountDataEqual = (a, b) => {
  if (!a || !b) return false;
  return (
    a.accountBalance === b.accountBalance &&
    a.amountInTrade === b.amountInTrade &&
    a.amountInTradeNotional === b.amountInTradeNotional &&
    a.profit24h === b.profit24h &&
    Array.isArray(a.pnl24hTrades) === Array.isArray(b.pnl24hTrades) &&
    Array.isArray(a.sessionTrades) === Array.isArray(b.sessionTrades) &&
    Array.isArray(a.positions) === Array.isArray(b.positions)
  );
};

const AccountOverviewStrip = () => {
  const { activeNetwork, isSwitching, switchNetwork } = useNetwork();

  // Store data separately for each network
  const [networkData, setNetworkData] = useState({
    mainnet: { accountBalance: 0, tradeBalance: 0, amountInTrade: 0, amountInTradeNotional: 0, profit24h: 0, pnl24hTrades: [], sessionTrades: [] },
    testnet: { accountBalance: 0, tradeBalance: 0, amountInTrade: 0, amountInTradeNotional: 0, profit24h: 0, pnl24hTrades: [], sessionTrades: [] },
  });

  // Add refresh state and function
  const [lastRefresh, setLastRefresh] = useState(Date.now());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [dataLastUpdate, setDataLastUpdate] = useState(null); // Track when data was last updated

  // Get current network's data
  const currentData = useMemo(() => networkData[activeNetwork] || networkData.mainnet, [networkData, activeNetwork]);

  // Calculate data freshness
  const dataAge = dataLastUpdate ? Date.now() - dataLastUpdate : null;
  const isDataFresh = dataAge !== null && dataAge < 5000; // Fresh if < 5 seconds old

  // Update data for specific network - only update if values actually changed
  const updateNetworkData = useCallback((network, data) => {
    setNetworkData(prev => {
      const current = prev[network] || {};
      const newData = { ...current, ...data };

      // Only update if data actually changed (deep comparison)
      const isEqual = isAccountDataEqual(current, newData);

      if (isEqual) {
        return prev; // Return previous state to prevent re-render
      }

      return {
        ...prev,
        [network]: newData,
      };
    });
  }, []);

  // Manual refresh function - WebSocket provides real-time updates
  const handleManualRefresh = useCallback(() => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setLastRefresh(Date.now());
    console.log('🔄 Manual refresh requested - WebSocket provides real-time updates');
    // Reset refreshing state after 1 second (just for UI feedback)
    setTimeout(() => setIsRefreshing(false), 1000);
  }, [isRefreshing]);

  // CRITICAL: WebSocket subscription for real-time account data (same pattern as TradesStrip)
  useEffect(() => {
    // CRITICAL: Listen to account updates - Priority: Binance WebSocket > Server accountUpdate (fallback)
    // Binance WebSocket provides real-time balance updates, server accountUpdate provides processed data
    // This ensures real-time updates without polling and prevents IP bans
    const onAccountUpdate = (data) => {
      // CRITICAL: Debug logging to see if handler is called
      console.log(`🔍 AccountOverviewStrip: onAccountUpdate called`, {
        hasData: !!data,
        accountBalance: data?.accountBalance,
        tradeBalance: data?.tradeBalance,
        amountInTrade: data?.amountInTrade,
        profit24h: data?.profit24h,
        network: data?.network,
        isTestnet: data?.isTestnet,
        activeNetwork
      });

      // Use consistent network detection
      const net = detectNetworkFromPayload(data, activeNetwork);

      // CRITICAL: Update ALL account data from WebSocket events
      setNetworkData(prev => {
        const existing = prev[net] || {
          accountBalance: 0,
          tradeBalance: 0,
          amountInTrade: 0,
          amountInTradeNotional: 0,
          profit24h: 0,
          pnl24hTrades: [],
          sessionTrades: []
        };

        const updates = {};

        // CRITICAL: Update accountBalance (primary balance) - accept 0 values too
        if (typeof data?.accountBalance === 'number') {
          updates.accountBalance = data.accountBalance;
        } else if (typeof data?.tradeBalance === 'number') {
          // Fallback: Use tradeBalance if accountBalance is not available
          updates.accountBalance = data.tradeBalance;
        }

        // CRITICAL: Update tradeBalance
        if (typeof data?.tradeBalance === 'number') {
          updates.tradeBalance = data.tradeBalance;
        }

        // CRITICAL: Update amountInTrade (actual margin/capital at risk) - accept 0 values
        if (typeof data?.amountInTrade === 'number') {
          updates.amountInTrade = data.amountInTrade;
        }

        // CRITICAL: Update amountInTradeNotional (leveraged position value) - accept 0 values
        if (typeof data?.amountInTradeNotional === 'number') {
          updates.amountInTradeNotional = data.amountInTradeNotional;
        }

        // CRITICAL: Update 24h P&L - accept 0 values
        if (typeof data?.profit24h === 'number') {
          updates.profit24h = data.profit24h;
        }

        // CRITICAL: Update 24h trades array
        if (Array.isArray(data?.pnl24hTrades)) {
          updates.pnl24hTrades = data.pnl24hTrades;
        } else if (Array.isArray(data?.recentTrades24h)) {
          updates.pnl24hTrades = data.recentTrades24h;
        }

        // CRITICAL: Update session trades
        if (Array.isArray(data?.sessionTrades)) {
          updates.sessionTrades = data.sessionTrades;
        }

        // CRITICAL: Update details object if available (for balance details)
        if (data?.details && typeof data.details === 'object') {
          updates.details = data.details;
        }

        // CRITICAL: Debug logging to diagnose balance update issues
        console.log(`💰 AccountOverviewStrip: Processing update for ${net}:`, {
          updates,
          existing,
          accountBalance: updates.accountBalance ?? existing.accountBalance,
          tradeBalance: updates.tradeBalance ?? existing.tradeBalance,
          amountInTrade: updates.amountInTrade ?? existing.amountInTrade,
          amountInTradeNotional: updates.amountInTradeNotional ?? existing.amountInTradeNotional,
          profit24h: updates.profit24h ?? existing.profit24h,
          network: net,
          activeNetwork,
          hasUpdates: Object.keys(updates).length > 0
        });

        // Only update if there are actual changes
        if (Object.keys(updates).length > 0) {
          setDataLastUpdate(Date.now()); // Track when data was last updated
          return {
            ...prev,
            [net]: {
              ...existing, // Preserve all existing fields first
              ...updates, // Then apply only the updates
            },
          };
        }

        return prev; // No updates, return unchanged
      });
    };

    // Subscribe to account updates
    console.log('🔌 AccountOverviewStrip: Subscribing to account events');
    const unsubscribe = dataStream.subscribe('account', onAccountUpdate);

    // CRITICAL: Get initial data from latest cached value
    const accountLatest = dataStream.getLatest('account');
    console.log('🔍 AccountOverviewStrip: Initial data check', {
      hasLatest: !!accountLatest,
      accountBalance: accountLatest?.accountBalance,
      tradeBalance: accountLatest?.tradeBalance,
      amountInTrade: accountLatest?.amountInTrade,
      profit24h: accountLatest?.profit24h,
      network: accountLatest?.network,
      isTestnet: accountLatest?.isTestnet
    });

    if (accountLatest) {
      const net = detectNetworkFromPayload(accountLatest, activeNetwork);
      console.log(`📊 AccountOverviewStrip: Loading initial data for ${net}`);

      setNetworkData(prev => {
        const existing = prev[net] || {
          accountBalance: 0,
          tradeBalance: 0,
          amountInTrade: 0,
          amountInTradeNotional: 0,
          profit24h: 0,
          pnl24hTrades: [],
          sessionTrades: []
        };

        const updates = {};

        // Apply same update logic for initial data - accept 0 values
        if (typeof accountLatest?.accountBalance === 'number') {
          updates.accountBalance = accountLatest.accountBalance;
        } else if (typeof accountLatest?.tradeBalance === 'number') {
          updates.accountBalance = accountLatest.tradeBalance;
        }

        if (typeof accountLatest?.tradeBalance === 'number') {
          updates.tradeBalance = accountLatest.tradeBalance;
        }
        if (typeof accountLatest?.amountInTrade === 'number') {
          updates.amountInTrade = accountLatest.amountInTrade;
        }
        if (typeof accountLatest?.amountInTradeNotional === 'number') {
          updates.amountInTradeNotional = accountLatest.amountInTradeNotional;
        }
        if (typeof accountLatest?.profit24h === 'number') {
          updates.profit24h = accountLatest.profit24h;
        }
        if (Array.isArray(accountLatest?.pnl24hTrades)) {
          updates.pnl24hTrades = accountLatest.pnl24hTrades;
        } else if (Array.isArray(accountLatest?.recentTrades24h)) {
          updates.pnl24hTrades = accountLatest.recentTrades24h;
        }
        if (Array.isArray(accountLatest?.sessionTrades)) {
          updates.sessionTrades = accountLatest.sessionTrades;
        }
        if (accountLatest?.details && typeof accountLatest.details === 'object') {
          updates.details = accountLatest.details;
        }

        console.log(`📊 AccountOverviewStrip: Initial data updates for ${net}:`, updates);

        if (Object.keys(updates).length > 0) {
          setDataLastUpdate(Date.now());
          return {
            ...prev,
            [net]: {
              ...existing,
              ...updates,
            },
          };
        }

        return prev;
      });
    } else {
      console.log('⚠️ AccountOverviewStrip: No initial account data available');
    }

    return () => {
      try {
        unsubscribe();
      } catch (err) {
        console.error('Error unsubscribing from account updates:', err);
      }
    };
  }, [activeNetwork]);

  const handlePnL24hClick = useCallback(async () => {
    // CRITICAL: Fetch all closed trades from the last 24 hours with profitability and close reason
    try {
      const network = activeNetwork || 'mainnet';

      // Calculate 24 hours ago timestamp (with 1 hour buffer to catch edge cases)
      const now = Date.now();
      const twentyFourHoursAgo = now - (25 * 60 * 60 * 1000); // 25 hours to include edge cases

      // Fetch trades from the last 24 hours - try multiple endpoints
      let allTrades = [];
      let fetchError = null;

      // CRITICAL: Try /api/details/pnl24h endpoint first (has trades with PnL)
      try {
        const networkParam = network === 'testnet' ? 'TESTNET' : 'MAINNET';
        const pnlUrl = `/api/details/pnl24h?network=${networkParam}&_t=${now}`;

        const pnlResponse = await fetch(pnlUrl);

        if (pnlResponse.ok) {
          const pnlData = await pnlResponse.json();

          if (Array.isArray(pnlData.trades) && pnlData.trades.length > 0) {
            allTrades = pnlData.trades;
            console.log(`✅ Fetched ${allTrades.length} trades from /api/details/pnl24h`, {
              pnl: pnlData.pnl,
              tradesCount: allTrades.length,
              timestamp: pnlData.ts || pnlData.timestamp,
              firstTrade: allTrades[0]
            });
          } else {
            console.warn('⚠️ /api/details/pnl24h returned no trades', {
              hasTrades: Array.isArray(pnlData.trades),
              tradesLength: pnlData.trades?.length || 0,
              pnl: pnlData.pnl
            });
          }
        }
      } catch (err) {
        console.warn('⚠️ Error fetching from /api/details/pnl24h:', err);
      }

      // Fallback: Try /api/trades endpoint
      if (allTrades.length === 0) {
        try {
          const networkParam = network === 'testnet' ? 'TESTNET' : 'MAINNET';
          const response = await fetch(`/api/trades?period=today&limit=1000&network=${networkParam}&_t=${now}`);
          if (response.ok) {
            const data = await response.json();
            allTrades = Array.isArray(data.trades) ? data.trades : [];
            console.log(`✅ Fetched ${allTrades.length} trades from /api/trades`);
          } else {
            console.warn(`⚠️ /api/trades returned ${response.status}`);
            fetchError = `API returned ${response.status}`;
          }
        } catch (err) {
          console.error('❌ Error fetching from /api/trades:', err);
          fetchError = err.message;
        }
      }

      // If still no trades, try to get from currentData
      if (allTrades.length === 0 && Array.isArray(currentData.pnl24hTrades) && currentData.pnl24hTrades.length > 0) {
        console.log(`📊 Using ${currentData.pnl24hTrades.length} trades from cached data`);
        allTrades = currentData.pnl24hTrades;
      }

      // Filter to only closed trades from the last 24 hours with realized PnL
      // CRITICAL: More lenient filtering to ensure closed trades are shown
      const closedTrades24h = allTrades
        .filter(t => {
          // Check if trade has realized PnL (indicates it's closed)
          const hasRealizedPnl = typeof t.realizedPnl === 'number' || typeof t.pnl === 'number';
          const pnlValue = Number(t.realizedPnl || t.pnl || 0);

          // CRITICAL: Consider trade closed if it has ANY of these indicators:
          // 1. Has explicit close indicators (closeReason, status, closeTime, exitTime), OR
          // 2. Has realizedPnl (even if 0 - break-even trades are valid closed trades), OR
          // 3. Has exitPrice (indicates trade was closed)
          const isClosed = t.closeReason ||
            t.status === 'CLOSED' ||
            t.status === 'FILLED' ||
            t.closeTime ||
            t.exitTime ||
            t.exitPrice ||
            hasRealizedPnl; // Include if has realizedPnl field (even if 0)

          // CRITICAL: If trade has no realizedPnl AND no close indicators, skip it
          // But be more lenient - if it has closeTime or exitTime, include it
          if (!isClosed && !t.closeTime && !t.exitTime) {
            console.log(`⚠️ Trade ${t.symbol} filtered: no close indicators`, t);
            return false;
          }

          // Check if trade is within last 24 hours - try multiple timestamp fields
          const tradeTimestamp = Number(
            t.closeTime ||
            t.exitTime ||
            t.timestamp ||
            t.time ||
            t.closeTimestamp ||
            0
          );

          // CRITICAL: If timestamp is 0 or invalid, still include if trade has close indicators
          // This ensures trades aren't filtered out due to timestamp issues
          if (tradeTimestamp === 0 || !Number.isFinite(tradeTimestamp)) {
            // Include if it has close indicators (might be a timestamp data issue)
            if (isClosed) {
              console.warn(`⚠️ Trade ${t.symbol} has invalid timestamp but has close indicators, including:`, t);
              return true;
            }
            return false;
          }

          const isWithin24h = tradeTimestamp >= twentyFourHoursAgo;
          return isWithin24h;
        })
        .sort((a, b) => {
          // Sort by timestamp descending (most recent first)
          const aTime = Number(a.timestamp || a.time || a.closeTime || 0);
          const bTime = Number(b.timestamp || b.time || b.closeTime || 0);
          return bTime - aTime;
        });

      console.log(`📊 Trade Filtering Results:`, {
        allTradesCount: allTrades.length,
        closedTrades24hCount: closedTrades24h.length,
        twentyFourHoursAgo: new Date(twentyFourHoursAgo).toISOString(),
        now: new Date(now).toISOString(),
        sampleTrade: allTrades[0] ? {
          symbol: allTrades[0].symbol,
          timestamp: allTrades[0].timestamp,
          closeTime: allTrades[0].closeTime,
          time: allTrades[0].time,
          realizedPnl: allTrades[0].realizedPnl
        } : null
      });

      // If no 24h trades found, show all trades from today (fallback)
      let displayTrades = closedTrades24h;
      let periodLabel = `Last 24 Hours`;

      if (closedTrades24h.length === 0 && allTrades.length > 0) {
        // Show all trades from today as fallback
        const todayTrades = allTrades
          .filter(t => {
            const hasRealizedPnl = typeof t.realizedPnl === 'number' || typeof t.pnl === 'number';
            const isClosed = t.closeReason || t.status === 'CLOSED' || t.status === 'FILLED' || t.closeTime || t.exitTime;
            return hasRealizedPnl && isClosed;
          })
          .sort((a, b) => {
            const aTime = Number(a.closeTime || a.exitTime || a.timestamp || a.time || 0);
            const bTime = Number(b.closeTime || b.exitTime || b.timestamp || b.time || 0);
            return bTime - aTime;
          });

        if (todayTrades.length > 0) {
          displayTrades = todayTrades;
          periodLabel = `Today (All Closed Trades)`;
          console.log(`📊 Using ${todayTrades.length} trades from today as fallback`);
        }
      }

      // Calculate total PnL for trades
      const totalPnL = displayTrades.reduce((sum, t) => {
        const pnl = Number(t.realizedPnl || t.pnl || 0);
        return sum + (Number.isFinite(pnl) ? pnl : 0);
      }, 0);

      // Use profit24h from currentData if available and no trades found
      const finalPnL = displayTrades.length === 0 && currentData.profit24h !== 0
        ? currentData.profit24h
        : totalPnL;

      const eventData = {
        trades: displayTrades,
        count: displayTrades.length,
        pnl: finalPnL,
        profit24h: finalPnL, // Also include profit24h for compatibility
        period: displayTrades.length > 0
          ? `${periodLabel} - ${displayTrades.length} trades | Total P&L: ${finalPnL >= 0 ? '+' : ''}$${finalPnL.toFixed(2)}`
          : `Last 24 Hours - 0 trades | Total P&L: ${finalPnL >= 0 ? '+' : ''}$${finalPnL.toFixed(2)} (from account balance)`,
        fetchError: fetchError || null,
        note: displayTrades.length === 0 && currentData.profit24h !== 0
          ? 'Note: P&L shown is from account balance changes, not individual trades'
          : null
      };

      // CRITICAL: Log the event data to help debug if trades aren't showing
      console.log('📊 Dispatching pnl24h-request event:', {
        tradesCount: displayTrades.length,
        totalPnL: finalPnL,
        period: eventData.period,
        sampleTrade: displayTrades[0] || null
      });

      window.dispatchEvent(new CustomEvent('ui:details', {
        detail: {
          type: 'pnl24h-request',
          data: eventData,
          snapshot: eventData // Also include as snapshot for backward compatibility
        }
      }));
    } catch (error) {
      console.error('Failed to fetch 24h trades:', error);
      // Fallback to cached data
      const trades = Array.isArray(currentData.pnl24hTrades) ? currentData.pnl24hTrades : [];
      const now = Date.now();
      const twentyFourHoursAgo = now - (24 * 60 * 60 * 1000);

      // Filter cached trades to last 24 hours
      const trades24h = trades.filter(t => {
        const tradeTimestamp = Number(t.timestamp || t.time || 0);
        return tradeTimestamp >= twentyFourHoursAgo;
      }).sort((a, b) => {
        const aTime = Number(a.timestamp || a.time || 0);
        const bTime = Number(b.timestamp || b.time || 0);
        return bTime - aTime;
      });

      window.dispatchEvent(new CustomEvent('ui:details', {
        detail: {
          type: 'pnl24h-request',
          data: {
            trades: trades24h,
            count: trades24h.length,
            pnl: currentData.profit24h || 0,
            period: `Last 24 Hours - ${trades24h.length} trades`
          }
        }
      }));
    }
  }, [currentData, activeNetwork]);

  // Memoize click handlers to prevent recreation
  const handleBalanceClick = useCallback(() => {
    // Use details from unified balance endpoint if available
    const details = currentData.details || {};
    const currentBalance = currentData.accountBalance || 0;
    const profit24h = currentData.profit24h || 0;
    const amountInTrade = currentData.amountInTrade || 0;
    const amountInTradeNotional = currentData.amountInTradeNotional || 0;
    const availableBalance = currentBalance - amountInTrade;

    window.dispatchEvent(new CustomEvent('ui:details', {
      detail: {
        type: 'account-balance-request',
        snapshot: {
          accountBalance: currentBalance,
          tradeBalance: currentData.tradeBalance || availableBalance,
          amountInTrade: amountInTrade,
          amountInTradeNotional: amountInTradeNotional,
          availableBalance: availableBalance,
          profit24h: profit24h,
          // Use details from unified endpoint
          balance24hAgo: details.balance24hAgo || (currentBalance - profit24h),
          balanceChange24h: details.balanceChange24h || profit24h,
          balanceChangePercent24h: details.balanceChangePercent24h || 0,
          activePositionsCount: details.activePositionsCount || 0,
          network: details.network || (activeNetwork === 'testnet' ? 'TESTNET' : 'MAINNET')
        }
      }
    }));
  }, [currentData, activeNetwork]);

  const handleTradeBalanceClick = useCallback(() => {
    const amountInTrade = currentData.amountInTrade || 0;
    const amountInTradeNotional = currentData.amountInTradeNotional || 0;
    const accountBalance = currentData.accountBalance || 0;
    const availableBalance = accountBalance - amountInTrade;
    const details = currentData.details || {};

    // Calculate leverage ratio
    const leverageRatio = amountInTradeNotional > 0 && amountInTrade > 0
      ? (amountInTradeNotional / amountInTrade).toFixed(1)
      : '1.0';

    // Calculate percentage of account in trade
    const percentageInTrade = accountBalance > 0
      ? ((amountInTrade / accountBalance) * 100).toFixed(1)
      : '0.0';

    window.dispatchEvent(new CustomEvent('ui:details', {
      detail: {
        type: 'trade-balance-request',
        snapshot: {
          accountBalance: accountBalance,
          amountInTrade: amountInTrade,
          amountInTradeNotional: amountInTradeNotional,
          availableBalance: availableBalance,
          activePositionsCount: details.activePositionsCount || 0,
          network: details.network || (activeNetwork === 'testnet' ? 'TESTNET' : 'MAINNET'),
          // Enhanced intrade balance details
          leverageRatio: leverageRatio,
          percentageInTrade: percentageInTrade,
          intradeBalanceDetails: {
            marginUsed: amountInTrade,
            leveragedValue: amountInTradeNotional,
            remainingBalance: availableBalance,
            riskPercentage: percentageInTrade + '%',
            effectiveLeverage: leverageRatio + 'x'
          }
        }
      }
    }));
  }, [currentData, activeNetwork]);

  return (
    <div className="w-full h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between mb-0.5 flex-shrink-0">
        <div className="flex items-center gap-2">
          <h3 className="text-hacker-green font-hacker font-bold text-2xs">💰 ACCOUNT</h3>
          {/* Data freshness indicator */}
          {dataLastUpdate && (
            <span
              className={`text-3xs font-hacker ${isDataFresh ? 'text-green-400' : 'text-yellow-400'}`}
              title={`Data updated ${dataAge ? Math.round(dataAge / 1000) : 0}s ago`}
            >
              {isDataFresh ? '●' : '○'}
            </span>
          )}
        </div>
        <button
          onClick={handleManualRefresh}
          disabled={isRefreshing}
          className={`px-2 py-1 text-xs font-hacker rounded border transition-colors ${isRefreshing
            ? 'border-gray-600 text-gray-600 cursor-not-allowed'
            : 'border-hacker-green text-hacker-green hover:bg-hacker-green hover:text-black cursor-pointer'
            }`}
          title="Force refresh account data"
        >
          {isRefreshing ? '🔄' : '↻'}
        </button>
      </div>

      {/* Metric Boxes */}
      <div className="flex-grow flex items-center justify-between gap-1 min-w-0">
        {/* TOTAL EQUITY (Wallet + In-Trade) */}
        <div
          className="bg-black/40 border border-hacker-green/30 rounded px-2 py-3 flex flex-col items-center justify-center cursor-pointer hover:bg-black/60 transition-colors flex-1 min-w-0 box-glow-sm"
          onClick={handleBalanceClick}
          title="Total Account Equity (Wallet Balance + Margin in Trades)"
        >
          <span className="text-xs text-gray-400 font-medium uppercase tracking-wider mb-1 whitespace-nowrap">Total Equity</span>
          <div className="flex items-center gap-1.5">
            <span className="text-3xl font-bold text-white tracking-tight">
              <TickerNumber
                value={currentData.totalBalance || (currentData.accountBalance + currentData.amountInTrade) || 0}
                formatFn={formatCurrency}
              />
            </span>
          </div>
        </div>

        {/* 24H P&L */}
        <div
          className="bg-black/40 border border-hacker-green/30 rounded px-2 py-3 flex flex-col items-center justify-center cursor-pointer hover:bg-black/60 transition-colors flex-1 min-w-0 box-glow-sm"
          onClick={handlePnL24hClick}
          title="24-Hour Realized Profit/Loss (Click to see trades)"
        >
          <span className="text-xs text-gray-400 font-medium uppercase tracking-wider mb-1 whitespace-nowrap font-mono">24h P&L</span>
          <span className={`text-3xl font-bold tracking-tight ${getPnLColor(currentData.profit24h)}`}>
            <TickerNumber
              value={currentData.profit24h || 0}
              formatFn={formatPnL}
            />
          </span>
        </div>

        {/* AT RISK (Margin In Trade) */}
        <div
          className="bg-black/40 border border-hacker-green/30 rounded px-2 py-3 flex flex-col items-center justify-center cursor-pointer hover:bg-black/60 transition-colors flex-1 min-w-0 box-glow-sm"
          onClick={handleTradeBalanceClick}
          title="Capital Currently in Positions (Margin)"
        >
          <span className="text-xs text-orange-300 font-medium uppercase tracking-wider mb-1 whitespace-nowrap">At Risk</span>
          <span className="text-3xl font-bold text-orange-400 tracking-tight">
            <TickerNumber
              value={currentData.amountInTrade || 0}
              formatFn={formatCurrency}
            />
          </span>
        </div>

        {/* AVAILABLE CASH (Wallet Balance) */}
        <div
          className="bg-black/40 border border-hacker-green/30 rounded px-2 py-3 flex flex-col items-center justify-center cursor-pointer hover:bg-black/60 transition-colors flex-1 min-w-0 box-glow-sm"
          title="Available Balance (Not in trades)"
        >
          <span className="text-xs text-blue-300 font-medium uppercase tracking-wider mb-1 whitespace-nowrap">Available</span>
          <span className="text-3xl font-medium text-blue-400 tracking-tight">
            <TickerNumber
              value={currentData.accountBalance || 0}
              formatFn={formatCurrency}
            />
          </span>
        </div>
      </div>
    </div>
  );
};

export default React.memo(AccountOverviewStrip);
