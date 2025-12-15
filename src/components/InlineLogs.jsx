import React, { useEffect, useMemo, useState, useRef } from 'react';
import dataStream from '../services/dataStream.js';

const formatTimestamp = (ts) => {
  try {
    const n = typeof ts === 'number' ? ts : Date.parse(ts);
    if (!Number.isFinite(n)) return '';
    return new Date(n).toLocaleString();
  } catch {
    return '';
  }
};

const normalizeLogs = (incoming) => {
  if (!incoming) return [];
  const arr = Array.isArray(incoming) ? incoming : (Array.isArray(incoming.items) ? incoming.items : []);
  return arr
    .filter(Boolean)
    .map((entry, idx) => {
      if (typeof entry === 'string') {
        return { id: `s-${idx}`, message: entry, level: 'info', service: 'log', timestamp: Date.now() };
      }
      const meta = entry.metadata;
      let parsedMeta = undefined;
      if (typeof meta === 'string') {
        try { parsedMeta = JSON.parse(meta); } catch { parsedMeta = meta; }
      } else if (meta && typeof meta === 'object') {
        parsedMeta = meta;
      }
      return {
        id: entry.streamId || entry.id || `${idx}-${entry.timestamp || Date.now()}`,
        message: entry.message || entry.msg || JSON.stringify(entry),
        level: (entry.level || 'info').toString().toLowerCase(),
        service: entry.service || entry.source || 'app',
        timestamp: entry.timestamp || Date.now(),
        metadata: parsedMeta,
        logType: entry.logType,
      };
    });
};

const levelClass = (level) => {
  switch ((level || '').toLowerCase()) {
    case 'error':
    case 'fatal':
      return 'text-red-400 border-red-400/40';
    case 'warn':
    case 'warning':
      return 'text-yellow-300 border-yellow-300/40';
    case 'debug':
      return 'text-blue-300 border-blue-300/40';
    case 'info':
    default:
      return 'text-hacker-green border-hacker-green/40';
  }
};

const InlineLogs = ({ mode = 'compact', maxItems }) => {
  const [logs, setLogs] = useState([]);
  const [logFilter, setLogFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [paused, setPaused] = useState(false);
  const containerRef = useRef(null);

  const limit = useMemo(() => {
    if (typeof maxItems === 'number') return maxItems;
    return mode === 'full' ? 200 : 40;
  }, [mode, maxItems]);

  useEffect(() => {
    const handler = (payload) => {
      if (paused) return; // Don't update logs when paused
      const normalized = normalizeLogs(payload);
      if (!normalized.length) return;
      setLogs((prev) => {
        const merged = [...normalized, ...prev];
        return merged.slice(0, limit);
      });
    };
    const unsub = dataStream.subscribe('logs', handler);
    const latest = dataStream.getLatest('logs');
    if (latest && !paused) {
      try { handler(latest); } catch {}
    }
    return () => { try { unsub(); } catch {} };
  }, [limit, paused]);

  useEffect(() => {
    if (mode === 'full' && containerRef.current) {
      containerRef.current.scrollTop = 0;
    }
  }, [logs, mode]);

  // Filter logs based on selected filter
  const filteredLogs = useMemo(() => {
    let filtered = logs;
    
    if (logFilter === 'trades') {
      filtered = logs.filter(log => {
        if (!log) return false;
        const message = String(log.message || '').toLowerCase();
        const service = String(log.service || '').toLowerCase();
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
      filtered = logs.filter(log => log.level === 'error');
    } else if (logFilter === 'warn') {
      filtered = logs.filter(log => log.level === 'warn');
    } else if (logFilter === 'info') {
      filtered = logs.filter(log => log.level === 'info');
    }
    
    // Apply search term filter
    if (searchTerm) {
      const normalizedSearch = searchTerm.toLowerCase();
      filtered = filtered.filter(log => {
        const parts = [log?.message, log?.service, log?.level].map(x => String(x || '').toLowerCase());
        return parts.some(p => p.includes(normalizedSearch));
      });
    }
    
    return filtered;
  }, [logs, logFilter, searchTerm]);

  return (
    <div className={`w-full ${mode === 'full' ? 'h-full' : 'max-h-64'} overflow-auto`} ref={containerRef}>
      {/* Filter Controls - Only show in full mode */}
      {mode === 'full' && (
        <div className="mb-4 p-3 bg-black border border-hacker-green rounded-lg">
          <div className="flex items-center gap-3 mb-2">
            <h4 className="text-hacker-green text-sm font-bold font-hacker">
              {logFilter === 'trades' ? '🎯 TRADING LOGS' : '📋 SYSTEM LOGS'}
            </h4>
            <div className={`w-2 h-2 rounded-full ${paused ? 'bg-yellow-400' : 'bg-green-400 animate-pulse'}`} />
            <div className="text-hacker-green text-xs font-hacker">
              {filteredLogs.length} / {logs.length} logs
            </div>
            {paused && (
              <div className="text-yellow-400 text-xs font-hacker">
                ⏸️ PAUSED
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="SEARCH LOGS..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-black text-hacker-green border border-hacker-green px-2 py-1 rounded text-xs font-hacker focus:outline-none focus:ring-1 focus:ring-hacker-green flex-1"
            />
            <select
              value={logFilter}
              onChange={(e) => setLogFilter(e.target.value)}
              className="bg-black text-hacker-green border border-hacker-green px-2 py-1 rounded text-xs font-hacker focus:outline-none focus:ring-1 focus:ring-hacker-green"
            >
              <option value="all">ALL LOGS</option>
              <option value="trades">🎯 TRADING ONLY</option>
              <option value="error">❌ ERRORS</option>
              <option value="warn">⚠️ WARNINGS</option>
              <option value="info">ℹ️ INFO</option>
            </select>
            <button
              onClick={() => {
                setSearchTerm('');
                setLogFilter('all');
              }}
              className="bg-transparent text-hacker-green border border-hacker-green px-2 py-1 rounded text-xs font-hacker hover:bg-hacker-green hover:text-black transition-all duration-200"
            >
              CLEAR
            </button>
            {paused && (
              <button
                onClick={() => setPaused(false)}
                className="bg-yellow-500 text-black px-2 py-1 rounded text-xs font-hacker hover:bg-yellow-400 transition-all duration-200"
              >
                ▶️ RESUME
              </button>
            )}
          </div>
        </div>
      )}
      
      <div className="space-y-2">
        {filteredLogs.length === 0 && logs.length > 0 && (
          <div className="text-hacker-green/70 font-hacker text-xs">No logs match the current filter.</div>
        )}
        {logs.length === 0 && (
          <div className="text-hacker-green/70 font-hacker text-xs">No logs yet.</div>
        )}
        {filteredLogs.map((log, index) => (
          <div 
            key={`${log.id || 'log'}-${log.timestamp || 0}-${index}`} 
            className={`p-2 border rounded ${levelClass(log.level)} bg-black/40 cursor-pointer hover:bg-black/60 transition-colors`}
            onClick={() => setPaused(true)}
            onContextMenu={(e) => {
              e.preventDefault();
              setPaused(false);
            }}
            title="Click to pause logs, Right-click to resume"
          >
            <div className="flex justify-between items-center text-2xs font-hacker">
              <div className="flex gap-2 items-center">
                <span className="uppercase">{log.level}</span>
                {log.service && <span className="opacity-75">{log.service}</span>}
                {log.logType && <span className="opacity-60">{log.logType}</span>}
              </div>
              <span className="opacity-60">{formatTimestamp(log.timestamp)}</span>
            </div>
            <div 
              className="text-hacker-green text-xs mt-1 whitespace-pre-wrap break-words"
              dangerouslySetInnerHTML={{
                __html: String(log.message).replace(
                  /(\$?\d+\.?\d*)/g, 
                  '<span class="text-yellow-400 font-bold">$1</span>'
                )
              }}
            />
            {log.metadata && (
              <pre 
                className="mt-1 text-2xs text-hacker-green/70 whitespace-pre-wrap break-words"
                dangerouslySetInnerHTML={{
                  __html: (typeof log.metadata === 'string' ? log.metadata : JSON.stringify(log.metadata, null, 2))
                    .replace(/(\$?\d+\.?\d*)/g, '<span class="text-yellow-400 font-bold">$1</span>')
                }}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default InlineLogs;


