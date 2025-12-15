import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

const ServiceDetails = ({ serviceName }) => {
  const [actionLoading, setActionLoading] = useState(null);
  const [followLogs, setFollowLogs] = useState(true);
  const logsEndRef = useRef(null);

  const queryClient = useQueryClient();

  // Fetch service status
  const { data: servicesStatus } = useQuery({
    queryKey: ['systemServicesStatus'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/system-services/status');
        if (response.ok) {
          return response.json();
        }
      } catch (e) {
        console.debug('Service status endpoint not available');
      }
      // Return default status
      return {
        services: [{
          name: serviceName,
          status: 'unknown',
          pid: null,
          port: null,
        }],
      };
    },
    refetchInterval: 2000,
    staleTime: 1000,
  });

  const service = servicesStatus?.services?.find(s => s.name === serviceName) || {
    name: serviceName,
    status: 'unknown',
    pid: null,
    port: null,
  };

  const isRunning = service.status === 'running';

  // Fetch service logs - try multiple sources
  const { data: logsData, isLoading: logsLoading, error: logsError } = useQuery({
    queryKey: ['serviceLogs', serviceName, followLogs],
    queryFn: async () => {
      // Try backend system-services route first (this is the primary source)
      try {
        // Safely encode service name to prevent URI malformed errors
        let encodedServiceName;
        try {
          encodedServiceName = encodeURIComponent(serviceName || '');
          // Validate it can be decoded (catches malformed URIs)
          decodeURIComponent(encodedServiceName);
        } catch (e) {
          console.error(`[ServiceDetails] Invalid service name for URL encoding: ${serviceName}`, e);
          // Fallback: sanitize service name
          encodedServiceName = (serviceName || '').replace(/[^\w\s-]/g, '').trim() || 'unknown';
          encodedServiceName = encodeURIComponent(encodedServiceName);
        }
        
        const response = await fetch(`/api/system-services/${encodedServiceName}/logs?limit=200&follow=${followLogs}`, {
          signal: AbortSignal.timeout(10000), // Increased timeout to 10 seconds
        });
        if (response.ok) {
          const data = await response.json();
          console.log(`[ServiceDetails] Received logs data for ${serviceName}:`, {
            service: data.service,
            logsCount: data.logs?.length || 0,
            source: data.source,
            hasError: !!data.error,
          });
          // Return data even if logs array is empty (so we can show the source)
          if (data && typeof data === 'object') {
            return {
              service: data.service || serviceName,
              logs: Array.isArray(data.logs) ? data.logs : [],
              source: data.source || 'file',
              path: data.path || null,
              error: data.error || null,
            };
          }
        } else {
          const errorText = await response.text();
          console.error(`[ServiceDetails] Logs endpoint error for ${serviceName}:`, response.status, errorText);
          // Don't throw - let it fall through to try Redis fallback or return empty
        }
      } catch (e) {
        console.warn(`[ServiceDetails] System services logs endpoint failed for ${serviceName}:`, e.message);
        // Don't throw - let it fall through to try Redis fallback or return empty
      }
      
      // Fallback: try Redis logger via services route (only if it has logs)
      try {
        const response = await fetch(`/api/services/${serviceName}/logs`, {
          signal: AbortSignal.timeout(2000),
        });
        if (response.ok) {
          const data = await response.json();
          // Transform to expected format
          const allLogs = [
            ...(data.errors || []).map((log, idx) => ({ 
              id: `error-${idx}`,
              timestamp: log.timestamp || new Date().toISOString(),
              message: log.message || JSON.stringify(log),
              level: 'error' 
            })),
            ...(data.warnings || []).map((log, idx) => ({ 
              id: `warn-${idx}`,
              timestamp: log.timestamp || new Date().toISOString(),
              message: log.message || JSON.stringify(log),
              level: 'warn' 
            })),
            ...(data.info || []).map((log, idx) => ({ 
              id: `info-${idx}`,
              timestamp: log.timestamp || new Date().toISOString(),
              message: log.message || JSON.stringify(log),
              level: 'info' 
            })),
          ];
          // Only return Redis logs if we actually have logs
          if (allLogs.length > 0) {
            return {
              service: serviceName,
              logs: allLogs.slice(0, 200),
              source: 'redis',
            };
          }
          // If Redis has no logs, don't use it as fallback - let it fall through to file logs
        }
      } catch (e) {
        console.debug('Redis logs not available');
      }
      
      // If we get here, both endpoints failed or returned empty
      console.warn(`[ServiceDetails] No logs available for ${serviceName} from any source`);
      return {
        service: serviceName,
        logs: [],
        source: 'none',
        error: 'No logs available. The service may not be logging, or log files are not accessible. Please check the backend server logs.',
      };
    },
    refetchInterval: followLogs ? 2000 : false,
    staleTime: 1000,
    enabled: true, // Always try to fetch logs
    retry: 1,
  });

  // Scroll to bottom when new logs arrive
  useEffect(() => {
    if (logsEndRef.current && followLogs) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logsData, followLogs]);

  // Control service mutation
  const controlMutation = useMutation({
    mutationFn: async (action) => {
      try {
        const encodedServiceName = encodeURIComponent(serviceName);
        const response = await fetch(`/api/system-services/${encodedServiceName}/control`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action }),
        });
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
          throw new Error(errorData.error || `HTTP ${response.status}: Failed to ${action} service`);
        }
        return response.json();
      } catch (error) {
        // If endpoint doesn't exist, provide helpful message
        if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
          throw new Error(`Service control endpoint not available. Please restart the backend server to enable service control.`);
        }
        throw error;
      }
    },
    onSuccess: (data) => {
      // Refetch status after action
      setTimeout(() => {
        queryClient.invalidateQueries(['systemServicesStatus']);
        queryClient.invalidateQueries(['serviceLogs', serviceName]);
      }, 2000);
      setActionLoading(null);
    },
    onError: (error) => {
      console.error('Error controlling service:', error);
      setActionLoading(null);
      // Show error in a better way
      alert(`Error: ${error.message}\n\nNote: Service control requires the backend server to be restarted to load the new routes.`);
    },
  });

  const handleAction = async (action) => {
    if (!confirm(`Are you sure you want to ${action} ${serviceName}?`)) {
      return;
    }
    setActionLoading(action);
    controlMutation.mutate(action);
  };

  const logs = logsData?.logs || [];
  const logSource = logsData?.source || 'none';

  // Debug: Log when data changes
  useEffect(() => {
    console.log(`[ServiceDetails ${serviceName}] Logs data updated:`, {
      hasData: !!logsData,
      logsCount: logs.length,
      source: logSource,
      error: logsData?.error,
      path: logsData?.path,
    });
  }, [logsData, serviceName, logs.length, logSource]);

  return (
    <div className="h-full flex flex-col bg-black border-2 border-hacker-green rounded-lg overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-green-600 to-green-800 text-white p-3 text-center flex-shrink-0">
        <h2 className="text-lg font-bold">🔧 {serviceName} Service</h2>
        <p className="text-xs opacity-80">
          Status: <span className={isRunning ? 'text-green-300' : 'text-red-300'}>
            {service.status.toUpperCase()}
          </span>
          {service.pid && ` | PID: ${service.pid}`}
          {service.port && ` | Port: ${service.port}`}
        </p>
      </div>

      {/* Control Buttons */}
      <div className="flex-shrink-0 p-3 border-b border-hacker-green bg-gray-900">
        <div className="flex gap-2 justify-center flex-wrap">
          {!isRunning ? (
            <button
              onClick={() => handleAction('start')}
              disabled={actionLoading === 'start'}
              className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-bold"
            >
              {actionLoading === 'start' ? 'Starting...' : '▶ Start'}
            </button>
          ) : (
            <>
              <button
                onClick={() => handleAction('stop')}
                disabled={actionLoading === 'stop'}
                className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-bold"
              >
                {actionLoading === 'stop' ? 'Stopping...' : '⏹ Stop'}
              </button>
              <button
                onClick={() => handleAction('restart')}
                disabled={actionLoading === 'restart'}
                className="px-4 py-2 bg-yellow-600 text-white rounded hover:bg-yellow-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-bold"
              >
                {actionLoading === 'restart' ? 'Restarting...' : '🔄 Restart'}
              </button>
            </>
          )}
        </div>
        {controlMutation.isError && (
          <div className="mt-2 text-red-400 text-xs text-center">
            Error: {controlMutation.error?.message}
          </div>
        )}
        {controlMutation.isSuccess && (
          <div className="mt-2 text-green-400 text-xs text-center">
            {controlMutation.data?.message || 'Action completed successfully'}
          </div>
        )}
      </div>

      {/* Logs Section */}
      <div className="flex-1 flex flex-col overflow-hidden bg-gray-900">
        <div className="flex-shrink-0 p-2 border-b border-gray-700 flex items-center justify-between bg-black">
          <div className="text-xs text-gray-400">
            Logs Source: <span className="text-hacker-green font-mono">{logSource}</span>
            {logsData?.path && (
              <span className="ml-2 text-gray-500">({logsData.path})</span>
            )}
            {logsError && (
              <span className="ml-2 text-red-400">Error: {logsError.message}</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1 text-xs text-gray-400 cursor-pointer">
              <input
                type="checkbox"
                checked={followLogs}
                onChange={(e) => setFollowLogs(e.target.checked)}
                className="w-3 h-3"
              />
              <span>Follow</span>
            </label>
            <button
              onClick={() => queryClient.invalidateQueries(['serviceLogs', serviceName])}
              className="px-2 py-1 text-xs bg-gray-700 text-hacker-green rounded hover:bg-gray-600 transition-colors"
            >
              Refresh
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 font-mono text-xs">
        {logsLoading ? (
            <div className="text-center p-6 text-hacker-green">
              <div className="w-6 h-6 border-2 border-hacker-green border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
              Loading logs...
            </div>
          ) : logs.length === 0 ? (
            <div className="text-center p-6 text-gray-500">
              {logsData?.error ? (
                <>
                  <div className="text-yellow-400 mb-2 font-bold">{logsData.error}</div>
                  <div className="text-xs text-gray-400 mt-2">
                    To enable logs and service control, restart the backend server.
                  </div>
                </>
              ) : (
                <>
                  <div className="text-lg mb-2">No logs available yet.</div>
                  {logSource === 'none' && (
                    <div className="mt-2 text-xs text-yellow-400">
                      Log source not configured for this service.
                    </div>
                  )}
                  <div className="mt-4 text-xs text-gray-500">
                    Logs will appear here once the service starts generating output.
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="space-y-0.5 font-mono text-xs">
              {logs.map((log, index) => {
                const isError = log.level === 'error' || 
                  (log.message && (
                    log.message.toLowerCase().includes('error') || 
                    log.message.includes('❌') ||
                    log.message.includes('failed')
                  ));
                const isWarn = log.level === 'warn' || 
                  (log.message && (
                    log.message.toLowerCase().includes('warn') || 
                    log.message.includes('⚠️') ||
                    log.message.includes('warning')
                  ));
                const isInfo = log.level === 'info' || !isError && !isWarn;
                
                // Strip ANSI color codes from log messages
                const cleanMessage = (log.message || JSON.stringify(log))
                  .replace(/\x1b\[[0-9;]*m/g, '')
                  .replace(/\u001b\[[0-9;]*m/g, '');
                
                return (
                  <div
                    key={log.id || `log-${index}`}
                    className={`
                      p-2 rounded border-l-2
                      ${isError ? 'bg-red-900/20 border-red-500 text-red-200' : 
                        isWarn ? 'bg-yellow-900/20 border-yellow-500 text-yellow-200' : 
                        'bg-gray-800/30 border-gray-600 text-gray-300'}
                      hover:bg-opacity-50 transition-colors
                      break-words
                    `}
                  >
                    <div className="flex items-start gap-2">
                      {log.timestamp && (
                        <span className="text-gray-500 text-2xs whitespace-nowrap flex-shrink-0 mt-0.5">
                          {new Date(log.timestamp).toLocaleTimeString()}
                        </span>
                      )}
                      <span className={`
                        flex-1
                        ${isError ? 'text-red-300' : isWarn ? 'text-yellow-300' : 'text-gray-300'}
                      `}>
                        {cleanMessage}
                      </span>
                    </div>
                  </div>
                );
              })}
              <div ref={logsEndRef} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ServiceDetails;

