import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useNetwork } from '../../contexts/NetworkContext.jsx';
import dataStream from '../../services/dataStream.js';
import { detectNetworkFromPayload } from '../../utils/networkUtils.js';
import TickerNumber from '../TickerNumber.jsx';

// Memoize helper functions outside component to prevent recreation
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
    mainnet: { accountBalance: 0, amountInTrade: 0, amountInTradeNotional: 0, profit24h: 0, pnl24hTrades: [], sessionTrades: [] },
    testnet: { accountBalance: 0, amountInTrade: 0, amountInTradeNotional: 0, profit24h: 0, pnl24hTrades: [], sessionTrades: [] },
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
    // #region agent log
    fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'AccountOverviewStrip.jsx:51',message:'updateNetworkData called',data:{network,data},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    
    setNetworkData(prev => {
      const current = prev[network] || {};
      const newData = { ...current, ...data };

      // Only update if data actually changed (deep comparison)
      const isEqual = isAccountDataEqual(current, newData);
      
      // #region agent log
      fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'AccountOverviewStrip.jsx:60',message:'updateNetworkData comparison',data:{network,isEqual,current,newData},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
      // #endregion
      
      if (isEqual) {
        return prev; // Return previous state to prevent re-render
      }

      // #region agent log
      fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'AccountOverviewStrip.jsx:67',message:'updateNetworkData state updated',data:{network,newData},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
      // #endregion

      return {
        ...prev,
        [network]: newData,
      };
    });
  }, []);

  // Manual refresh function
  const handleManualRefresh = useCallback(() => {
    if (isRefreshing) return;

    setIsRefreshing(true);
    setLastRefresh(Date.now());

    // Force refresh account data
    if (dataStream.isConnected && dataStream.isConnected()) {
      dataStream.send('getStatus');
      dataStream.send('getMarketVolumeLists');
      dataStream.send('getMLAccuracyDetails');
      console.log('🔄 Manual refresh requested via WebSocket');
    } else {
      console.warn('⚠️ WebSocket not connected, cannot refresh');
    }

    // Reset refreshing state after 2 seconds
    setTimeout(() => setIsRefreshing(false), 2000);
  }, [isRefreshing]);

  // CRITICAL: Use unified /api/account/balance endpoint as single source of truth
  // Updated every 1 second from authoritative Binance WebSocket source
  useEffect(() => {
    let pollInterval = null;
    let isPolling = false;

    const fetchBalance = async () => {
      if (isPolling) return;
      isPolling = true;

      // #region agent log
      fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'AccountOverviewStrip.jsx:95',message:'fetchBalance started',data:{activeNetwork,isPolling},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
      // #endregion

      try {
        const networkParam = activeNetwork === 'testnet' ? 'TESTNET' : 'MAINNET';
        const url = `/api/account/balance?network=${networkParam}&_t=${Date.now()}`;
        
        // #region agent log
        fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'AccountOverviewStrip.jsx:101',message:'API call initiated',data:{url,networkParam},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
        // #endregion
        
        const response = await fetch(url);
        
        // #region agent log
        fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'AccountOverviewStrip.jsx:105',message:'API response received',data:{status:response.status,ok:response.ok,networkParam},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
        // #endregion
        
        if (!response.ok) {
          throw new Error(`Failed to fetch balance: ${response.status}`);
        }

        const data = await response.json();
        
        // #region agent log
        fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'AccountOverviewStrip.jsx:112',message:'API data parsed',data:{accountBalance:data?.accountBalance,amountInTrade:data?.amountInTrade,profit24h:data?.profit24h,hasDetails:!!data?.details,pnl24hTradesCount:data?.details?.pnl24hTrades?.length||0,timestamp:data?.timestamp,lastUpdate:data?.lastUpdate},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
        // #endregion
        
        // Console log for browser debugging
        console.log('📊 Account Balance API Response:', {
          network: networkParam,
          accountBalance: data?.accountBalance,
          amountInTrade: data?.amountInTrade,
          profit24h: data?.profit24h,
          timestamp: data?.timestamp,
          age: data?.timestamp ? Date.now() - data.timestamp : 'unknown'
        });
        
        // Use consistent network detection
        const net = activeNetwork === 'testnet' ? 'testnet' : 'mainnet';

        // Store data for this network - always update from unified endpoint
        const updateTimestamp = data?.timestamp || data?.lastUpdate || Date.now();
        const newData = {
          accountBalance: data?.accountBalance ?? 0,
          amountInTrade: data?.amountInTrade ?? 0,
          amountInTradeNotional: data?.amountInTradeNotional ?? 0,
          profit24h: data?.profit24h ?? 0,
          pnl24hTrades: data?.details?.pnl24hTrades ?? [],
          positions: [],
          // Store details for detail panel
          details: data?.details || {},
          lastUpdate: updateTimestamp, // Track when this data was updated
        };
        
        // #region agent log
        fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'AccountOverviewStrip.jsx:125',message:'Updating network data',data:{network:net,newData,updateTimestamp},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
        // #endregion
        
        // Update data freshness timestamp
        setDataLastUpdate(updateTimestamp);
        
        updateNetworkData(net, newData);
      } catch (error) {
        // #region agent log
        fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'AccountOverviewStrip.jsx:130',message:'fetchBalance error',data:{error:error.message,stack:error.stack?.substring(0,200)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
        // #endregion
        console.error('❌ Error fetching unified balance:', error);
      } finally {
        isPolling = false;
      }
    };

    // Initial fetch
    fetchBalance();

    // Poll every 1 second
    pollInterval = setInterval(fetchBalance, 1000);

    return () => {
      if (pollInterval) {
        clearInterval(pollInterval);
      }
    };
  }, [activeNetwork, updateNetworkData]); // Include updateNetworkData in dependencies

  const handlePnL24hClick = useCallback(async () => {
    // #region agent log
    fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'AccountOverviewStrip.jsx:143',message:'handlePnL24hClick triggered',data:{currentData:currentData},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
    // #endregion
    
    // CRITICAL: Fetch all closed trades from the last 24 hours with profitability and close reason
    try {
      const { activeNetwork } = await import('../../contexts/NetworkContext.jsx').then(m => ({ activeNetwork: m.useNetwork?.()?.activeNetwork || 'mainnet' })).catch(() => ({ activeNetwork: 'mainnet' }));
      const network = activeNetwork || 'mainnet';
      
      // #region agent log
      fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'AccountOverviewStrip.jsx:149',message:'Network determined',data:{network,activeNetwork},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
      // #endregion
      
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
        
        // #region agent log
        fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'AccountOverviewStrip.jsx:157',message:'Fetching pnl24h endpoint',data:{url:pnlUrl,networkParam},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
        // #endregion
        
        const pnlResponse = await fetch(pnlUrl);
        
        // #region agent log
        fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'AccountOverviewStrip.jsx:162',message:'pnl24h response received',data:{status:pnlResponse.status,ok:pnlResponse.ok},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
        // #endregion
        
        if (pnlResponse.ok) {
          const pnlData = await pnlResponse.json();
          
          // #region agent log
          fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'AccountOverviewStrip.jsx:167',message:'pnl24h data parsed',data:{tradesCount:pnlData.trades?.length||0,hasTrades:Array.isArray(pnlData.trades),pnl:pnlData.pnl},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
          // #endregion
          
          if (Array.isArray(pnlData.trades) && pnlData.trades.length > 0) {
            allTrades = pnlData.trades;
            console.log(`✅ Fetched ${allTrades.length} trades from /api/details/pnl24h`, {
              pnl: pnlData.pnl,
              tradesCount: allTrades.length,
              timestamp: pnlData.ts || pnlData.timestamp,
              firstTrade: allTrades[0]
            });
            
            // #region agent log
            fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'AccountOverviewStrip.jsx:172',message:'pnl24h trades loaded',data:{tradesCount:allTrades.length,firstTrade:allTrades[0]?.symbol||'none',pnl:pnlData.pnl},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
            // #endregion
          } else {
            console.warn('⚠️ /api/details/pnl24h returned no trades', {
              hasTrades: Array.isArray(pnlData.trades),
              tradesLength: pnlData.trades?.length || 0,
              pnl: pnlData.pnl
            });
          }
        }
      } catch (err) {
        // #region agent log
        fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'AccountOverviewStrip.jsx:177',message:'pnl24h fetch error',data:{error:err.message},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
        // #endregion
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
      const closedTrades24h = allTrades
        .filter(t => {
          // Only include trades with realized PnL (more lenient - if PnL exists, trade is likely closed)
          const hasRealizedPnl = typeof t.realizedPnl === 'number' || typeof t.pnl === 'number';
          const pnlValue = Number(t.realizedPnl || t.pnl || 0);
          
          // More lenient: Consider trade closed if:
          // 1. Has explicit close indicators, OR
          // 2. Has realizedPnl (which implies the trade was closed)
          const isClosed = t.closeReason || 
                          t.status === 'CLOSED' || 
                          t.status === 'FILLED' || 
                          t.closeTime || 
                          t.exitTime ||
                          (hasRealizedPnl && pnlValue !== 0); // If has PnL, it's likely closed
          
          if (!hasRealizedPnl) {
            console.log(`⚠️ Trade ${t.symbol} filtered: no realizedPnl`, t);
            return false;
          }
          
          if (!isClosed) {
            console.log(`⚠️ Trade ${t.symbol} filtered: not marked as closed`, t);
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
          
          // If timestamp is 0 or invalid, include it anyway (might be a data issue)
          if (tradeTimestamp === 0 || !Number.isFinite(tradeTimestamp)) {
            console.warn(`⚠️ Trade ${t.symbol} has invalid timestamp, including anyway:`, t);
            return true; // Include trades with invalid timestamps if they have PnL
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
      
      // #region agent log
      fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'AccountOverviewStrip.jsx:220',message:'Filtering trades',data:{allTradesCount:allTrades.length,closedTrades24hCount:closedTrades24h.length,twentyFourHoursAgo},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
      // #endregion
      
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
        // #region agent log
        fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'AccountOverviewStrip.jsx:228',message:'No 24h trades, using fallback',data:{allTradesCount:allTrades.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
        // #endregion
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
        period: displayTrades.length > 0 
          ? `${periodLabel} - ${displayTrades.length} trades | Total P&L: ${finalPnL >= 0 ? '+' : ''}$${finalPnL.toFixed(2)}`
          : `Last 24 Hours - 0 trades | Total P&L: ${finalPnL >= 0 ? '+' : ''}$${finalPnL.toFixed(2)} (from account balance)`,
        fetchError: fetchError || null,
        note: displayTrades.length === 0 && currentData.profit24h !== 0
          ? 'Note: P&L shown is from account balance changes, not individual trades'
          : null
      };
      
      // #region agent log
      fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'AccountOverviewStrip.jsx:252',message:'Dispatching ui:details event',data:{type:'pnl24h-request',eventData},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
      // #endregion
      
      window.dispatchEvent(new CustomEvent('ui:details', {
        detail: {
          type: 'pnl24h-request',
          data: eventData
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
  }, [currentData]);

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

  // #region agent log
  React.useEffect(() => {
    fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'AccountOverviewStrip.jsx:268',message:'AccountOverviewStrip render',data:{activeNetwork,accountBalance:currentData.accountBalance,amountInTrade:currentData.amountInTrade,profit24h:currentData.profit24h},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H'})}).catch(()=>{});
  });
  // #endregion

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
          className={`px-2 py-1 text-xs font-hacker rounded border transition-colors ${
            isRefreshing
              ? 'border-gray-600 text-gray-600 cursor-not-allowed'
              : 'border-hacker-green text-hacker-green hover:bg-hacker-green hover:text-black cursor-pointer'
          }`}
          title="Force refresh account data"
        >
          {isRefreshing ? '🔄' : '↻'}
        </button>
      </div>

      {/* 3 metric boxes - responsive layout */}
      <div className="flex-1 min-h-0 grid grid-cols-3 gap-2 md:gap-2 gap-3 overflow-hidden">
        <div
          className="border-2 border-hacker-green rounded-lg bg-black flex flex-col items-center justify-center box-glow-lg cursor-pointer select-none overflow-hidden p-3 md:p-2 active:scale-95 transition-transform"
          onClick={handleBalanceClick}
          title="View balance details - Total, Available, In Trade"
        >
          <div className="text-hacker-green font-hacker text-xs md:text-2xs mb-2 md:mb-1">BALANCE</div>
          <div className="overflow-hidden flex items-center justify-center max-w-full px-2">
            <TickerNumber 
              value={currentData.accountBalance} 
              formatFn={formatCurrency}
              className="font-hacker text-2xl md:text-3xl lg:text-4xl edgy-numbers"
              color="text-hacker-green"
            />
          </div>
        </div>
        <div
          className="border-2 border-hacker-green rounded-lg bg-black flex flex-col items-center justify-center box-glow-lg cursor-pointer select-none overflow-hidden p-3 md:p-2 active:scale-95 transition-transform"
          onClick={handleTradeBalanceClick}
          title="View trade details - Intrade Balance (actual capital at risk) and Notional (leveraged position value)"
        >
          <div className="text-hacker-green font-hacker text-xs md:text-2xs mb-2 md:mb-1">INTRADE BALANCE</div>
          <div className="overflow-hidden flex items-center justify-center max-w-full px-2">
            {/* Display intrade balance (actual capital at risk) */}
            <TickerNumber
              value={currentData.amountInTrade || 0}
              formatFn={formatCurrency}
              className="font-hacker text-xl md:text-2xl lg:text-3xl edgy-numbers"
              color="text-hacker-green"
            />
          </div>
          {/* Show notional value as smaller subtitle if available */}
          {currentData.amountInTradeNotional > 0 && (
            <div className="text-gray-400 font-hacker text-3xs md:text-4xs mt-1 opacity-75">
              Notional: {formatCurrency(currentData.amountInTradeNotional)}
            </div>
          )}
        </div>
        <div
          className="border-2 border-hacker-green rounded-lg bg-black flex flex-col items-center justify-center box-glow-lg cursor-pointer select-none overflow-hidden p-3 md:p-2 active:scale-95 transition-transform"
          onClick={handlePnL24hClick}
          title="View 24h P&L and trades"
        >
          <div className="text-hacker-green font-hacker text-xs md:text-2xs mb-2 md:mb-1">24H P&L</div>
          <div className="overflow-hidden flex items-center justify-center max-w-full px-2 w-full">
            <TickerNumber 
              value={currentData.profit24h} 
              formatFn={formatCurrency}
              className={`font-hacker text-2xl md:text-3xl lg:text-4xl edgy-numbers w-full ${getPnLColor(currentData.profit24h)}`}
              color={getPnLColor(currentData.profit24h)}
              style={{ minWidth: 0, maxWidth: '100%' }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

// Wrap component with React.memo to prevent unnecessary re-renders
export default React.memo(AccountOverviewStrip);


