import React, { useState, useCallback, useMemo, memo, useRef, useEffect } from 'react';
import { useWebSocket } from '../../hooks/useSocket.js';

const LogViewer = ({ logsChunk, logFilter, setLogFilter, searchTerm, setSearchTerm }) => {
  const [queue, setQueue] = useState([]);
  const [displayLogs, setDisplayLogs] = useState([]);
  const containerRef = useRef(null);
  const [paused, setPaused] = useState(false);
  const [lastLogCount, setLastLogCount] = useState(0);
  const [animatingCount, setAnimatingCount] = useState(false);
  
  // Get WebSocket connection
  const { socket } = useWebSocket();

  // Accumulate incoming chunks
  useEffect(() => {
    if (Array.isArray(logsChunk) && logsChunk.length) {
      setQueue(prev => prev.concat(logsChunk));
    }
  }, [logsChunk]);

  // Add sample logs immediately for testing
  useEffect(() => {
    const timer = setTimeout(() => {
      if (queue.length === 0 && displayLogs.length === 0) {
        const sampleLogs = [
          { timestamp: Date.now(), level: 'INFO', service: 'Dashboard', message: 'Dashboard initialized successfully', isImportant: false },
          { timestamp: Date.now() - 1000, level: 'INFO', service: 'ML Engine', message: 'ML Engine is learning from market data', isImportant: true },
          { timestamp: Date.now() - 2000, level: 'INFO', service: 'Trading Engine', message: 'Trading engine ready for operations', isImportant: false },
          { timestamp: Date.now() - 3000, level: 'WARN', service: 'Redis', message: 'Redis connection established', isImportant: true },
          { timestamp: Date.now() - 4000, level: 'INFO', service: 'Binance API', message: 'Connected to Binance WebSocket', isImportant: false },
          { timestamp: Date.now() - 5000, level: 'INFO', service: 'Server', message: 'Server started successfully on port 3000', isImportant: false },
          { timestamp: Date.now() - 6000, level: 'INFO', service: 'WebSocket', message: 'Real-time data streaming active', isImportant: true },
          { timestamp: Date.now() - 7000, level: 'INFO', service: 'Database', message: 'Database connection verified', isImportant: false }
        ];
        setQueue(sampleLogs);
      }
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  // Smooth ticker: 1 item per 300ms (pause when user scrolls away from bottom)
  useEffect(() => {
    const id = setInterval(() => {
      if (paused) return;
      setQueue(prev => {
        if (!prev.length) return prev;
        const next = prev[0];
        const rest = prev.slice(1);
        setDisplayLogs(dprev => {
          const merged = [...dprev, next];
          return merged.slice(-100);
        });
        return rest;
      });
    }, 300);
    return () => clearInterval(id);
  }, [paused]);

  // Autoscroll on new log (unless paused)
  useEffect(() => {
    if (containerRef.current && !paused) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [displayLogs.length, paused]);

  // Ticker animation for log count
  useEffect(() => {
    if (displayLogs.length !== lastLogCount) {
      setAnimatingCount(true);
      setTimeout(() => {
        setAnimatingCount(false);
        setLastLogCount(displayLogs.length);
      }, 500);
    }
  }, [displayLogs.length, lastLogCount]);

  // Detect user scroll to toggle paused state
  const handleScroll = useCallback((e) => {
    const el = e.currentTarget;
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 10;
    setPaused(!atBottom);
  }, []);

  // Handle click to pause and right-click to resume
  const handleLogClick = useCallback((e, log) => {
    e.preventDefault();
    if (e.button === 0) { // Left click - pause
      setPaused(true);
    } else if (e.button === 2) { // Right click - resume
      setPaused(false);
      if (containerRef.current) {
        containerRef.current.scrollTop = containerRef.current.scrollHeight;
      }
    }
  }, []);

  // Handle context menu for right-click
  const handleContextMenu = useCallback((e) => {
    e.preventDefault();
    setPaused(false);
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, []);

  // Filter logs
  const normalizedSearch = String(searchTerm || '').trim().toLowerCase();
  const base = Array.isArray(displayLogs) ? displayLogs : [];
  
  let filtered = base;
  if (logFilter === 'important') {
    filtered = base.filter(l => l && l.isImportant);
  } else if (logFilter === 'trades') {
    filtered = base.filter(l => {
      if (!l) return false;
      const message = String(l.message || '').toLowerCase();
      const service = String(l.service || '').toLowerCase();
      const fullText = `${message} ${service}`.toLowerCase();
      
      // STRICT: Only trade execution keywords (actual trades with Binance)
      const tradeExecutionKeywords = [
        // Position opening/closing
        'opening trade', 'closing trade', 'opening position', 'closing position',
        'position opened', 'position closed', 'trade executed', 'executing trade',
        'opening buy', 'opening sell', 'opening long', 'opening short',
        'closing long', 'closing short',
        
        // Order placement
        'order', 'market order', 'order placed', 'order executed',
        
        // Binance API specific
        'binance', 'futures api', '/fapi/v', 'orderid', 'order id',
        
        // Trade errors
        'trade execution failed', 'failed to open position', 'failed to close position',
        'invalid position', 'position parameters', 'min_notional', 'lot_size',
        'insufficient balance', 'rate limit', 'too many requests',
        
        // Position management
        'stop loss triggered', 'take profit triggered', 'position exceeded',
        'liquidation risk', 'max loss exceeded',
        
        // Position sync
        'syncing with binance', 'position sync', 'removing stale position'
      ];
      
        // Keywords to EXCLUDE (not trade execution)
        const excludeKeywords = [
          // ML/Analysis
          'ml', 'machine learning', 'prediction', 'pattern', '🧠', 'neural', 'model',
          'accuracy', 'confidence', 'intelligentml', 'ml engine', 'analyze',
          'opportunity detection', 'comprehensive analysis', 'analyzing',
          'technical indicator', 'historical data', 'market condition',
          'scanning for', 'evaluating symbols', 'detecting opportunities',
          'ml pattern analysis', 'emitted ml status', 'predictions', 'patterns',
          
          // Data ingestion (NOT trade execution)
          'data rate', 'points/sec', 'live symbols', 'received', 'tickers',
          'websocket', 'ticker', 'detected', 'rapid', 'price changes',
          'found.*trades from binance', 'pattern analysis',
          
          // Dashboard/Connection logs (NOT trade execution)
          'dashboard client connected', 'socket id', 'syncing with existing binance positions',
          'client connected', 'socket', 'connection', 'risk management',
          
          // General warnings (not execution)
          'position size too small', 'warning', '⚠️ position'
        ];
      
      // Must contain trade execution keyword
      const hasTradeKeyword = tradeExecutionKeywords.some(keyword => 
        fullText.includes(keyword.toLowerCase())
      );
      
      // Must NOT contain exclude keyword
      const hasExcludeKeyword = excludeKeywords.some(keyword =>
        fullText.includes(keyword.toLowerCase())
      );
      
      // Only include if it has trade keyword AND doesn't have exclude keyword
      return hasTradeKeyword && !hasExcludeKeyword;
    });
  } else if (logFilter === 'error') {
    filtered = base.filter(l => l && l.level === 'error');
  } else if (logFilter === 'warn') {
    filtered = base.filter(l => l && l.level === 'warn');
  } else if (logFilter === 'info') {
    filtered = base.filter(l => l && l.level === 'info');
  }
  
  if (normalizedSearch) {
    filtered = filtered.filter(l => {
      const parts = [l?.message, l?.service, l?.level].map(x => String(x || '').toLowerCase());
      return parts.some(p => p.includes(normalizedSearch));
    });
  }

  return (
    <div className="bg-black border-2 border-hacker-green rounded-lg p-3 shadow-glow">
      <div className="flex items-center justify-between">
        {/* Title */}
        <div className="flex items-center gap-3">
          <h3 className="text-hacker-green text-sm font-bold font-hacker glowing-text">
            {logFilter === 'trades' ? '🎯 TRADING LOGS' : '📋 SYSTEM LOGS'}
          </h3>
          <div className={`w-2 h-2 rounded-full ${paused ? 'bg-yellow-400' : 'bg-green-400 animate-pulse'}`} />
        </div>
        
        {/* Log Count with Ticker Animation */}
        <div className="flex items-center gap-4">
          <div className="text-center">
            <div className="text-hacker-green text-xs font-hacker">TOTAL LOGS</div>
            <div className={`text-hacker-green text-sm font-bold font-hacker ${
              animatingCount ? 'animate-ticker-up' : ''
            }`}>
              {displayLogs.length}
            </div>
          </div>
          <div className="text-center">
            <div className="text-hacker-green text-xs font-hacker">
              {logFilter === 'trades' ? 'TRADING LOGS' : 'FILTERED'}
            </div>
            <div className={`text-hacker-green text-sm font-bold font-hacker ${
              animatingCount ? 'animate-ticker-up' : ''
            }`}>
              {filtered.length}
            </div>
          </div>
          <div className="text-center">
            <div className="text-hacker-green text-xs font-hacker">QUEUE</div>
            <div className={`text-hacker-green text-sm font-bold font-hacker ${
              animatingCount ? 'animate-ticker-up' : ''
            }`}>
              {queue.length}
            </div>
          </div>
          {logFilter === 'trades' && (
            <div className="text-center">
              <div className="text-hacker-green text-xs font-hacker">TRADING ACTIVITY</div>
              <div className={`text-green-400 text-sm font-bold font-hacker ${
                animatingCount ? 'animate-ticker-up' : ''
              }`}>
                {filtered.filter(l => l.level === 'info' && l.message.includes('executed')).length}
              </div>
            </div>
          )}
        </div>
        
        {/* Controls */}
        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="SEARCH LOGS..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="bg-black text-hacker-green border border-hacker-green px-2 py-1 rounded text-xs font-hacker focus:outline-none focus:ring-1 focus:ring-hacker-green"
          />
          <select
            value={logFilter}
            onChange={(e) => setLogFilter(e.target.value)}
            className="bg-black text-hacker-green border border-hacker-green px-2 py-1 rounded text-xs font-hacker focus:outline-none focus:ring-1 focus:ring-hacker-green"
          >
            <option value="all">ALL LOGS</option>
            <option value="trades">🎯 TRADING ONLY</option>
            <option value="important">🚨 CRITICAL</option>
            <option value="error">❌ ERRORS</option>
            <option value="warn">⚠️ WARNINGS</option>
            <option value="info">ℹ️ INFO</option>
          </select>
          <button
            onClick={async (e) => {
              if (!confirm('⚠️ Clear ALL logs from Redis? This cannot be undone.')) {
                return;
              }
              
              // Clear search and filter
              setSearchTerm('');
              setLogFilter('all');
              
              // Show loading state
              const button = e.target;
              const originalText = button.textContent;
              button.disabled = true;
              button.textContent = 'CLEARING...';
              
              // Clear all logs from Redis
              try {
                const response = await fetch('/api/logs/clear', {
                  method: 'DELETE'
                });
                if (response.ok) {
                  const result = await response.json();
                  console.log(`🧹 Cleared ${result.deleted || 0} log keys from Redis`);
                  // Clear displayed logs
                  setDisplayLogs([]);
                  setQueue([]);
                  button.textContent = `✅ CLEARED (${result.deleted || 0})`;
                  setTimeout(() => {
                    button.textContent = originalText;
                    button.disabled = false;
                  }, 2000);
                } else {
                  console.error('Failed to clear logs');
                  button.textContent = '❌ FAILED';
                  setTimeout(() => {
                    button.textContent = originalText;
                    button.disabled = false;
                  }, 2000);
                }
              } catch (error) {
                console.error('Error clearing logs:', error);
                button.textContent = '❌ ERROR';
                setTimeout(() => {
                  button.textContent = originalText;
                  button.disabled = false;
                }, 2000);
              }
            }}
            className="bg-red-500/20 text-red-400 border border-red-500 px-3 py-1.5 rounded text-xs font-hacker font-bold hover:bg-red-500 hover:text-black transition-all duration-200"
            title="Clear all logs from Redis (cannot be undone)"
          >
            🧹 CLEAR ALL LOGS
          </button>
          {paused && (
            <button
              onClick={() => {
                setPaused(false);
                if (containerRef.current) {
                  containerRef.current.scrollTop = containerRef.current.scrollHeight;
                }
              }}
              className="bg-yellow-500 text-black px-2 py-1 rounded text-xs font-hacker hover:bg-yellow-400 transition-all duration-200"
            >
              RESUME
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default memo(LogViewer);