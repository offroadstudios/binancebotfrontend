import React, { useEffect, useMemo, useState, useCallback } from 'react';
import dataStream from '../../services/dataStream.js';
import { useNetwork } from '../../contexts/NetworkContext.jsx';
import { useWebSocket } from '../../contexts/WebSocketContext.jsx';
import { detectNetworkFromPayload } from '../../utils/networkUtils.js';
import { getPositionStateService } from '../../services/positionStateService.js';
import TickerNumber from '../TickerNumber.jsx';

// Memoize helper function outside component to prevent recreation
const formatCurrency = (v) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(v||0));

const TradesStrip = () => {
  // CRITICAL: Log component mount to verify code is loaded
  console.log('🔄 TradesStrip component mounted/updated');
  
  const { activeNetwork } = useNetwork();
  const { socketService } = useWebSocket();
  
  // CRITICAL: Use PositionStateService (authoritative source for positions)
  const [positionService] = useState(() => getPositionStateService(socketService));
  const [positions, setPositions] = useState([]);
  
  const [isTrading, setIsTrading] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  // CRITICAL FIX: Initialize error state as null, not from localStorage
  const [error, setError] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  
  // CRITICAL: Trade limit input - persist in localStorage and sync with backend
  const [tradeLimit, setTradeLimit] = useState(() => {
    // Load from localStorage on mount
    const saved = localStorage.getItem('tradeLimit');
    return saved ? parseFloat(saved) || 0 : 0;
  });
  const [tradeLimitError, setTradeLimitError] = useState(null);

  // CRITICAL: Load budget from backend on mount
  useEffect(() => {
    const loadBudgetFromBackend = async () => {
      try {
        const response = await fetch('/api/trading/budget-status');
        if (response.ok) {
          const data = await response.json();
          if (data.total && data.total > 0) {
            console.log(`💰 Loaded budget from backend: $${data.total}`);
            setTradeLimit(data.total);
            localStorage.setItem('tradeLimit', data.total.toString());
          }
        }
      } catch (error) {
        console.warn('⚠️ Could not load budget from backend:', error);
        // Continue with localStorage value
      }
    };
    loadBudgetFromBackend();
  }, []); // Only run on mount

  // CRITICAL: Sync budget to backend when it changes (with debounce)
  useEffect(() => {
    if (tradeLimit === null || tradeLimit === undefined) return;
    
    const syncBudget = async () => {
      try {
        const budgetToSend = tradeLimit > 0 ? tradeLimit : null;
        const response = await fetch('/api/trading/set-budget', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ budget: budgetToSend })
        });
        
        if (response.ok) {
          const result = await response.json();
          console.log(`✅ Budget synced to backend: $${result.budget || 'null (full balance)'}`);
        } else {
          console.warn('⚠️ Failed to sync budget to backend');
        }
      } catch (error) {
        console.warn('⚠️ Error syncing budget to backend:', error);
      }
    };

    // Debounce: Wait 1 second after user stops typing
    const timeoutId = setTimeout(syncBudget, 1000);
    return () => clearTimeout(timeoutId);
  }, [tradeLimit]);
  
  // CRITICAL: Option to bypass validation and use full balance
  const [bypassValidation, setBypassValidation] = useState(() => {
    const saved = localStorage.getItem('bypassTradeLimitValidation');
    return saved === 'true';
  });
  
  // Store account data separately for each network (NOT positions - positions come from PositionStateService)
  const [networkData, setNetworkData] = useState({
    mainnet: {
      totalTrades: 0,
      totalTrades24h: 0,
      accountBalance: 0,
      amountInTrade: 0,
      amountInTradeNotional: 0,
      sessionTrades: [],
      sessionTradesRaw: [],
      pnl24hTrades: [],
      profit24h: 0
    },
    testnet: {
      totalTrades: 0,
      totalTrades24h: 0,
      accountBalance: 0,
      amountInTrade: 0,
      amountInTradeNotional: 0,
      sessionTrades: [],
      sessionTradesRaw: [],
      pnl24hTrades: [],
      profit24h: 0
    },
  });
  
  // Track previous totalTrades to detect meaningful changes
  const prevTotalTradesRef = React.useRef({});
  
  // Get current network's data
  // CRITICAL: Ensure we always get the correct network's data
  const currentData = useMemo(() => {
    const data = networkData[activeNetwork] || networkData.mainnet;
    const prevTotalTrades = prevTotalTradesRef.current[activeNetwork] ?? 0;
    const currentTotalTrades = data.totalTrades || 0;
    
    // CRITICAL: Only log when totalTrades changes meaningfully (not initial 0, or when it actually changes)
    // This prevents confusing logs showing 0 then 6 - only log when there's a real change
    if (currentTotalTrades !== prevTotalTrades && (currentTotalTrades > 0 || prevTotalTrades > 0)) {
      console.log(`🔍 TradesStrip currentData memo:`, {
        activeNetwork,
        accountBalance: data.accountBalance,
        tradeBalance: data.tradeBalance,
        totalTrades: data.totalTrades,
        previousTotalTrades: prevTotalTrades,
        networkDataKeys: Object.keys(networkData),
        testnetBalance: networkData.testnet?.accountBalance,
        mainnetBalance: networkData.mainnet?.accountBalance
      });
    }
    
    // Always update the ref to track the current value
    prevTotalTradesRef.current[activeNetwork] = currentTotalTrades;
    
    return data;
  }, [networkData, activeNetwork]);
  
  // Update data for specific network - only update if values actually changed
  const updateNetworkData = useCallback((network, data) => {
    setNetworkData(prev => {
      const current = prev[network] || {};
      const newData = { ...current, ...data };
      
      // Simple comparison - only update if key values changed
      const hasChanged = Object.keys(data).some(key => {
        const oldVal = current[key];
        const newVal = data[key];
        // For arrays, check length and first element
        if (Array.isArray(oldVal) && Array.isArray(newVal)) {
          return oldVal.length !== newVal.length || 
                 (oldVal.length > 0 && oldVal[0] !== newVal[0]);
        }
        return oldVal !== newVal;
      });
      
      if (!hasChanged) {
        return prev; // Return previous state to prevent re-render
      }
      
      return {
        ...prev,
        [network]: newData,
      };
    });
  }, []);

  // CRITICAL: Initialize PositionStateService and subscribe to position updates
  useEffect(() => {
    const networkParam = activeNetwork === 'testnet' ? 'TESTNET' : 'MAINNET';
    
    // Initialize position service
    positionService.initialize(networkParam).catch(err => {
      console.error('❌ Failed to initialize PositionStateService:', err);
    });
    
    // Subscribe to position updates
    const unsubscribe = positionService.subscribe((updatedPositions) => {
      setPositions(updatedPositions);
    });
    
    return () => {
      unsubscribe();
    };
  }, [activeNetwork, positionService]);
  
  // CRITICAL: Update position service when network changes
  useEffect(() => {
    const networkParam = activeNetwork === 'testnet' ? 'TESTNET' : 'MAINNET';
    positionService.setNetwork(networkParam).catch(err => {
      console.error('❌ Failed to update PositionStateService network:', err);
    });
  }, [activeNetwork, positionService]);

  // CRITICAL: Keep account data from WebSocket (balance, trades, etc.) but positions from PositionStateService
  useEffect(() => {
    // CRITICAL: Track last WebSocket update time to detect if WebSocket stops sending updates
    let lastWebSocketUpdate = Date.now();
    
    // REMOVED: onPositionDelta - positions now come from PositionStateService via position-delta events
    // PositionStateService handles all position updates automatically
    
    const onStatus = (data) => {
      // Use consistent network detection
      const net = detectNetworkFromPayload(data, activeNetwork);
      
      const t = data?.trades || data || {};
      
      // CRITICAL: Do NOT update positions here - they come from PositionStateService
      setNetworkData(prev => {
        const existing = prev[net] || {};
        return {
          ...prev,
          [net]: {
            ...existing,
            // CRITICAL: Positions come from PositionStateService, not from WebSocket events
            totalTrades: t.totalTrades || existing.totalTrades || 0,
            totalTrades24h: t.totalTrades24h || existing.totalTrades24h || 0,
          },
        };
      });
      
      if (typeof data?.isTrading === 'boolean') setIsTrading(!!data.isTrading);
      lastWebSocketUpdate = Date.now();
    };
    
    const onStatusRoot = (payload) => {
      if (typeof payload?.isTrading === 'boolean') setIsTrading(!!payload.isTrading);
      lastWebSocketUpdate = Date.now();
    };
    
    const onTradingUpdate = (payload) => {
      try {
        // Use consistent network detection
        const net = detectNetworkFromPayload(payload, activeNetwork);
        
        setNetworkData(prev => {
          // CRITICAL: Preserve ALL existing data, don't initialize with zeros
          const current = prev[net] || {
            // REMOVED: activePositions - positions come from PositionStateService
            totalTrades: prev[net]?.totalTrades || 0, // Preserve from previous if exists
            totalTrades24h: prev[net]?.totalTrades24h || 0,
            currentPnL: prev[net]?.currentPnL || 0,
            accountBalance: prev[net]?.accountBalance || 0,
            amountInTrade: prev[net]?.amountInTrade || 0,
            amountInTradeNotional: prev[net]?.amountInTradeNotional || 0,
            sessionTrades: prev[net]?.sessionTrades || [],
            sessionTradesRaw: prev[net]?.sessionTradesRaw || [],
            pnl24hTrades: prev[net]?.pnl24hTrades || [],
            profit24h: prev[net]?.profit24h || 0
          };
          
          // REMOVED: positionOpened/positionClosed handling - positions come from PositionStateService
          if (payload?.type === 'tradeExecuted') {
            // FIXED: Don't increment - fetch fresh data from server instead
            // This ensures we always use the correct server value, not an incremented value
            // The periodic fetch will update the count correctly
            console.debug(`📊 Trade executed event received - will fetch fresh count from server`);
            // Don't update here - let the periodic fetch handle it
            // CRITICAL: Return prev to preserve all existing data
            return prev;
          }
          // CRITICAL: Always return prev to preserve existing data
          return prev;
        });
        lastWebSocketUpdate = Date.now();
      } catch {}
    };
    
    // CRITICAL: Listen to account updates - Priority: Binance WebSocket > Server accountUpdate (fallback)
    // Binance WebSocket provides real-time balance updates, server accountUpdate provides processed data
    const onAccountUpdate = (data) => {
      // Use consistent network detection
      const net = detectNetworkFromPayload(data, activeNetwork);
      
      // CRITICAL: Update ALL data from accountUpdate events (WebSocket only, no REST API)
      // Priority: Binance WebSocket (binanceAccountUpdate) > Server accountUpdate (fallback)
      // This ensures real-time updates without polling and prevents IP bans
      setNetworkData(prev => {
        const existing = prev[net] || {
          // REMOVED: activePositions - positions come from PositionStateService
          totalTrades: 0,
          totalTrades24h: 0,
          currentPnL: 0,
          accountBalance: 0,
          amountInTrade: 0,
          amountInTradeNotional: 0,
          sessionTrades: [],
          sessionTradesRaw: [],
          pnl24hTrades: [],
          profit24h: 0
        };
        
        const updates = {};
        
        // REMOVED: PnL update - PnL comes from PositionStateService (server-computed)
        
        // CRITICAL: Update totalTrades from WebSocket (session trades count from backend)
        if (typeof data?.totalTrades === 'number') {
          // Prevent flickering by only updating if new value is higher or existing is 0
          const existingTotalTrades = existing.totalTrades || 0;
          if (data.totalTrades >= existingTotalTrades || existingTotalTrades === 0) {
            updates.totalTrades = data.totalTrades;
            updates.todaysTrades = data.totalTrades; // Also update todaysTrades
          } else {
            // Don't update if it would decrease (prevents flickering)
            console.debug(`📊 WebSocket: Preventing flicker: new=${data.totalTrades}, keeping existing=${existingTotalTrades}`);
          }
        }
        
        // CRITICAL: Update accountBalance for trade limit validation
        if (typeof data?.accountBalance === 'number' && data.accountBalance > 0) {
          updates.accountBalance = data.accountBalance;
        } else if (typeof data?.tradeBalance === 'number' && data.tradeBalance > 0) {
          // Fallback: Use tradeBalance if accountBalance is not available
          updates.accountBalance = data.tradeBalance;
        }
        
        // REMOVED: Position updates from accountUpdate - positions come from PositionStateService
        
        // CRITICAL: Update all other fields from WebSocket
        if (typeof data?.amountInTrade === 'number') {
          updates.amountInTrade = data.amountInTrade;
        }
        if (typeof data?.amountInTradeNotional === 'number') {
          updates.amountInTradeNotional = data.amountInTradeNotional;
        }
        if (typeof data?.profit24h === 'number') {
          updates.profit24h = data.profit24h;
        }
        if (Array.isArray(data?.sessionTrades)) {
          updates.sessionTrades = data.sessionTrades;
          updates.sessionTradesRaw = data.sessionTrades; // Use same array for raw
        }
        if (Array.isArray(data?.pnl24hTrades)) {
          updates.pnl24hTrades = data.pnl24hTrades;
        } else if (Array.isArray(data?.recentTrades24h)) {
          updates.pnl24hTrades = data.recentTrades24h;
        }
        if (typeof data?.totalTrades24h === 'number') {
          updates.totalTrades24h = data.totalTrades24h;
        }
        
        // CRITICAL: Debug logging to diagnose balance update issues
        if (updates.accountBalance) {
          console.log(`💰 TradesStrip: Updated from WebSocket for ${net}:`, {
            accountBalance: updates.accountBalance,
            totalTrades: updates.totalTrades,
            amountInTrade: updates.amountInTrade,
            profit24h: updates.profit24h,
            network: net,
            activeNetwork
          });
        }
        
        if (Object.keys(updates).length > 0) {
          return {
            ...prev,
            [net]: {
              ...existing, // Preserve all existing fields first
              ...updates, // Then apply only the updates (overwrites only the fields in updates)
            },
          };
        }
        
        return prev; // No updates, return unchanged
      });
      
      lastWebSocketUpdate = Date.now();
    };
    
    // Listen for connection status
    const onConnection = (data) => {
      setIsConnected(data.connected || false);
      if (!data.connected) {
        setError('Connection lost. Please check your network connection.');
      } else {
        setError(null);
      }
    };
    
    // Listen for error events
    const onError = (errorData) => {
      console.error('Trading error received:', errorData);
      const errorMessage = errorData?.message || errorData?.type || 'An error occurred';
      setError(errorMessage);
      // Clear error after 5 seconds
      setTimeout(() => setError(null), 5000);
    };
    
    // REMOVED: positionDelta subscription - positions come from PositionStateService
    const u1 = dataStream.subscribe('trades', onStatus);
    const u0 = dataStream.subscribe('status', onStatusRoot);
    const u2 = dataStream.subscribe('tradingUpdate', onTradingUpdate);
    const u3 = dataStream.subscribe('trading', (e) => {
      if (e?.event === 'started') {
        setIsTrading(true);
        setError(null); // Clear any previous errors
      }
      if (e?.event === 'stopped') {
        setIsTrading(false);
        setError(null); // Clear any previous errors
      }
    });
    const u4 = dataStream.subscribe('account', onAccountUpdate);
    const u5 = dataStream.subscribe('connection', onConnection);
    const u6 = dataStream.subscribe('error', onError);
    
    const latest = dataStream.getLatest('trades');
    if (latest) onStatus(latest);
    const statusLatest = dataStream.getLatest('status');
    if (statusLatest && typeof statusLatest.isTrading === 'boolean') setIsTrading(!!statusLatest.isTrading);
    const accountLatest = dataStream.getLatest('account');
    if (accountLatest) {
      const net = detectNetworkFromPayload(accountLatest, activeNetwork);
      
      setNetworkData(prev => {
        const existing = prev[net] || {
          // REMOVED: activePositions - positions come from PositionStateService
          totalTrades: 0,
          totalTrades24h: 0,
          currentPnL: 0,
          accountBalance: 0,
          amountInTrade: 0,
          amountInTradeNotional: 0,
          sessionTrades: [],
          sessionTradesRaw: [],
          pnl24hTrades: [],
          profit24h: 0
        };
        
        const updates = {};
        
        // REMOVED: PnL update - PnL comes from PositionStateService (server-computed)
        
        if (typeof accountLatest?.totalTrades === 'number') {
          // CRITICAL FIX: Prevent flickering by only updating if new value is higher or existing is 0
          const existingTotalTrades = existing.totalTrades || 0;
          if (accountLatest.totalTrades >= existingTotalTrades || existingTotalTrades === 0) {
            updates.totalTrades = accountLatest.totalTrades;
            updates.todaysTrades = accountLatest.totalTrades;
          } else {
            // Don't update if it would decrease (prevents flickering)
            console.debug(`📊 Latest: Preventing flicker: new=${accountLatest.totalTrades}, keeping existing=${existingTotalTrades}`);
          }
        }
        // CRITICAL: Update accountBalance for trade limit validation
        if (typeof accountLatest?.accountBalance === 'number' && accountLatest.accountBalance > 0) {
          updates.accountBalance = accountLatest.accountBalance;
        } else if (typeof accountLatest?.tradeBalance === 'number' && accountLatest.tradeBalance > 0) {
          // Fallback: Use tradeBalance if accountBalance is not available
          updates.accountBalance = accountLatest.tradeBalance;
        }
        
        // CRITICAL: Update all other fields from latest WebSocket data
        if (typeof accountLatest?.amountInTrade === 'number') {
          updates.amountInTrade = accountLatest.amountInTrade;
        }
        if (typeof accountLatest?.amountInTradeNotional === 'number') {
          updates.amountInTradeNotional = accountLatest.amountInTradeNotional;
        }
        if (typeof accountLatest?.profit24h === 'number') {
          updates.profit24h = accountLatest.profit24h;
        }
        if (Array.isArray(accountLatest?.sessionTrades)) {
          updates.sessionTrades = accountLatest.sessionTrades;
          updates.sessionTradesRaw = accountLatest.sessionTrades;
        }
        if (Array.isArray(accountLatest?.pnl24hTrades)) {
          updates.pnl24hTrades = accountLatest.pnl24hTrades;
        } else if (Array.isArray(accountLatest?.recentTrades24h)) {
          updates.pnl24hTrades = accountLatest.recentTrades24h;
        }
        if (typeof accountLatest?.totalTrades24h === 'number') {
          updates.totalTrades24h = accountLatest.totalTrades24h;
        }
        
        // CRITICAL: Debug logging to diagnose balance update issues
        if (updates.accountBalance) {
          console.log(`💰 TradesStrip: Updated from latest WebSocket for ${net}:`, {
            accountBalance: updates.accountBalance,
            totalTrades: updates.totalTrades,
            amountInTrade: updates.amountInTrade,
            profit24h: updates.profit24h,
            network: net,
            activeNetwork
          });
        }
        
        if (Object.keys(updates).length > 0) {
          return {
            ...prev,
            [net]: {
              ...existing, // Preserve all existing fields first
              ...updates, // Then apply only the updates (overwrites only the fields in updates)
            },
          };
        }
        
        return prev; // No updates, return unchanged
      });
    }
    
    // Check initial connection status
    const connectionStatus = dataStream.getLatest('connection');
    if (connectionStatus) {
      setIsConnected(connectionStatus.connected || false);
    }
    
    return () => { 
      try { 
        u1(); 
        u0(); 
        u2(); 
        u3(); 
        u4(); 
        u5(); 
        u6(); 
      } catch {} 
    };
  }, [activeNetwork]);

  const counts = useMemo(() => {
    // CRITICAL: Use positions from PositionStateService (authoritative source)
    // CRITICAL FIX: Match the filter used in click handlers - include positions without status or with status='open'
    const active = positions.filter(p => p.status === 'open' || p.status === undefined);
    // CRITICAL FIX: Use session trades count (all trades since start button pressed)
    // Session trades are the source of truth for current run trades
    // ALWAYS prioritize session trades count over server totalTrades value
    const sessionTrades = Array.isArray(currentData.sessionTrades) ? currentData.sessionTrades : [];
    const sessionTradesCount = sessionTrades.length;
    const serverTotalTrades = currentData.totalTrades || currentData.todaysTrades || currentData.totalTrades24h || 0;
    
    // CRITICAL: Session trades count is ALWAYS used when available (even if server says 200)
    // This ensures we show ALL trades since start, not a capped server value
    const historyCount = sessionTradesCount > 0 ? sessionTradesCount : serverTotalTrades;
    
    // Debug logging to help diagnose the 200 issue
    if (serverTotalTrades === 200 && sessionTradesCount > 0 && sessionTradesCount !== 200) {
      console.log(`📊 FIXED: Using session trades count (${sessionTradesCount}) instead of server value (200)`);
    } else if (serverTotalTrades === 200 && sessionTradesCount === 0) {
      console.warn(`⚠️ Server returned 200 but no session trades available. Session trades array:`, sessionTrades);
    }
    
    // CRITICAL: PnL is computed server-side - just sum it from positions (no calculation)
    const currentPnL = active.reduce((sum, pos) => {
      const pnl = Number(pos.pnl || 0); // PnL already computed server-side
      return sum + (Number.isFinite(pnl) ? pnl : 0);
    }, 0);
    
    // Debug logging to verify counts are being calculated correctly
    if (active.length > 0 || currentPnL !== 0) {
      console.log(`📊 TradesStrip counts: positions=${active.length}, trades=${historyCount}, currentPnL=$${currentPnL.toFixed(2)}`);
      if (active.length > 0) {
        console.log(`   Active positions:`, active.map(p => ({ symbol: p.symbol, pnl: p.pnl, status: p.status })));
      }
    }
    
    // Log for debugging if count seems wrong (stuck at low value)
    if (historyCount > 0 && historyCount < 5) {
      console.warn(`⚠️ Dashboard: Trade count is ${historyCount} (from server: ${currentData.totalTrades || currentData.todaysTrades || 'N/A'}) - should update from server every 3s`);
      console.warn(`   Current data:`, { totalTrades: currentData.totalTrades, todaysTrades: currentData.todaysTrades });
    }
    
    return {
      positions: active.length,
      trades: historyCount,
      currentPnL: currentPnL, // CRITICAL: Sum of server-computed PnL, no calculation
    };
  }, [positions, currentData]);

  const emitDetails = useCallback((type) => {
    // CRITICAL: Use positions from PositionStateService with ALL enriched data
    const active = positions.filter(p => p.status === 'open' || p.status === undefined);
    const currentPnL = active.reduce((sum, pos) => sum + (Number(pos.pnl || 0)), 0);
    
    // CRITICAL: Format positions with all required fields for details panel
    const formattedPositions = active.map(pos => {
      // CRITICAL: Use backend-calculated values (from PositionStateManager)
      // All calculations happen on backend - frontend just displays
      const quantity = pos.quantity || pos.size || 0;
      const entryPrice = pos.entryPrice || 0;
      const notional = pos.notional || (quantity * entryPrice);
      // CRITICAL: Use leverage directly from backend (from PositionStateManager/Binance)
      const leverage = Number(pos.leverage || pos.l || 0);
      // CRITICAL: Use margin directly from backend (from PositionStateManager/Binance)
      const margin = Number(pos.margin || pos.initialMargin || 0);
      const initialMargin = margin;
      
      // CRITICAL: Calculate percentage PnL for display
      const pnl = Number(pos.pnl || 0);
      const pnlPercent = margin > 0 ? (pnl / margin) * 100 : 0;
      
      return {
        symbol: pos.symbol,
        side: pos.side,
        quantity: quantity,
        entryPrice: entryPrice,
        currentPrice: pos.markPrice,
        markPrice: pos.markPrice,
        pnl: pnl,
        pnlPercent: pnlPercent, // CRITICAL: Include percentage PnL for display
        leverage: leverage,
        margin: margin,
        initialMargin: initialMargin, // CRITICAL: Include initialMargin for details panel
        notional: notional,
        liquidationPrice: pos.liquidationPrice,
        // CRITICAL: Include stop loss, take profit, and position helper info
        stopLoss: pos.stopLoss,
        takeProfit: pos.takeProfit,
        stopLossPrice: pos.stopLossPrice,
        takeProfitPrice: pos.takeProfitPrice,
        hasPositionHelper: pos.hasPositionHelper,
        positionHelperActive: pos.positionHelperActive,
        positionHelperObserving: pos.positionHelperObserving,
        status: pos.status || 'open',
        updatedAt: pos.updatedAt,
        network: pos.network
      };
    });
    
    window.dispatchEvent(new CustomEvent('ui:details', {
      detail: {
        type,
        snapshot: {
          active: formattedPositions,
          currentPnL: currentPnL,
          profit24h: currentData.profit24h || 0,
          amountInTrade: currentData.amountInTrade || 0,
          amountInTradeNotional: currentData.amountInTradeNotional || 0,
          positions: formattedPositions,
          count: formattedPositions.length
        }
      }
    }));
  }, [positions, currentData]);

  const handleTotalTradesClick = useCallback(async () => {
    console.log('🔍 Total Trades clicked - currentData:', {
      sessionTrades: currentData.sessionTrades?.length || 0,
      sessionTradesRaw: currentData.sessionTradesRaw?.length || 0,
      totalTrades: currentData.totalTrades
    });
    
    const sessionTrades = Array.isArray(currentData.sessionTrades) ? currentData.sessionTrades : [];
    const sessionTradesRaw = Array.isArray(currentData.sessionTradesRaw) ? currentData.sessionTradesRaw : [];

    // CRITICAL FIX: Show ALL session trades, not just closed ones
    // The totalTrades count includes all trades, so we should show all trades
    // Filter to show trades that have meaningful data (have symbol and timestamp)
    const validSessionTrades = sessionTrades.filter(tr => {
      return tr && (tr.symbol || tr.raw?.session?.symbol) && (tr.timestamp || tr.raw?.session?.timestamp);
    });

    console.log('🔍 Total Trades click - session trades:', {
      total: sessionTrades.length,
      valid: validSessionTrades.length,
      raw: sessionTradesRaw.length,
      totalTrades: currentData.totalTrades
    });

    // CRITICAL: Always try to show session trades first (even if empty, to show correct view)
    // If sessionTrades exists but is empty, still show it with proper message
    // Only fall back to API if sessionTrades is completely missing
    if (Array.isArray(sessionTrades)) {
      // Show session trades (even if empty array)
      if (validSessionTrades.length > 0 || sessionTrades.length === 0) {
        // Format session trades for display
        const formattedSessionTrades = validSessionTrades.length > 0 ? validSessionTrades
          .filter(tr => tr && typeof tr === 'object') // Filter out null/undefined/invalid trades
          .map(tr => {
            try {
              const symbol = tr.symbol || tr.raw?.session?.symbol || 'UNKNOWN';
              const side = (tr.side || tr.raw?.session?.side || 'UNKNOWN').toUpperCase();
              const marginUSDT = Number(tr.marginUSDT || tr.raw?.session?.marginUSDT || 0);
              const totalPnL = Number(tr.totalPnL || tr.raw?.matched?.realizedPnl || 0);
              const percentagePnL = Number(tr.percentagePnL || tr.raw?.matched?.pnlPercent || (marginUSDT > 0 ? (totalPnL / marginUSDT) * 100 : 0));
              const timestamp = Number(tr.timestamp || tr.raw?.session?.timestamp || Date.now());
              const leverage = Number(tr.leverage || tr.raw?.session?.leverage || 1);
              const status = tr.status || (totalPnL !== 0 ? 'closed' : 'open');
              
              return {
                symbol,
                side,
                marginUSDT,
                totalPnL,
                percentagePnL,
                status,
                timestamp,
                leverage,
                raw: tr.raw || tr
              };
            } catch (mapError) {
              console.error('⚠️ Error formatting session trade:', mapError, tr);
              // Return a safe default trade object
              return {
                symbol: tr?.symbol || 'UNKNOWN',
                side: 'UNKNOWN',
                marginUSDT: 0,
                totalPnL: 0,
                percentagePnL: 0,
                status: 'open',
                timestamp: Date.now(),
                leverage: 1,
                raw: tr
              };
            }
          })
          .filter(t => t && t.symbol) // Filter out completely invalid trades
          .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)) : [];

        window.dispatchEvent(new CustomEvent('ui:details', {
          detail: {
            type: 'total-trades-request',
            snapshot: {
              trades: formattedSessionTrades,
              raw: sessionTradesRaw,
              count: formattedSessionTrades.length,
              period: formattedSessionTrades.length > 0 
                ? `Session Trades (Current Run) - ${formattedSessionTrades.length} trades`
                : `Session Trades (Current Run) - No trades yet`,
              isSessionTrades: true
            }
          }
        }));
        return;
      }
    }

    let formattedTrades = [];
    try {
      // Fetch trades from past 1 hour
      const response = await fetch(`/api/trades?period=hour&limit=1000&network=${activeNetwork}`);
      if (!response.ok) {
        throw new Error('Failed to fetch closed trades');
      }
      const data = await response.json();
      const allTrades = data.trades || [];

      formattedTrades = allTrades
        .filter(trade => trade && typeof trade === 'object') // Filter out null/undefined/invalid trades
        .map(trade => {
          try {
            const quantity = Math.abs(Number(trade.quantity || 0));
            const entryPrice = Number(trade.entryPrice || trade.price || 0);
            const leverage = Math.max(1, Number(trade.leverage || 1));
            const notional = quantity * entryPrice;
            const marginUSDT = notional > 0 && leverage > 0 ? notional / leverage : notional;
            const totalPnL = Number(trade.realizedPnl || trade.pnl || 0);
            const percentagePnL = marginUSDT > 0 ? (totalPnL / marginUSDT) * 100 : 0;
            return {
              symbol: trade.symbol || 'UNKNOWN',
              side: (trade.side || 'UNKNOWN').toUpperCase(),
              marginUSDT,
              totalPnL,
              percentagePnL,
              status: 'closed',
              timestamp: Number(trade.timestamp || trade.closeTime || trade.exitTime || Date.now()),
              leverage,
              raw: trade
            };
          } catch (mapError) {
            console.error('⚠️ Error formatting trade:', mapError, trade);
            // Return a safe default trade object
            return {
              symbol: trade?.symbol || 'UNKNOWN',
              side: 'UNKNOWN',
              marginUSDT: 0,
              totalPnL: 0,
              percentagePnL: 0,
              status: 'closed',
              timestamp: Date.now(),
              leverage: 1,
              raw: trade
            };
          }
        })
        .filter(t => t && t.symbol !== 'UNKNOWN' || t.totalPnL !== 0) // Filter out completely invalid trades
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    } catch (error) {
      console.error('Failed to fetch closed trades:', error);
      formattedTrades = [];
    }

    window.dispatchEvent(new CustomEvent('ui:details', {
      detail: {
        type: 'total-trades-request',
        snapshot: {
          trades: formattedTrades,
          count: formattedTrades.length,
          period: formattedTrades.length > 0
            ? `All Trades (Past 1 Hour) - ${formattedTrades.length} trades`
            : 'All Trades (Past 1 Hour)',
          showNetworks: true,
          isSessionTrades: false
        }
      }
    }));
  }, [currentData, activeNetwork]);

  const handlePnl24hClick = useCallback(async () => {
    // CRITICAL: Fetch closed trades from past 6 hours with validated Binance data
    try {
      const response = await fetch(`/api/trades?period=today&limit=1000&network=${activeNetwork}&_t=${Date.now()}`);
      if (response.ok) {
        const data = await response.json();
        const allTrades = Array.isArray(data.trades) ? data.trades : [];
        
        // Filter to past 6 hours and only closed trades with realized PnL
        const now = Date.now();
        const sixHoursAgo = now - (6 * 60 * 60 * 1000);
        
        const past6HoursTrades = allTrades
          .filter(t => {
            // CRITICAL: Filter out null/undefined/invalid trades first
            if (!t || typeof t !== 'object') return false;
            try {
              const tradeTime = Number(t.timestamp || t.time || t.closeTime || t.exitTime || 0);
              const hasRealizedPnl = typeof t.realizedPnl === 'number' || typeof t.pnl === 'number';
              return tradeTime >= sixHoursAgo && hasRealizedPnl;
            } catch (filterError) {
              console.error('⚠️ Error filtering trade:', filterError, t);
              return false;
            }
          })
          .sort((a, b) => {
            try {
              const aTime = Number(a.timestamp || a.time || a.closeTime || a.exitTime || 0);
              const bTime = Number(b.timestamp || b.time || b.closeTime || b.exitTime || 0);
              return bTime - aTime;
            } catch (sortError) {
              console.error('⚠️ Error sorting trades:', sortError);
              return 0;
            }
          });
        
        // Calculate total PnL with error handling
        const totalPnL = past6HoursTrades.reduce((sum, t) => {
          try {
            const pnl = Number(t.realizedPnl || t.pnl || 0);
            return sum + (Number.isFinite(pnl) ? pnl : 0);
          } catch (reduceError) {
            console.error('⚠️ Error calculating PnL for trade:', reduceError, t);
            return sum;
          }
        }, 0);
        
        window.dispatchEvent(new CustomEvent('ui:details', {
          detail: {
            type: 'pnl24h-request',
            snapshot: {
              trades: past6HoursTrades,
              count: past6HoursTrades.length,
              pnl: totalPnL,
              period: `Closed Trades (Past 6 Hours) - ${past6HoursTrades.length} trades`
            }
          }
        }));
      } else {
        // Fallback to cached data
        const trades = Array.isArray(currentData.pnl24hTrades) ? currentData.pnl24hTrades : [];
        window.dispatchEvent(new CustomEvent('ui:details', {
          detail: {
            type: 'pnl24h-request',
            snapshot: {
              trades,
              count: trades.length,
              pnl: currentData.profit24h || 0,
              period: 'Trades (Past 6 Hours)'
            }
          }
        }));
      }
    } catch (error) {
      console.error('Failed to fetch 6-hour trades:', error);
      // Fallback to cached data
      const trades = Array.isArray(currentData.pnl24hTrades) ? currentData.pnl24hTrades : [];
      window.dispatchEvent(new CustomEvent('ui:details', {
        detail: {
          type: 'pnl24h-request',
          snapshot: {
            trades,
            count: trades.length,
            pnl: currentData.profit24h || 0,
            period: 'Trades (Past 6 Hours)'
          }
        }
      }));
    }
  }, [currentData, activeNetwork]);

  // CRITICAL FIX: Clear error when balance updates and is valid
  // This prevents stale errors from persisting when balance is actually available
  useEffect(() => {
    const balance = currentData.accountBalance || networkData[activeNetwork]?.accountBalance || 0;
    console.log('🔍 Balance check useEffect:', { balance, error, tradeLimitError, activeNetwork });
    if (balance > 0 && (error || tradeLimitError)) {
      // Only clear if the error is about balance/trade limit
      if (error?.includes('wallet balance') || error?.includes('Trade limit') || error?.includes('PLEASE ENTER') || tradeLimitError) {
        console.log('🧹 Clearing stale error - balance is now available:', balance);
        setError(null);
        setTradeLimitError(null);
      }
    }
  }, [currentData.accountBalance, networkData[activeNetwork]?.accountBalance, activeNetwork, error, tradeLimitError]);

  // CRITICAL FIX: Clear error on mount and whenever balance becomes available
  useEffect(() => {
    const balance = currentData.accountBalance || networkData[activeNetwork]?.accountBalance || 0;
    console.log('🔍 Mount check - clearing errors if balance available:', { balance, error, tradeLimitError });
    // Always clear errors on mount if balance is available
    if (balance > 0) {
      console.log('🧹 Clearing error on mount - balance available:', balance);
      setError(null);
      setTradeLimitError(null);
    }
  }, []); // Only run on mount

  // CRITICAL FIX: Clear error whenever balance updates to a positive value
  useEffect(() => {
    const balance = currentData.accountBalance || networkData[activeNetwork]?.accountBalance || 0;
    console.log('🔍 Balance update check:', { balance, error, tradeLimitError, activeNetwork });
    if (balance > 0) {
      // Always clear errors when balance is positive
      if (error || tradeLimitError) {
        console.log('🧹 Auto-clearing error - balance is positive:', balance);
        setError(null);
        setTradeLimitError(null);
      }
    }
  }, [currentData.accountBalance, networkData[activeNetwork]?.accountBalance, activeNetwork]);

  const handleStart = useCallback(async () => {
    console.log('🚀 handleStart called', { isLoading, isTrading, tradeLimit });
    
    if (isLoading || isTrading) {
      console.log('⚠️ Early return: isLoading or isTrading');
      return;
    }
    
    // CRITICAL: Clear any previous errors before validation
    setError(null);
    setTradeLimitError(null);
    
    // Check connection status
    if (!dataStream.isConnected()) {
      console.log('⚠️ Not connected to server');
      setError('Not connected to server. Please wait for connection...');
      return;
    }
    
    console.log('✅ Starting validation - fetching balance from API...');
    
    // CRITICAL: Validate trade limit against wallet balance
    // CRITICAL FIX: Always fetch balance from API first (same as AccountOverviewStrip)
    // This ensures we get the most up-to-date balance, matching what's displayed in UI
    let walletBalance = 0;
    
    try {
      // CRITICAL: Fetch balance from API (same endpoint as AccountOverviewStrip)
      // CRITICAL: Use await to ensure we wait for the response
      const response = await fetch(`/api/status?network=${activeNetwork}&_t=${Date.now()}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        // CRITICAL FIX: Check all possible balance fields and use the highest value
        const possibleBalances = [
          data.accountBalance,
          data.tradeBalance,
          data.walletBalance,
          currentData.accountBalance,
          currentData.tradeBalance,
          networkData[activeNetwork]?.accountBalance,
          networkData[activeNetwork]?.tradeBalance
        ].filter(b => b != null && !isNaN(b) && b > 0);
        
        walletBalance = possibleBalances.length > 0 
          ? Math.max(...possibleBalances) 
          : (data.accountBalance || data.tradeBalance || data.walletBalance || 0);
        
        console.log(`💰 Fetched balance from API for validation:`, {
          activeNetwork,
          accountBalance: data.accountBalance,
          tradeBalance: data.tradeBalance,
          walletBalance: data.walletBalance,
          currentDataBalance: currentData.accountBalance,
          networkDataBalance: networkData[activeNetwork]?.accountBalance,
          possibleBalances,
          finalBalance: walletBalance,
          fullData: data
        });
        
        // Update state with fetched balance
        if (walletBalance > 0) {
          updateNetworkData(activeNetwork, {
            accountBalance: walletBalance,
            tradeBalance: data.tradeBalance || walletBalance
          });
        }
      } else {
        // Fallback: Use currentData balance if API fetch fails
        walletBalance = currentData.accountBalance || currentData.tradeBalance || 
                        networkData[activeNetwork]?.accountBalance || 
                        networkData[activeNetwork]?.tradeBalance || 0;
        console.warn(`⚠️ API fetch failed (status ${response.status}), using state balance:`, walletBalance);
      }
    } catch (error) {
      console.error('❌ Error fetching balance from API:', error);
      // Fallback: Use currentData balance if API fetch fails
      walletBalance = currentData.accountBalance || currentData.tradeBalance || 
                      networkData[activeNetwork]?.accountBalance || 
                      networkData[activeNetwork]?.tradeBalance || 0;
      console.warn(`⚠️ Using state balance as fallback:`, walletBalance);
    }
    
    // CRITICAL FIX: If API returned 0 but we have a balance in state, use state balance
    // This handles cases where API might be slow or return incorrect data
    if (walletBalance <= 0) {
      const stateBalance = currentData.accountBalance || currentData.tradeBalance || 
                          networkData[activeNetwork]?.accountBalance || 
                          networkData[activeNetwork]?.tradeBalance || 0;
      if (stateBalance > 0) {
        walletBalance = stateBalance;
        console.warn(`⚠️ API returned 0, but state has balance. Using state balance: $${walletBalance.toFixed(2)}`);
      }
    }
    
    // CRITICAL: Debug logging to diagnose balance issues
    console.log(`🔍 Trade limit validation BEFORE check:`, {
      activeNetwork,
      tradeLimit,
      walletBalance,
      bypassValidation,
      currentData: {
        accountBalance: currentData.accountBalance,
        tradeBalance: currentData.tradeBalance,
        totalTrades: currentData.totalTrades,
        currentPnL: currentData.currentPnL
      },
      networkData: {
        mainnet: networkData.mainnet?.accountBalance,
        testnet: networkData.testnet?.accountBalance
      }
    });
    
    // CRITICAL FIX: If bypass validation is enabled, skip all validation and use full balance
    if (bypassValidation) {
      console.log('✅ Bypass validation enabled - skipping validation, using full balance');
      // Clear any errors and continue
      setError(null);
      setTradeLimitError(null);
      // Set tradeLimit to null so backend uses full balance
      // Continue to send startTrading command below
    } else {
      // Normal validation path
      // CRITICAL FIX: If wallet balance is 0 or very low, automatically reset trade limit to 0
      // This prevents the error when balance is 0 but trade limit is set
      if (walletBalance <= 0 && tradeLimit > 0) {
        console.warn(`⚠️ Wallet balance is $${walletBalance.toFixed(2)}, resetting trade limit to 0`);
        setTradeLimit(0);
        localStorage.setItem('tradeLimit', '0');
        // Clear error and continue - trade limit of 0 means use full balance
      }
      
      // Check if wallet balance is 0 or negative
      if (walletBalance <= 0) {
        setError(`Cannot start trading: Wallet balance is $${walletBalance.toFixed(2)}. Please add funds to your account.`);
        return;
      }
      
      if (tradeLimit > 0 && tradeLimit > walletBalance) {
        setTradeLimitError(`Trade limit ($${tradeLimit.toFixed(2)}) exceeds wallet balance ($${walletBalance.toFixed(2)})`);
        setError(`Trade limit exceeds wallet balance. Please enter a value ≤ $${walletBalance.toFixed(2)}`);
        return;
      }
    }
    
    // Clear any previous errors
    setTradeLimitError(null);
    setError(null);
    setIsLoading(true);
    
    try {
      // CRITICAL: Send trade limit when starting trading
      // If bypassValidation is enabled, always send null (use full balance)
      // If tradeLimit is 0 or not set, backend will use full wallet balance
      const finalTradeLimit = bypassValidation ? null : (tradeLimit > 0 ? tradeLimit : null);
      console.log('📤 Sending startTrading command:', { tradeLimit: finalTradeLimit, bypassValidation });
      const sent = dataStream.send('startTrading', { tradeLimit: finalTradeLimit });
      if (!sent) {
        setError('Failed to send start command. Please check connection.');
        setIsLoading(false);
        return;
      }
      
      // Set a timeout to show error if no response received
      let timeoutCleared = false;
      const timeout = setTimeout(() => {
        if (!timeoutCleared) {
          setError('No response from server. Trading may not have started.');
        }
      }, 5000);
      
      // Clear timeout when trading starts
      const unsubscribe = dataStream.subscribe('trading', (e) => {
        if (e?.event === 'started') {
          timeoutCleared = true;
          clearTimeout(timeout);
          unsubscribe();
        }
      });
      
    } catch (err) {
      console.error('Error starting trading:', err);
      setError(`Failed to start trading: ${err.message || 'Unknown error'}`);
    } finally {
      setTimeout(() => setIsLoading(false), 1000);
    }
  }, [isLoading, isTrading, tradeLimit, bypassValidation, activeNetwork, currentData, networkData, updateNetworkData]);

  const handleStop = useCallback(async () => {
    if (isLoading || !isTrading) return;
    
    // Check connection status
    if (!dataStream.isConnected()) {
      setError('Not connected to server. Please wait for connection...');
      return;
    }
    
    setIsLoading(true);
    setError(null);
    
    try {
      const sent = dataStream.send('stopTrading');
      if (!sent) {
        setError('Failed to send stop command. Please check connection.');
      }
    } catch (err) {
      console.error('Error stopping trading:', err);
      setError(`Failed to stop trading: ${err.message || 'Unknown error'}`);
    } finally {
      setTimeout(() => setIsLoading(false), 1000);
    }
  }, [isLoading, isTrading, isConnected]);

  return (
    <div className="w-full h-full flex flex-col overflow-hidden">
      <div className="flex items-center justify-between mb-0.5 flex-shrink-0">
        <h3 className="text-hacker-green font-hacker font-bold text-2xs">💹 TRADES</h3>
        <div className="flex flex-col items-end gap-0.5">
          <div className="flex items-center gap-1.5">
            {/* CRITICAL: Trade limit input - larger and more visible */}
            <div className="flex items-center gap-1">
              <span className="text-hacker-green font-hacker text-2xs">$</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={tradeLimit || ''}
                onChange={(e) => {
                  const value = parseFloat(e.target.value) || 0;
                  setTradeLimit(value);
                  setTradeLimitError(null);
                  // CRITICAL: Persist to localStorage
                  localStorage.setItem('tradeLimit', value.toString());
                }}
                onBlur={() => {
                  // CRITICAL FIX: Don't set error on blur - only clear it
                  // The actual validation happens in handleStart with API call
                  // This prevents stale errors from persisting
                  console.log('🔍 Input blur - clearing tradeLimitError');
                  setTradeLimitError(null);
                }}
                disabled={isTrading || isLoading || bypassValidation}
                placeholder="0"
                className={`w-20 px-2 py-1 text-sm font-hacker border-2 rounded bg-black text-hacker-green border-hacker-green focus:outline-none focus:ring-2 focus:ring-hacker-green ${
                  isTrading || isLoading || bypassValidation ? 'opacity-50 cursor-not-allowed' : ''
                } ${tradeLimitError ? 'border-red-400' : ''}`}
                title={isTrading ? 'Cannot change trade limit while trading' : bypassValidation ? 'Bypass validation enabled - using full balance' : 'Enter max USDT to trade with (0 = use full balance)'}
              />
            </div>
            {/* CRITICAL: Bypass validation checkbox */}
            <div className="flex items-center gap-1">
              <input
                type="checkbox"
                id="bypassValidation"
                checked={bypassValidation}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setBypassValidation(checked);
                  localStorage.setItem('bypassTradeLimitValidation', checked.toString());
                  // Clear errors when toggling
                  if (checked) {
                    setError(null);
                    setTradeLimitError(null);
                    console.log('✅ Bypass validation enabled - will use full balance');
                  } else {
                    console.log('⚠️ Bypass validation disabled - validation will be enforced');
                  }
                }}
                disabled={isTrading || isLoading}
                className="w-4 h-4 rounded border-2 border-hacker-green bg-black text-hacker-green focus:ring-2 focus:ring-hacker-green cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                title={isTrading ? 'Cannot change while trading' : 'Bypass validation and use full balance'}
              />
              <label 
                htmlFor="bypassValidation" 
                className={`text-xs font-hacker cursor-pointer ${bypassValidation ? 'text-green-400' : 'text-hacker-green'} ${isTrading || isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                title="Bypass validation and use full balance"
              >
                Full
              </label>
            </div>
            <div className={`w-1.5 h-1.5 rounded-full ${isTrading ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
            <div className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-green-400' : 'bg-red-400'}`} title={isConnected ? 'Connected' : 'Disconnected'} />
          </div>
          {(error || tradeLimitError) && (
            <div className="text-red-400 text-2xs font-hacker max-w-full truncate" title={error || tradeLimitError}>
              ⚠️ {error || tradeLimitError}
            </div>
          )}
        </div>
      </div>
      <div className="flex-1 min-h-0 grid grid-cols-3 gap-2 overflow-hidden">
        <div className="border border-hacker-green rounded bg-black flex flex-col items-center justify-center box-glow cursor-pointer select-none overflow-hidden" onClick={() => emitDetails('active-trades-request')}>
          <div className="text-hacker-green font-hacker text-2xs">ACTIVE POSITIONS</div>
          <div className="overflow-hidden flex items-center justify-center max-w-full px-2">
            <TickerNumber 
              value={counts.positions} 
              className="font-hacker text-2xl md:text-3xl edgy-numbers"
              color="text-hacker-green"
            />
          </div>
        </div>
        <div className="border border-hacker-green rounded bg-black flex flex-col items-center justify-center box-glow cursor-pointer select-none overflow-hidden" onClick={handleTotalTradesClick}>
          <div className="text-hacker-green font-hacker text-2xs">TOTAL TRADES</div>
          <div className="overflow-hidden flex items-center justify-center max-w-full px-2">
            <TickerNumber 
              value={counts.trades} 
              className="font-hacker text-2xl md:text-3xl edgy-numbers"
              color="text-hacker-green"
            />
          </div>
        </div>
        <div className="border border-hacker-green rounded bg-black flex flex-col items-center justify-center box-glow cursor-pointer select-none overflow-hidden" onClick={() => {
          // CRITICAL: Show all open positions with PnL below the big ticker
          const active = positions.filter(p => p.status === 'open' || p.status === undefined);
          const currentPnL = active.reduce((sum, pos) => sum + (Number(pos.pnl || 0)), 0);
          const formattedPositions = active.map(pos => ({
            symbol: pos.symbol,
            side: pos.side,
            quantity: pos.quantity || pos.size,
            entryPrice: pos.entryPrice,
            currentPrice: pos.markPrice,
            markPrice: pos.markPrice,
            pnl: pos.pnl,
            leverage: pos.leverage || 1,
            margin: pos.margin,
            notional: pos.notional,
            stopLoss: pos.stopLoss,
            takeProfit: pos.takeProfit,
            hasPositionHelper: pos.hasPositionHelper,
            positionHelperActive: pos.positionHelperActive,
            status: pos.status || 'open'
          }));
          window.dispatchEvent(new CustomEvent('ui:details', { 
            detail: { 
              type: 'current-pnl-details', 
              snapshot: { 
                active: formattedPositions,
                positions: formattedPositions,
                currentPnL: currentPnL,
                count: formattedPositions.length
              } 
            } 
          }));
        }}>
          <div className="text-hacker-green font-hacker text-2xs">CURRENT P&L</div>
          <div className="overflow-hidden flex items-center justify-center max-w-full px-2">
            <TickerNumber 
              value={counts.currentPnL} 
              formatFn={formatCurrency}
              className={`font-hacker text-2xl md:text-3xl edgy-numbers ${(counts.currentPnL||0)>=0?'text-green-400':'text-red-400'}`}
              color={(counts.currentPnL||0)>=0?'text-green-400':'text-red-400'}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

// Wrap component with React.memo to prevent unnecessary re-renders
export default React.memo(TradesStrip);


