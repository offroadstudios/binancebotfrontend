import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import dataStream from '../../services/dataStream.js';

/**
 * Enhanced Logs Viewer with Redis Logger Integration
 * Features:
 * - Embeds the standalone log viewer page in an iframe
 * - Full access to all log viewer features (filters, charts, analytics)
 */
const EnhancedLogsViewer = () => {
  const [logViewerUrl, setLogViewerUrl] = useState('');
  const [iframeError, setIframeError] = useState(false);
  const [useDirectView, setUseDirectView] = useState(false);
  
  const { data: servicesStatus } = useQuery({
    queryKey: ['services-status-mini'],
    queryFn: async () => {
      const response = await fetch('/api/services/status');
      if (!response.ok) throw new Error('Failed to fetch services status');
      return response.json();
    },
    refetchInterval: 15000,
    staleTime: 10000,
  });

  const orchestratorService = useMemo(() => {
    return servicesStatus?.services?.find((svc) => svc.name === 'Trading Orchestrator');
  }, [servicesStatus]);

  const formatAgo = (timestamp) => {
    if (!timestamp) return 'N/A';
    const diff = Date.now() - timestamp;
    if (diff < 0) return 'N/A';
    const seconds = Math.floor(diff / 1000);
    if (seconds < 60) return `${seconds}s ago`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };
  
  useEffect(() => {
    // Use current origin (works with nginx proxy)
    // Safely construct URL to prevent URI malformed errors
    try {
      let url;
      try {
        // Validate origin first
        const origin = window.location.origin || '';
        if (!origin || origin.includes('undefined') || origin.includes('null')) {
          throw new Error('Invalid origin');
        }
        url = `${origin}/logs`;
        // Validate the constructed URL
        new URL(url, window.location.origin);
        setLogViewerUrl(url);
        console.log('EnhancedLogsViewer: Setting log viewer URL to:', url);
      } catch (e) {
        console.error('EnhancedLogsViewer: Invalid URL construction:', e);
        // Fallback: use relative path
        setLogViewerUrl('/logs');
      }
    } catch (e) {
      console.error('EnhancedLogsViewer: Error setting log viewer URL:', e);
      setLogViewerUrl('/logs');
    }
  }, []);

  const handleOpenInNewWindow = () => {
    if (logViewerUrl) {
      window.open(logViewerUrl, '_blank', 'width=1400,height=900');
    }
  };

  if (!logViewerUrl) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-black text-hacker-green">
        <div className="text-center">
          <div className="text-xl font-bold mb-2">Loading Log Viewer...</div>
          <div className="text-sm text-hacker-green/70">Connecting to log viewer server</div>
        </div>
      </div>
    );
  }

  // If iframe error or user wants direct view, show the OLD component with direct API access
  if (iframeError || useDirectView) {
    return (
      <div className="w-full h-full flex flex-col bg-black text-hacker-green">
        <div className="flex items-center justify-between p-4 border-b border-hacker-green">
          <div className="text-lg font-bold">📊 Log Viewer (Direct API Access)</div>
          <div className="flex gap-2">
            <button
              onClick={() => setUseDirectView(false)}
              className="px-3 py-1 text-xs border border-hacker-green rounded hover:bg-hacker-green hover:text-black"
            >
              Try Iframe Again
            </button>
            <button
              onClick={handleOpenInNewWindow}
              className="px-3 py-1 text-xs border border-hacker-green rounded hover:bg-hacker-green hover:text-black"
            >
              Open in New Window
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-auto">
          <EnhancedLogsViewer_OLD />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full bg-black relative">
      <iframe
        src={logViewerUrl}
        className="w-full h-full border-0"
        title="Log Viewer"
        style={{ minHeight: '100vh' }}
        onError={() => {
          console.error('EnhancedLogsViewer: Iframe error loading log viewer');
          setIframeError(true);
        }}
        onLoad={(e) => {
          // Check if iframe loaded successfully
          try {
            const iframe = e.target;
            console.log('EnhancedLogsViewer: Iframe loaded, checking content...');
            
            // Try to access iframe content (will fail with CORS, but that's OK)
            try {
              if (iframe.contentWindow === null) {
                console.warn('EnhancedLogsViewer: Iframe contentWindow is null');
                setIframeError(true);
              } else {
                console.log('EnhancedLogsViewer: Iframe loaded successfully');
              }
            } catch (corsError) {
              // CORS error is expected - we can't access cross-origin content
              // But the iframe should still load the page
              console.log('EnhancedLogsViewer: Iframe loaded (CORS check expected, this is normal)');
            }
          } catch (err) {
            console.error('EnhancedLogsViewer: Error checking iframe:', err);
            // Don't set error for CORS issues - the iframe might still work
          }
        }}
      />
      {/* Fallback buttons in case iframe doesn't work */}
      <div className="absolute top-4 right-4 z-10 flex gap-2">
        <button
          onClick={() => setUseDirectView(true)}
          className="px-3 py-2 bg-black/80 border border-hacker-green text-hacker-green text-xs font-bold rounded hover:bg-hacker-green hover:text-black transition-all"
          title="Use direct API view (if iframe doesn't load logs)"
        >
          📋 Direct View
        </button>
        <button
          onClick={handleOpenInNewWindow}
          className="px-3 py-2 bg-black/80 border border-hacker-green text-hacker-green text-xs font-bold rounded hover:bg-hacker-green hover:text-black transition-all"
          title="Open in new window"
        >
          🔗 New Window
        </button>
      </div>
      {orchestratorService?.readiness && (
        <div className="absolute bottom-4 left-4 z-10 bg-black/80 border border-hacker-green text-hacker-green text-xs font-hacker rounded p-3 space-y-2 max-w-xs">
          <div className="text-sm font-bold flex items-center gap-2">
            <span>🧭 Trading Orchestrator</span>
            <span
              className={
                orchestratorService.status === 'operational'
                  ? 'text-green-400'
                  : orchestratorService.status === 'warning'
                  ? 'text-yellow-400'
                  : orchestratorService.status === 'error'
                  ? 'text-red-400'
                  : 'text-gray-300'
              }
            >
              {orchestratorService.status.toUpperCase()}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>Running: {orchestratorService.readiness.isRunning ? 'Yes' : 'No'}</div>
            <div>
              Model:{' '}
              {orchestratorService.readiness.shortTermModel?.loaded
                ? orchestratorService.readiness.shortTermModel.version || 'v?'
                : 'missing'}
            </div>
            <div>
              Decision loop:{' '}
              {formatAgo(
                orchestratorService.readiness.lastDecisionLoopAt ||
                  (orchestratorService.readiness.lastDecisionLoopAgoMs
                    ? Date.now() - orchestratorService.readiness.lastDecisionLoopAgoMs
                    : null)
              )}
            </div>
            <div>Queue: {orchestratorService.readiness.queueLength ?? 0}</div>
            <div>Blockers: {Object.values(orchestratorService.blockerCounts || {}).reduce((sum, count) => sum + count, 0)}</div>
          </div>
          {orchestratorService.readiness.blockers?.length > 0 && (
            <div>
              <div className="text-[10px] uppercase tracking-wide text-yellow-400 mb-1">
                Blockers
              </div>
              <div className="flex flex-wrap gap-1">
                {Object.entries(orchestratorService.blockerCounts || {}).map(([blocker, count]) => (
                  <span
                    key={blocker}
                    className="px-2 py-1 border border-yellow-400 text-yellow-300 rounded text-[10px]"
                  >
                    {blocker} ×{count}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// Keep the old component code for reference but it's not used anymore
const EnhancedLogsViewer_OLD = () => {
  const [logFilter, setLogFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [timeRange, setTimeRange] = useState('1h'); // 1h, 6h, 24h, 7d
  const containerRef = useRef(null);

  // Fetch log statistics - with real-time updates via Socket.IO
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  
  useEffect(() => {
    // Initial fetch
    const fetchStats = async () => {
      try {
        const response = await fetch('/api/logs/stats');
        if (!response.ok) throw new Error('Failed to fetch log stats');
        const data = await response.json();
        setStats(data);
        setStatsLoading(false);
      } catch (error) {
        console.error('Error fetching log stats:', error);
        setStatsLoading(false);
      }
    };
    
    fetchStats();
    
    // Subscribe to real-time log stats updates
    const unsubscribe = dataStream.subscribe('logStats', (statsData) => {
      if (statsData) {
        setStats(statsData);
        setStatsLoading(false);
      }
    });
    
    // Also request stats on connection
    const requestStats = () => {
      if (dataStream.socket && dataStream.socket.connected) {
        dataStream.send('getLogStats');
      }
    };
    
    // Request stats periodically if auto-refresh is on
    let statsInterval = null;
    if (autoRefresh) {
      statsInterval = setInterval(() => {
        fetchStats();
        requestStats();
      }, 5000);
    }
    
    return () => {
      unsubscribe();
      if (statsInterval) clearInterval(statsInterval);
    };
  }, [autoRefresh]);

  // Fetch recent errors and warnings (important logs)
  // CRITICAL: Use /api/logs/errors/all to get ALL errors for the important logs section
  const { data: importantLogs, isLoading: importantLoading } = useQuery({
    queryKey: ['importantLogs', timeRange],
    queryFn: async () => {
      // Get ALL errors, not just recent ones
      const response = await fetch('/api/logs/errors/all');
      if (!response.ok) throw new Error('Failed to fetch important logs');
      const data = await response.json();
      // Handle both array and object responses
      const errors = Array.isArray(data) ? data : (data.errors || []);
      // Show most recent errors first (already sorted by backend)
      return errors.slice(0, 50); // Show top 50 most recent in important section
    },
    refetchInterval: autoRefresh ? 3000 : false,
  });

  // Fetch recent logs based on filter
  const { data: recentLogs, isLoading: logsLoading } = useQuery({
    queryKey: ['recentLogs', logFilter, timeRange],
    queryFn: async () => {
      let url = '/api/logs/recent?limit=200';
      
      if (logFilter === 'error') {
        // CRITICAL: Use /api/logs/errors/all to get ALL errors (no limit)
        // This ensures users can see all errors, not just the last 200
        url = '/api/logs/errors/all';
        const response = await fetch(url);
        if (!response.ok) throw new Error('Failed to fetch errors');
        const data = await response.json();
        return data.errors || data || []; // Handle both response formats
      } else if (logFilter === 'warn') {
        url = '/api/logs/level/warn?limit=1000'; // Increased limit for warnings
      } else if (logFilter === 'backend') {
        url = '/api/logs/service/backend?limit=1000';
      } else if (logFilter === 'frontend') {
        url = '/api/logs/service/frontend?limit=1000';
      } else if (logFilter === 'ml-service') {
        url = '/api/logs/service/ml-service?limit=1000';
      } else if (logFilter === 'redis') {
        url = '/api/logs/service/redis?limit=1000';
      } else if (logFilter === 'nginx') {
        url = '/api/logs/service/nginx?limit=1000';
      }
      
      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to fetch logs');
      const data = await response.json();
      // Handle both array and object responses
      return Array.isArray(data) ? data : (data.errors || data.logs || []);
    },
    refetchInterval: autoRefresh ? 2000 : false,
  });

  // Search logs if search term is provided
  const { data: searchResults } = useQuery({
    queryKey: ['searchLogs', searchTerm],
    queryFn: async () => {
      if (!searchTerm || searchTerm.length < 2) return [];
      
      // Safely encode search term to prevent URI malformed errors
      let encodedSearchTerm;
      try {
        encodedSearchTerm = encodeURIComponent(searchTerm || '');
        // Validate it can be decoded (catches malformed URIs)
        decodeURIComponent(encodedSearchTerm);
      } catch (e) {
        console.error(`[EnhancedLogsViewer] Invalid search term for URL encoding: ${searchTerm}`, e);
        // Return empty results if search term is invalid
        return [];
      }
      
      const response = await fetch(`/api/logs/search?q=${encodedSearchTerm}&limit=50`);
      if (!response.ok) throw new Error('Failed to search logs');
      return response.json();
    },
    enabled: searchTerm.length >= 2,
  });

  // Determine which logs to display
  const displayLogs = useMemo(() => {
    if (searchTerm && searchTerm.length >= 2 && searchResults) {
      return searchResults;
    }
    return recentLogs || [];
  }, [searchTerm, searchResults, recentLogs]);

  // Format timestamp
  const formatTime = (timestamp) => {
    try {
      const date = new Date(timestamp);
      const now = new Date();
      const diffMs = now - date;
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMs / 3600000);
      
      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      return date.toLocaleString();
    } catch {
      return '';
    }
  };

  // Get log level styling
  const getLevelStyle = (level) => {
    const lvl = (level || '').toLowerCase();
    switch (lvl) {
      case 'error':
        return {
          bg: 'bg-red-500/20',
          border: 'border-red-500/50',
          text: 'text-red-400',
          icon: '❌',
        };
      case 'warn':
      case 'warning':
        return {
          bg: 'bg-yellow-500/20',
          border: 'border-yellow-500/50',
          text: 'text-yellow-400',
          icon: '⚠️',
        };
      case 'info':
        return {
          bg: 'bg-hacker-green/10',
          border: 'border-hacker-green/30',
          text: 'text-hacker-green',
          icon: 'ℹ️',
        };
      case 'debug':
        return {
          bg: 'bg-blue-500/10',
          border: 'border-blue-500/30',
          text: 'text-blue-400',
          icon: '🔍',
        };
      default:
        return {
          bg: 'bg-black/40',
          border: 'border-hacker-green/20',
          text: 'text-hacker-green/70',
          icon: '📝',
        };
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-black text-hacker-green font-hacker">
      {/* Stats Section - Prominent at Top */}
      <div className="flex-shrink-0 p-4 border-b-2 border-hacker-green bg-black/80 backdrop-blur-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl md:text-2xl font-bold text-hacker-green glowing-text">
            📊 LOG STATISTICS
          </h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setAutoRefresh(!autoRefresh)}
              className={`px-3 py-1 text-xs border rounded transition-all ${
                autoRefresh
                  ? 'bg-green-500/20 border-green-500 text-green-400'
                  : 'bg-red-500/20 border-red-500 text-red-400'
              }`}
            >
              {autoRefresh ? '🔄 AUTO' : '⏸️ PAUSED'}
            </button>
            <select
              value={logFilter}
              onChange={(e) => setLogFilter(e.target.value)}
              className="bg-black border border-hacker-green px-2 py-1 rounded text-xs"
            >
              <option value="all">ALL SERVICES</option>
              <option value="backend">🔧 BACKEND</option>
              <option value="frontend">🌐 FRONTEND</option>
              <option value="ml-service">🤖 ML SERVICE</option>
              <option value="redis">📦 REDIS</option>
              <option value="nginx">🌍 NGINX</option>
            </select>
            <select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              className="bg-black border border-hacker-green px-2 py-1 rounded text-xs"
            >
              <option value="1h">Last Hour</option>
              <option value="6h">Last 6 Hours</option>
              <option value="24h">Last 24 Hours</option>
              <option value="7d">Last 7 Days</option>
            </select>
          </div>
        </div>

        {statsLoading ? (
          <div className="text-hacker-green/50 text-sm">Loading stats...</div>
        ) : stats ? (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
              <div className="bg-black/50 border border-hacker-green/30 rounded p-3 box-glow hover:box-glow-lg transition-all">
                <div className="text-xs text-hacker-green/70 mb-1">TOTAL LOGS</div>
                <div className="text-2xl font-bold text-hacker-green glowing-text">
                  {stats.total?.toLocaleString() || 0}
                </div>
              </div>
              <div className="bg-red-500/10 border border-red-500/30 rounded p-3 box-glow hover:box-glow-lg transition-all">
                <div className="text-xs text-red-400/70 mb-1">❌ ERRORS</div>
                <div className="text-2xl font-bold text-red-400 glowing-text">
                  {stats.byLevel?.ERROR || 0}
                </div>
                {stats.byLevel?.ERROR > 0 && (
                  <div className="text-xs text-red-400/50 mt-1 animate-pulse">⚠️ Action Required</div>
                )}
              </div>
              <div className="bg-yellow-500/10 border border-yellow-500/30 rounded p-3 box-glow hover:box-glow-lg transition-all">
                <div className="text-xs text-yellow-400/70 mb-1">⚠️ WARNINGS</div>
                <div className="text-2xl font-bold text-yellow-400 glowing-text">
                  {stats.byLevel?.WARN || 0}
                </div>
              </div>
              <div className="bg-green-500/10 border border-green-500/30 rounded p-3 box-glow hover:box-glow-lg transition-all">
                <div className="text-xs text-green-400/70 mb-1">ℹ️ INFO</div>
                <div className="text-2xl font-bold text-green-400 glowing-text">
                  {stats.byLevel?.INFO || 0}
                </div>
              </div>
            </div>
            
            {/* Service Breakdown */}
            {stats.byService && Object.keys(stats.byService).length > 0 && (
              <div className="mt-4 pt-4 border-t border-hacker-green/20">
                <div className="text-xs text-hacker-green/70 mb-2">📊 LOGS BY SERVICE</div>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(stats.byService)
                    .sort(([, a], [, b]) => b - a)
                    .map(([service, count]) => {
                      // Normalize service names to match filter dropdown
                      const normalizedService = service.toLowerCase().replace(/\s+/g, '-');
                      const isClickable = ['backend', 'frontend', 'ml-service', 'redis', 'nginx'].includes(normalizedService);
                      
                      return (
                        <button
                          key={service}
                          onClick={() => isClickable && setLogFilter(normalizedService)}
                          className={`bg-black/40 border border-hacker-green/20 rounded px-2 py-1 text-xs transition-all ${
                            isClickable ? 'hover:border-hacker-green hover:bg-hacker-green/20 cursor-pointer' : ''
                          }`}
                          title={isClickable ? `Click to filter by ${service}` : ''}
                        >
                          <span className="text-hacker-green/70">{service}:</span>
                          <span className="text-hacker-green font-bold ml-1">{count}</span>
                        </button>
                      );
                    })}
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="text-red-400 text-sm">Failed to load stats</div>
        )}
      </div>

      {/* Important Logs Section - Highlighted */}
      <div className="flex-shrink-0 p-4 border-b-2 border-red-500/50 bg-red-500/5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-bold text-red-400 glowing-text">
            🚨 IMPORTANT LOGS (Errors & Warnings)
          </h3>
          <div className="text-xs text-red-400/70">
            {importantLogs?.length || 0} errors (all errors shown)
          </div>
        </div>

        {importantLoading ? (
          <div className="text-hacker-green/50 text-sm">Loading important logs...</div>
        ) : importantLogs && importantLogs.length > 0 ? (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            <div className="text-xs text-red-400/70 mb-2">
              Showing {importantLogs.length} most recent errors (scroll to see more)
            </div>
            {importantLogs.map((log, idx) => {
              const style = getLevelStyle(log.level);
              return (
                <div
                  key={log.id || idx}
                  className={`p-3 border-2 ${style.border} ${style.bg} rounded-lg box-glow-lg`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-lg">{style.icon}</span>
                        <span className={`font-bold ${style.text} uppercase text-sm`}>
                          {log.level}
                        </span>
                        <span className="text-xs text-hacker-green/70">
                          {log.service || 'UNKNOWN'}
                        </span>
                        <span className="text-xs text-hacker-green/50">
                          {formatTime(log.timestamp)}
                        </span>
                      </div>
                      <div className={`${style.text} text-sm break-words`}>
                        {log.message}
                      </div>
                      {log.stack && (
                        <pre className="mt-2 text-xs text-red-300/70 font-mono overflow-x-auto">
                          {log.stack.substring(0, 200)}...
                        </pre>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-green-400 text-sm">✅ No errors found</div>
        )}
      </div>

      {/* Filter and Search Controls */}
      <div className="flex-shrink-0 p-4 border-b border-hacker-green/30 bg-black/50">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            placeholder="🔍 SEARCH LOGS..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="flex-1 min-w-[200px] bg-black border border-hacker-green px-3 py-2 rounded text-sm focus:outline-none focus:ring-2 focus:ring-hacker-green"
          />
          <select
            value={logFilter}
            onChange={(e) => setLogFilter(e.target.value)}
            className="bg-black border border-hacker-green px-3 py-2 rounded text-sm focus:outline-none focus:ring-2 focus:ring-hacker-green"
          >
            <option value="all">ALL LOGS</option>
            <option value="error">❌ ERRORS ONLY</option>
            <option value="warn">⚠️ WARNINGS ONLY</option>
            <option value="backend">🔧 BACKEND</option>
            <option value="frontend">🌐 FRONTEND</option>
            <option value="ml-service">🤖 ML SERVICE</option>
            <option value="redis">📦 REDIS</option>
            <option value="nginx">🌍 NGINX</option>
          </select>
          <button
            onClick={() => {
              setSearchTerm('');
              setLogFilter('all');
            }}
            className="px-3 py-2 bg-transparent border border-hacker-green rounded text-sm hover:bg-hacker-green hover:text-black transition-all"
          >
            CLEAR
          </button>
        </div>
      </div>

      {/* Regular Logs Section - Background */}
      <div
        ref={containerRef}
        className="flex-1 overflow-y-auto p-4 space-y-2 bg-black/30"
      >
        {logsLoading ? (
          <div className="text-center text-hacker-green/50 py-8">
            Loading logs...
          </div>
        ) : displayLogs && displayLogs.length > 0 ? (
          <>
            {logFilter === 'error' && (
              <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded text-sm text-red-400">
                📊 Showing ALL {displayLogs.length} errors (no limit). Scroll to see all errors.
              </div>
            )}
            {displayLogs.map((log, idx) => {
            const style = getLevelStyle(log.level);
            const isImportant = log.level === 'error' || log.level === 'warn';
            
            return (
              <div
                key={log.id || idx}
                className={`p-2 border ${style.border} ${style.bg} rounded transition-all ${
                  isImportant
                    ? 'opacity-100 box-glow-lg'
                    : 'opacity-60 hover:opacity-100'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span>{style.icon}</span>
                      <span className={`text-xs font-bold ${style.text} uppercase`}>
                        {log.level}
                      </span>
                      <span className="text-xs text-hacker-green/60">
                        {log.service || 'UNKNOWN'}
                      </span>
                      <span className="text-xs text-hacker-green/40">
                        {formatTime(log.timestamp)}
                      </span>
                    </div>
                    <div className={`${style.text} text-xs break-words`}>
                      {log.message}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          </>
        ) : (
          <div className="text-center text-hacker-green/50 py-8">
            {searchTerm ? 'No logs match your search' : 'No logs available'}
          </div>
        )}
      </div>
    </div>
  );
};

export default EnhancedLogsViewer;

