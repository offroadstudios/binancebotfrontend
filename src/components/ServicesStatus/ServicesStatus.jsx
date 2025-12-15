import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';

const ServicesStatus = () => {
  const [selectedService, setSelectedService] = useState(null);
  const [expandedServices, setExpandedServices] = useState(new Set());

  // Fetch services status
  const { data: servicesData, isLoading, error } = useQuery({
    queryKey: ['services-status'],
    queryFn: async () => {
      const response = await fetch('/api/services/status');
      if (!response.ok) throw new Error('Failed to fetch services status');
      return response.json();
    },
    refetchInterval: 10000, // Refresh every 10 seconds (reduced from 2s for performance)
    staleTime: 5000,
  });

  // Fetch service-specific logs when a service is selected
  const { data: serviceLogs } = useQuery({
    queryKey: ['service-logs', selectedService],
    queryFn: async () => {
      if (!selectedService) return null;
      const response = await fetch(`/api/services/${encodeURIComponent(selectedService)}/logs`);
      if (!response.ok) throw new Error('Failed to fetch service logs');
      return response.json();
    },
    enabled: !!selectedService,
    refetchInterval: 10000, // Refresh every 10 seconds (reduced from 2s for performance)
  });

  const toggleService = (serviceName) => {
    setExpandedServices(prev => {
      const newSet = new Set(prev);
      if (newSet.has(serviceName)) {
        newSet.delete(serviceName);
      } else {
        newSet.add(serviceName);
      }
      return newSet;
    });
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'operational':
        return <span className="text-green-400 font-bold">✓</span>;
      case 'warning':
        return <span className="text-yellow-400 font-bold">⚠</span>;
      case 'error':
        return <span className="text-red-400 font-bold">✗</span>;
      case 'initializing':
        return <span className="text-blue-400 font-bold animate-pulse">⟳</span>;
      case 'not_initialized':
        return <span className="text-orange-400 font-bold">○</span>;
      case 'not_available':
        return <span className="text-gray-500 font-bold">—</span>;
      default:
        return <span className="text-gray-400 font-bold">?</span>;
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'operational':
        return <span className="px-2 py-1 bg-green-500/20 text-green-400 border border-green-400 rounded text-xs font-hacker">Operational</span>;
      case 'warning':
        return <span className="px-2 py-1 bg-yellow-500/20 text-yellow-400 border border-yellow-400 rounded text-xs font-hacker">Warning</span>;
      case 'error':
        return <span className="px-2 py-1 bg-red-500/20 text-red-400 border border-red-400 rounded text-xs font-hacker">Error</span>;
      case 'initializing':
        return <span className="px-2 py-1 bg-blue-500/20 text-blue-400 border border-blue-400 rounded text-xs font-hacker animate-pulse">Initializing</span>;
      case 'not_initialized':
        return <span className="px-2 py-1 bg-orange-500/20 text-orange-400 border border-orange-400 rounded text-xs font-hacker">Not Initialized</span>;
      case 'not_available':
        return <span className="px-2 py-1 bg-gray-500/20 text-gray-400 border border-gray-400 rounded text-xs font-hacker">Not Available</span>;
      default:
        return <span className="px-2 py-1 bg-gray-500/20 text-gray-400 border border-gray-400 rounded text-xs font-hacker">Unknown</span>;
    }
  };

  const formatTimeAgo = (timestamp) => {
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

  const formatCurrency = (value) => {
    if (value === null || value === undefined || Number.isNaN(Number(value))) {
      return 'N/A';
    }
    return `$${Number(value).toFixed(2)}`;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-hacker-green font-hacker">Loading services status...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-red-400 font-hacker">Error loading services status: {error.message}</div>
      </div>
    );
  }

  const services = servicesData?.services || [];

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="mb-4 p-3 border-2 border-hacker-green rounded bg-black/50">
        <div className="text-xl font-bold mb-2 text-hacker-green">⚙️ Services Status</div>
        <div className="text-sm text-gray-300">
          Total: {services.length} | 
          Operational: {services.filter(s => s.status === 'operational').length} | 
          Errors: {services.filter(s => s.status === 'error').length} | 
          Warnings: {services.filter(s => s.status === 'warning').length}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="space-y-2">
          {services.map((service, index) => {
            const isExpanded = expandedServices.has(service.name);
            const hasIssues = service.errors.length > 0 || service.warnings.length > 0;
            const readiness = service.readiness || null;
            const blockerEntries = readiness?.blockerCounts
              ? Object.entries(readiness.blockerCounts)
              : [];
            const lastLoopTimestamp = readiness?.lastDecisionLoopAt
              ? readiness.lastDecisionLoopAt
              : readiness?.lastDecisionLoopAgoMs
              ? Date.now() - readiness.lastDecisionLoopAgoMs
              : null;

            return (
              <div
                key={index}
                className={`border-2 rounded-lg bg-black/30 hover:bg-black/50 transition-colors ${
                  service.status === 'error' ? 'border-red-400' :
                  service.status === 'warning' ? 'border-yellow-400' :
                  service.status === 'initializing' ? 'border-blue-400' :
                  service.status === 'operational' ? 'border-green-400' :
                  'border-hacker-green'
                }`}
              >
                <div
                  className="p-4 cursor-pointer flex items-center justify-between"
                  onClick={() => {
                    toggleService(service.name);
                    if (hasIssues) {
                      setSelectedService(service.name);
                    }
                  }}
                >
                  <div className="flex items-center gap-3 flex-1">
                    {isExpanded ? (
                      <span className="text-hacker-green font-bold">▼</span>
                    ) : (
                      <span className="text-hacker-green font-bold">▶</span>
                    )}
                    {getStatusIcon(service.status)}
                    <div className="flex-1">
                      <div className="text-lg font-bold text-hacker-green">{service.name}</div>
                      <div className="text-sm text-gray-300">
                        {service.exists ? 'Available' : 'Not Available'} | 
                        {service.initialized ? ' Initialized' : ' Not Initialized'}
                        {service.functions.length > 0 && ` | ${service.functions.length} functions`}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {getStatusBadge(service.status)}
                    {hasIssues && (
                      <span className="px-2 py-1 bg-red-500/20 text-red-400 border border-red-400 rounded text-xs font-hacker">
                        {service.errors.length} error{service.errors.length !== 1 ? 's' : ''}
                      </span>
                    )}
                    {service.warnings.length > 0 && (
                      <span className="px-2 py-1 bg-yellow-500/20 text-yellow-400 border border-yellow-400 rounded text-xs font-hacker">
                        {service.warnings.length} warning{service.warnings.length !== 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-4 pb-4 space-y-3 border-t border-hacker-green/30">
                    {readiness && (
                      <div className="p-3 border border-hacker-green/30 rounded bg-black/20">
                        <div className="text-sm font-bold text-hacker-green mb-2">Readiness</div>
                        <div className="grid grid-cols-2 gap-2 text-xs text-gray-300">
                          <div>
                            <span className="text-gray-400">Running:</span>{' '}
                            <span className={readiness.isRunning ? 'text-green-400' : 'text-red-400'}>
                              {readiness.isRunning ? 'Yes' : 'No'}
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-400">Short-term model:</span>{' '}
                            {readiness.shortTermModel?.loaded ? (
                              <span className="text-green-400">
                                {readiness.shortTermModel.version || 'loaded'}
                              </span>
                            ) : (
                              <span className="text-yellow-400">Not loaded</span>
                            )}
                          </div>
                          <div>
                            <span className="text-gray-400">Decision loop:</span>{' '}
                            {formatTimeAgo(lastLoopTimestamp)}
                          </div>
                          <div>
                            <span className="text-gray-400">Queue length:</span>{' '}
                            {readiness.queueLength ?? 0}
                          </div>
                          <div>
                            <span className="text-gray-400">Reserved balance:</span>{' '}
                            {formatCurrency(readiness.reservedBalance)}
                          </div>
                          <div>
                            <span className="text-gray-400">Blockers:</span>{' '}
                            {blockerEntries.reduce((acc, [, count]) => acc + count, 0)}
                          </div>
                        </div>
                        {blockerEntries.length > 0 && (
                          <div className="mt-2">
                            <div className="text-xs font-bold text-yellow-400 mb-1">
                              Recent blockers
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {blockerEntries.map(([blocker, count]) => (
                                <span
                                  key={blocker}
                                  className="px-2 py-1 bg-yellow-500/10 border border-yellow-400 text-yellow-300 rounded text-[10px] font-hacker"
                                >
                                  {blocker} ×{count}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Functions */}
                    {service.functions.length > 0 && (
                      <div>
                        <div className="text-sm font-bold text-hacker-green mb-2">Functions:</div>
                        <div className="grid grid-cols-2 gap-2">
                          {service.functions.map((func, funcIndex) => (
                            <div
                              key={funcIndex}
                              className="p-2 border border-hacker-green/30 rounded bg-black/20"
                            >
                              <div className="text-xs font-mono text-hacker-green">{func.name}</div>
                              <div className="text-xs text-gray-400">{func.status || 'available'}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Errors */}
                    {service.errors.length > 0 && (
                      <div>
                        <div className="text-sm font-bold text-red-400 mb-2 flex items-center gap-2">
                          <span>❌</span>
                          Errors ({service.errors.length}):
                        </div>
                        <div className="space-y-1 max-h-40 overflow-y-auto">
                          {service.errors.slice(0, 10).map((error, errorIndex) => (
                            <div
                              key={errorIndex}
                              className="p-2 border border-red-400/30 rounded bg-red-400/10 text-xs text-red-300 font-mono"
                            >
                              {typeof error === 'string' ? error : error.message || JSON.stringify(error)}
                            </div>
                          ))}
                          {service.errors.length > 10 && (
                            <div className="text-xs text-gray-400">...and {service.errors.length - 10} more</div>
                          )}
                        </div>
                        <button
                          className="mt-2 px-3 py-1 text-xs border border-red-400 rounded hover:bg-red-400/20 text-red-400"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedService(service.name);
                          }}
                        >
                          View All Logs
                        </button>
                      </div>
                    )}

                    {/* Warnings */}
                    {service.warnings.length > 0 && (
                      <div>
                        <div className="text-sm font-bold text-yellow-400 mb-2 flex items-center gap-2">
                          <span>⚠️</span>
                          Warnings ({service.warnings.length}):
                        </div>
                        <div className="space-y-1 max-h-40 overflow-y-auto">
                          {service.warnings.slice(0, 10).map((warning, warningIndex) => (
                            <div
                              key={warningIndex}
                              className="p-2 border border-yellow-400/30 rounded bg-yellow-400/10 text-xs text-yellow-300 font-mono"
                            >
                              {typeof warning === 'string' ? warning : warning.message || JSON.stringify(warning)}
                            </div>
                          ))}
                          {service.warnings.length > 10 && (
                            <div className="text-xs text-gray-400">...and {service.warnings.length - 10} more</div>
                          )}
                        </div>
                        <button
                          className="mt-2 px-3 py-1 text-xs border border-yellow-400 rounded hover:bg-yellow-400/20 text-yellow-400"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedService(service.name);
                          }}
                        >
                          View All Logs
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Service Logs Modal/Detail View */}
      {selectedService && serviceLogs && (
        <div className="mt-4 p-4 border-2 border-hacker-green rounded bg-black/50 max-h-64 overflow-hidden flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div className="text-lg font-bold text-hacker-green">
              📋 Logs for: {selectedService}
            </div>
            <button
              className="px-3 py-1 text-xs border border-hacker-green rounded hover:bg-hacker-green/20 text-hacker-green"
              onClick={() => setSelectedService(null)}
            >
              Close
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">
            <div className="space-y-2">
              {serviceLogs.errors && serviceLogs.errors.length > 0 && (
                <div>
                  <div className="text-sm font-bold text-red-400 mb-2">Errors:</div>
                  {serviceLogs.errors.slice(0, 20).map((log, index) => (
                    <div
                      key={index}
                      className="p-2 border border-red-400/30 rounded bg-red-400/10 text-xs text-red-300 mb-1"
                    >
                      <div className="font-mono">{log.message || JSON.stringify(log)}</div>
                      {log.timestamp && (
                        <div className="text-xs text-gray-400 mt-1">
                          {new Date(log.timestamp).toLocaleString()}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {serviceLogs.warnings && serviceLogs.warnings.length > 0 && (
                <div>
                  <div className="text-sm font-bold text-yellow-400 mb-2">Warnings:</div>
                  {serviceLogs.warnings.slice(0, 20).map((log, index) => (
                    <div
                      key={index}
                      className="p-2 border border-yellow-400/30 rounded bg-yellow-400/10 text-xs text-yellow-300 mb-1"
                    >
                      <div className="font-mono">{log.message || JSON.stringify(log)}</div>
                      {log.timestamp && (
                        <div className="text-xs text-gray-400 mt-1">
                          {new Date(log.timestamp).toLocaleString()}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {(!serviceLogs.errors || serviceLogs.errors.length === 0) &&
               (!serviceLogs.warnings || serviceLogs.warnings.length === 0) && (
                <div className="text-center text-gray-400 text-sm">
                  No errors or warnings for this service
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ServicesStatus;

