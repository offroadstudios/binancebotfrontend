// DataStream service: single WebSocket, publishes real-time updates to listeners
// Usage:
//   DataStream.start();
//   const unsub = DataStream.subscribe('account', (data) => { ... });
//   DataStream.getLatest('account');

class DataStream {
  constructor() {
    this.listeners = new Map(); // type -> Set<fn>
    this.latest = new Map();    // type -> latest payload
    this.meta = new Map();      // type -> { ts, source }
    this.socket = null;
    this.started = false;
    this.heartbeatInterval = null;
    this.pendingSends = [];
  }

  emit(type, payload, source) {
    this.latest.set(type, payload);
    this.meta.set(type, { ts: Date.now(), source: source || 'unknown' });
    const set = this.listeners.get(type);
    if (!set) return;
    set.forEach(fn => {
      try { fn(payload); } catch (e) { console.error('[DataStream] listener error', e); }
    });
  }

  subscribe(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(fn);
    return () => {
      try { this.listeners.get(type)?.delete(fn); } catch {}
    };
  }

  getLatest(type) {
    return this.latest.get(type);
  }

  start() {
    if (this.started) return;
    this.started = true;
    
    // Import socket.io-client dynamically
    import('socket.io-client').then(({ io }) => {
      const isDev = !!(import.meta && import.meta.env && import.meta.env.DEV);
      const envUrl = (import.meta && import.meta.env && import.meta.env.VITE_BACKEND_URL) || '';
      const hostname = window.location.hostname || 'localhost';
      const port = window.location.port || '';
      
      // Detect if we're accessing via nginx (port 80 or no port) vs direct Vite dev server (port 5173)
      const isViaNginx = port === '80' || port === '' || (!isDev && port !== '5173');
      const isExternalIP = hostname === '20.205.111.80';

      let backendUrl;
      if (envUrl) {
        // Use environment variable if set (for remote server access)
        backendUrl = envUrl;
        console.log('🔌 Using VITE_BACKEND_URL:', envUrl);
      } else if (isExternalIP && isViaNginx) {
        // Special case: accessing external IP via nginx - ALWAYS use same origin
        backendUrl = undefined; // Same origin - nginx will proxy to backend
        console.log('🔌 Using same origin (external IP via nginx proxy)');
      } else if (isViaNginx) {
        // When accessing via nginx, use same origin since nginx proxies Socket.IO
        // This works for both /go path and root path
        backendUrl = undefined; // Same origin - nginx will proxy to backend
        console.log('🔌 Using same origin (nginx proxy) - will use current hostname');
      } else if (isDev) {
        // Use same origin in development - Vite proxy will handle routing to backend
        // This works regardless of how the frontend is accessed (localhost or external IP)
        backendUrl = undefined; // Same origin - let Vite proxy handle it
        console.log('🔌 Using same origin (Vite proxy to backend)');
      } else {
        backendUrl = undefined; // Same origin in prod
        console.log('🔌 Using same origin (production)');
      }
      // Configure Socket.IO for Vite proxy
      const socketConfig = {
        transports: ['polling'], // Use polling only - more reliable
        upgrade: false, // Disable websocket upgrade
        rememberUpgrade: false,
        reconnectionDelayMax: 5000,
        reconnectionAttempts: 3, // Fewer attempts
        timeout: 5000, // Shorter timeout
        forceNew: false,
        autoConnect: true,
      };

      // If backendUrl is undefined (same origin), Socket.IO will connect to current origin
      // Vite proxy will handle routing to backend
      if (backendUrl) {
        socketConfig.path = '/socket.io';
        this.socket = io(backendUrl, socketConfig);
      } else {
        socketConfig.path = '/socket.io';
        this.socket = io(socketConfig);
      }
      
      this.socket.on('connect', () => {
        console.log('🔌 Socket connected successfully');
        this.emit('connection', { connected: true });
        console.log('🔌 DataStream: Emitted connection event with connected=true');
        try {
          this.socket.emit('getStatus');
          this.socket.emit('getMarketVolumeLists');
          this.socket.emit('getMLAccuracyDetails');
          // Request log stats on connection
          this.socket.emit('getLogStats');
        } catch (err) {
          console.error('[DataStream] Error emitting initial events:', err);
        }
        
        // Listen to trade execution events
        this.socket.on('tradeOpportunityFound', (data) => {
          this.emit('tradeOpportunityFound', data);
        });
        
        this.socket.on('tradeApproved', (data) => {
          this.emit('tradeApproved', data);
        });
        
        this.socket.on('tradeExecuting', (data) => {
          this.emit('tradeExecuting', data);
        });
        
        this.socket.on('tradeExecuted', (data) => {
          this.emit('tradeExecuted', data);
        });
        
        this.socket.on('positionOpened', (data) => {
          this.emit('positionOpened', data);
        });
        
        this.socket.on('tradeRejected', (data) => {
          this.emit('tradeRejected', data);
        });
        // Flush queued sends (most recent first)
        try {
          const now = Date.now();
          const fresh = this.pendingSends.filter(e => now - e.ts < 15000);
          this.pendingSends = [];
          for (const item of fresh.reverse()) {
            try { this.socket.emit(item.event, item.payload); } catch {}
          }
        } catch (err) {
          console.error('[DataStream] Error flushing pending sends:', err);
        }
      });

      this.socket.on('disconnect', (reason) => {
        console.warn('🔌 Socket disconnected:', reason);
        this.emit('connection', { connected: false, reason });
        console.log('🔌 DataStream: Emitted connection event with connected=false');
      });

      this.socket.on('connect_error', (error) => {
        console.error('🔌 Socket connection error:', error);
        this.emit('connection', { connected: false, error: error.message || 'Connection failed' });
        console.log('🔌 DataStream: Emitted connection event with connected=false due to error');
      });

      // Listen for error events from backend
      this.socket.on('error', (error) => {
        console.error('[DataStream] Socket error event:', error);
        this.emit('error', error);
      });

      // Core streams
      // Listen for initial data on connection
      this.socket.on('initialData', (data) => {
        // Emit all initial data to subscribers
        if (data.status) this.emit('status', data.status, 'initialData');
        if (data.mlStatus) {
          // Format ML data for consistency
          const mlData = {
            accuracy: typeof data.mlStatus.accuracy === 'number' ? (data.mlStatus.accuracy <= 1 ? data.mlStatus.accuracy * 100 : data.mlStatus.accuracy) : 0,
            predictions: Array.isArray(data.mlStatus.predictions) ? data.mlStatus.predictions : [],
            patterns: Array.isArray(data.mlStatus.patterns) ? data.mlStatus.patterns : [],
            learningTime: data.mlStatus.learningTime || data.mlStatus.learningHours || 0,
            totalPredictions: data.mlStatus.totalPredictions || 0,
            correctPredictions: data.mlStatus.correctPredictions || 0,
          };
          this.emit('ml', mlData, 'initialData');
        }
        if (data.positions) this.emit('trades', { active: data.positions }, 'initialData');
        if (data.recentTrades) this.emit('trades', { history: data.recentTrades }, 'initialData');
        if (data.logs) this.emit('logs', data.logs, 'initialData');
        if (data.topCoins) this.emit('market', { topCoins: data.topCoins }, 'initialData');
      });

      this.socket.on('statusUpdate', (data) => {
        this.emit('status', data, 'statusUpdate');
        // Derive common slices
        // Merge with sticky semantics: don't downgrade recent non-zero values with zeros
        const prev = this.latest.get('account') || {};
        const prevMeta = this.meta.get('account') || { ts: 0, source: '' };
        const candidate = {
          accountBalance: data.accountBalance,
          tradeBalance: data.tradeBalance,
          amountInTrade: data.amountInTrade,
          profit24h: data.profit24h,
          totalPnL: data.totalPnL
        };
        const merged = {};
        Object.keys(candidate).forEach(k => {
          const incoming = candidate[k];
          const previous = prev[k];
          const now = Date.now();
          
          // More robust sticky cache logic
          if (incoming === undefined || incoming === null) {
            merged[k] = previous;
          } else if (
            incoming === 0 && 
            typeof previous === 'number' && 
            previous !== 0 && 
            prevMeta.source === 'accountUpdate' && 
            (now - prevMeta.ts) < 8000  // Increased to 8 seconds
          ) {
            merged[k] = previous;
          } else if (
            incoming === 0 && 
            typeof previous === 'number' && 
            previous !== 0 && 
            (now - prevMeta.ts) < 4000  // Keep previous for 4 seconds even from statusUpdate
          ) {
            merged[k] = previous;
          } else {
            merged[k] = incoming;
          }
        });
        this.emit('account', merged, 'statusUpdate');
        if (data.marketAnalysis) {
          this.emit('market', data.marketAnalysis, 'statusUpdate');
          // Surface ML signals embedded in marketAnalysis into the ml stream
          const prevMl = this.latest.get('ml') || {};
          const mergedMl = { ...prevMl };
          if (Array.isArray(data.marketAnalysis.mlPredictions)) {
            mergedMl.predictions = data.marketAnalysis.mlPredictions;
          }
          if (Array.isArray(data.marketAnalysis.mlPatterns)) {
            mergedMl.patterns = data.marketAnalysis.mlPatterns;
          }
          if (mergedMl.predictions || mergedMl.patterns) {
            this.emit('ml', mergedMl, 'marketAnalysis');
          }
        }
        // Update ML data from statusUpdate - MUST be processed here before trades
        if (data.mlStatus) {
          const mlData = {
            accuracy: typeof data.mlStatus.accuracy === 'number' ? (data.mlStatus.accuracy <= 1 ? data.mlStatus.accuracy * 100 : data.mlStatus.accuracy) : 0,
            predictions: Array.isArray(data.mlStatus.predictions) ? data.mlStatus.predictions : [],
            patterns: Array.isArray(data.mlStatus.patterns) ? data.mlStatus.patterns : [],
            learningTime: data.mlStatus.learningTime || data.mlStatus.learningHours || 0,
            totalPredictions: data.mlStatus.totalPredictions || 0,
            correctPredictions: data.mlStatus.correctPredictions || 0,
          };
          // Always emit ML data updates
          this.emit('ml', mlData, 'statusUpdate');
        }
        if (data.trades) {
          const prevTrades = this.latest.get('trades') || {};
          const prevMeta = this.meta.get('trades') || { ts: 0, source: '' };
          const incoming = data.trades || {};
          const now = Date.now();
          
          // More aggressive sticky cache for trades - only update if we have meaningful data
          const mergedTrades = {
            active: Array.isArray(incoming.active) && incoming.active.length > 0
              ? incoming.active
              : (prevTrades.active || []),
            history: Array.isArray(incoming.history) && incoming.history.length > 0
              ? incoming.history
              : (prevTrades.history || [])
          };
          
          // Only emit if we have meaningful data or if it's been a while since last update
          if (mergedTrades.active.length > 0 || mergedTrades.history.length > 0 || (now - prevMeta.ts) > 10000) {
            this.emit('trades', mergedTrades, 'statusUpdate');
          }
        }
        // ML data already emitted above, don't emit again
        // Pass logs from status for immediate availability
        if (Array.isArray(data.logs)) {
          this.emit('logs', data.logs, 'statusUpdate');
        }
      });

      this.socket.on('accountUpdate', (data) => {
        console.log('🔄 accountUpdate received via WebSocket:', {
          accountBalance: data.accountBalance,
          amountInTrade: data.amountInTrade,
          profit24h: data.profit24h,
          totalPnL: data.totalPnL,
          positions: data.positions?.length || 0,
          timestamp: new Date().toLocaleTimeString()
        });

        const prev = this.latest.get('account') || {};
        
        // CRITICAL: Always use incoming profit24h if provided (don't fall back to previous)
        // This ensures real-time updates when trades close
        const profit24h = (data.profit24h !== undefined && data.profit24h !== null) 
          ? data.profit24h 
          : (prev.profit24h ?? 0);
        
        const merged = {
          accountBalance: data.accountBalance ?? prev.accountBalance ?? 0,
          tradeBalance: data.tradeBalance ?? prev.tradeBalance ?? 0,
          amountInTrade: data.amountInTrade ?? prev.amountInTrade ?? 0,
          // CRITICAL: Include notional (leveraged amount) for display
          amountInTradeNotional: data.amountInTradeNotional ?? prev.amountInTradeNotional ?? 0,
          profit24h: profit24h, // CRITICAL: Always use latest value
          totalPnL: data.totalPnL ?? prev.totalPnL ?? 0,
          // CRITICAL: Include totalTrades from accountUpdate events for real-time updates
          totalTrades: data.totalTrades ?? prev.totalTrades ?? 0,
          todaysTrades: data.todaysTrades ?? data.totalTrades ?? prev.todaysTrades ?? prev.totalTrades ?? 0,
          // CRITICAL: Include positions array for frontend to know if positions exist
          positions: data.positions ?? prev.positions ?? []
        };
        
        // CRITICAL: Always emit accountUpdate events (remove strict filtering)
        // This ensures dashboard updates smoothly every 2 seconds
        // Backend emits every 2 seconds, frontend should always process these updates
        this.emit('account', merged, 'accountUpdate');
        
        // Update latest for next comparison
        this.latest.set('account', merged);
        this.meta.set('account', { ts: Date.now(), source: 'accountUpdate' });
      });

      // Listen to activeTrades events (includes PnL calculated server-side)
      this.socket.on('activeTrades', (positions) => {
        console.log('🔄 activeTrades received via WebSocket:', Array.isArray(positions) ? positions.length : 0, 'positions');
        try {
          const prevTrades = this.latest.get('trades') || {};
          const mergedTrades = {
            active: Array.isArray(positions) ? positions : [],
            history: prevTrades.history || []
          };
          this.emit('trades', mergedTrades, 'activeTrades');
        } catch (err) {
          console.error('[DataStream] Error processing activeTrades:', err);
        }
      });

      // CRITICAL: Listen to positionDelta events directly from Binance WebSocket
      // This provides real-time position updates (opened/updated/closed) from Binance
      this.socket.on('positionDelta', (data) => {
        console.log('🔄 positionDelta received from Binance WebSocket:', {
          type: data.type,
          symbol: data.position?.symbol,
          timestamp: new Date().toLocaleTimeString()
        });
        // Emit as positionDelta event for components to subscribe
        this.emit('positionDelta', data, 'positionDelta');
      });

      // CRITICAL: Listen to account balance updates directly from Binance WebSocket
      // This provides real-time balance updates before server processes them
      this.socket.on('binanceAccountUpdate', (data) => {
        console.log('🔄 binanceAccountUpdate received from Binance WebSocket:', {
          accountBalance: data.accountBalance,
          tradeBalance: data.tradeBalance,
          network: data.network,
          timestamp: new Date().toLocaleTimeString()
        });
        
        // Merge with existing account data and emit
        const prev = this.latest.get('account') || {};
        const merged = {
          accountBalance: data.accountBalance ?? prev.accountBalance ?? 0,
          tradeBalance: data.tradeBalance ?? prev.tradeBalance ?? 0,
          amountInTrade: prev.amountInTrade ?? 0,
          amountInTradeNotional: prev.amountInTradeNotional ?? 0,
          profit24h: prev.profit24h ?? 0,
          totalPnL: prev.totalPnL ?? 0,
          totalTrades: prev.totalTrades ?? 0,
          todaysTrades: prev.todaysTrades ?? 0,
          positions: prev.positions ?? [],
          network: data.network,
          isTestnet: data.isTestnet || false
        };
        
        this.emit('account', merged, 'binanceAccountUpdate');
        this.latest.set('account', merged);
      });

      // Pass-through streams
      this.socket.on('logsUpdate', (logs) => this.emit('logs', logs));
      
      // Listen for log statistics updates
      this.socket.on('logStats', (stats) => {
        this.emit('logStats', stats);
        this.latest.set('logStats', stats);
      });
      this.socket.on('tradingStarted', (p) => {
        console.log('✅ Trading started event received:', p);
        this.emit('trading', { event: 'started', payload: p });
      });
      this.socket.on('tradingStopped', (p) => {
        console.log('⏸️ Trading stopped event received:', p);
        this.emit('trading', { event: 'stopped', payload: p });
      });

      // Real-time ML streams: merge into ml snapshot for immediate UI
      this.socket.on('mlPrediction', (prediction) => {
        try {
          const prev = this.latest.get('ml') || {};
          const existing = Array.isArray(prev.predictions) ? prev.predictions : [];
          const incoming = Array.isArray(prediction) ? prediction : [prediction];
          // Merge by symbol, most recent first
          const bySymbol = new Map();
          [...incoming, ...existing].forEach((p) => {
            if (!p || !p.symbol) return;
            const prevP = bySymbol.get(p.symbol);
            if (!prevP || (p.timestamp || 0) > (prevP.timestamp || 0)) bySymbol.set(p.symbol, p);
          });
          const merged = { ...prev, predictions: Array.from(bySymbol.values()) };
          this.emit('ml', merged, 'mlPrediction');
        } catch {}
      });

      this.socket.on('mlPattern', (pattern) => {
        try {
          const prev = this.latest.get('ml') || {};
          const existing = Array.isArray(prev.patterns) ? prev.patterns : [];
          const incoming = Array.isArray(pattern) ? pattern : [pattern];
          const mergedPatterns = [...incoming, ...existing].slice(0, 100);
          const merged = { ...prev, patterns: mergedPatterns };
          this.emit('ml', merged, 'mlPattern');
        } catch {}
      });

      // Listen for direct ML status updates from backend
      this.socket.on('mlStatusUpdate', (mlData) => {
        try {
          // Normalize ML data format
          const normalizedMlData = {
            accuracy: typeof mlData.accuracy === 'number' 
              ? (mlData.accuracy <= 1 ? mlData.accuracy * 100 : mlData.accuracy) 
              : 0,
            predictions: Array.isArray(mlData.predictions) ? mlData.predictions : [],
            patterns: Array.isArray(mlData.patterns) ? mlData.patterns : [],
            learningTime: mlData.learningTime || mlData.learningHours || 0,
            totalPredictions: mlData.totalPredictions || 0,
            correctPredictions: mlData.correctPredictions || 0,
          };
          // Update ML data immediately when backend sends update
          this.emit('ml', normalizedMlData, 'mlStatusUpdate');
        } catch (err) {
          console.error('[DataStream] Error processing mlStatusUpdate:', err);
        }
      });

      // Heartbeat polling (safety) - reduced frequency
      if (this.heartbeatInterval) {
        clearInterval(this.heartbeatInterval);
      }
      this.heartbeatInterval = setInterval(() => {
        try { this.socket.emit('getStatus'); } catch {}
      }, 30000); // Reduced from 5s to 30s
    });
  }

  send(event, payload) {
    try {
      if (this.socket && this.socket.connected) {
        this.socket.emit(event, payload);
        return true;
      }
      // Queue for later if not connected
      this.pendingSends.push({ event, payload, ts: Date.now() });
      if (this.pendingSends.length > 50) {
        this.pendingSends = this.pendingSends.slice(-50);
      }
      console.warn(`[DataStream] Socket not connected, queued event: ${event}`);
      return false;
    } catch (err) {
      console.error(`[DataStream] Error sending event ${event}:`, err);
      return false;
    }
  }

  isConnected() {
    return this.socket && this.socket.connected;
  }

  unsubscribe(type, fn) {
    const set = this.listeners.get(type);
    if (set) {
      set.delete(fn);
      // Clean up empty sets
      if (set.size === 0) {
        this.listeners.delete(type);
      }
    }
  }

  stop() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    this.started = false;
    this.listeners.clear();
    this.latest.clear();
    this.meta.clear();
  }
}

// Create singleton instance
const dataStream = new DataStream();

export default dataStream;

