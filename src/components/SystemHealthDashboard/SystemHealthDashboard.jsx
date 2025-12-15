import React from 'react';
import { useQuery } from '@tanstack/react-query';

/**
 * System Health Dashboard
 * 
 * Displays comprehensive system health status including:
 * - Overall health status
 * - Component health (ML service, GPU, Redis, etc.)
 * - Healing actions log
 * - Data freshness for all components
 */
const SystemHealthDashboard = () => {
  // Fetch overall health status
  const { data: healthData, isLoading } = useQuery({
    queryKey: ['system-health'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/ml/health');
        if (!response.ok) throw new Error('Failed to fetch health status');
        return await response.json();
      } catch (error) {
        return null;
      }
    },
    staleTime: 0, // Always consider stale - fetch fresh data immediately
    refetchInterval: 10000, // Refresh every 10 seconds for real-time updates
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });

  // Fetch healing log
  const { data: healingLog } = useQuery({
    queryKey: ['healing-log'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/redis/key/ml:healing:log');
        if (!response.ok) return [];
        const data = await response.json();
        const logData = data.value ? JSON.parse(data.value) : [];
        return Array.isArray(logData) ? logData : [];
      } catch (error) {
        return [];
      }
    },
    staleTime: 0,
    refetchInterval: 30000, // Refresh every 30 seconds
    refetchOnMount: true,
  });

  const getStatusColor = (status) => {
    switch (status) {
      case 'green':
        return 'bg-green-500';
      case 'yellow':
        return 'bg-yellow-500';
      case 'red':
        return 'bg-red-500';
      default:
        return 'bg-gray-500';
    }
  };

  const getStatusBorderColor = (status) => {
    switch (status) {
      case 'green':
        return 'border-green-500';
      case 'yellow':
        return 'border-yellow-500';
      case 'red':
        return 'border-red-500';
      default:
        return 'border-gray-500';
    }
  };

  const formatTimestamp = (timestamp) => {
    if (!timestamp) return 'N/A';
    const date = new Date(timestamp);
    return date.toLocaleTimeString();
  };

  if (isLoading) {
    return (
      <div className="p-4 text-center text-gray-400">
        Loading health status...
      </div>
    );
  }

  if (!healthData) {
    return (
      <div className="p-4 text-center text-red-400 border-2 border-red-500 rounded-lg">
        ⚠️ Health status not available
      </div>
    );
  }

  const overallStatus = healthData.overall || 'unknown';
  const components = healthData.components || {};

  return (
    <div className="p-4 space-y-4">
      {/* Overall Health Status */}
      <div className={`border-2 ${getStatusBorderColor(overallStatus)} rounded-lg p-4 bg-black`}>
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">System Health</h2>
          <div className={`w-4 h-4 rounded-full ${getStatusColor(overallStatus)}`}></div>
        </div>
        <p className="text-gray-400 mt-2">
          Status: <span className={`font-bold ${overallStatus === 'green' ? 'text-green-400' : overallStatus === 'yellow' ? 'text-yellow-400' : 'text-red-400'}`}>
            {overallStatus.toUpperCase()}
          </span>
        </p>
        <p className="text-xs text-gray-500 mt-1">
          Last updated: {formatTimestamp(healthData.lastUpdate)}
        </p>
      </div>

      {/* Component Health */}
      <div className="space-y-2">
        <h3 className="text-lg font-semibold text-white">Component Status</h3>
        {Object.entries(components).map(([componentName, componentData]) => {
          const status = componentData.status || 'unknown';
          return (
            <div
              key={componentName}
              className={`border-2 ${getStatusBorderColor(status)} rounded-lg p-3 bg-black`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={`w-3 h-3 rounded-full ${getStatusColor(status)}`}></div>
                  <span className="font-semibold text-white capitalize">
                    {componentName.replace('_', ' ')}
                  </span>
                </div>
                <span className={`text-xs font-bold ${status === 'green' ? 'text-green-400' : status === 'yellow' ? 'text-yellow-400' : 'text-red-400'}`}>
                  {status.toUpperCase()}
                </span>
              </div>
              <p className="text-sm text-gray-400 mt-1">
                {componentData.message || 'No message'}
              </p>
              {componentData.age_seconds !== undefined && (
                <p className="text-xs text-gray-500 mt-1">
                  Age: {componentData.age_seconds.toFixed(1)}s
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Healing Actions Log */}
      {healingLog && healingLog.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-lg font-semibold text-white">Recent Healing Actions</h3>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {healingLog.slice(-10).reverse().map((entry, idx) => (
              <div
                key={idx}
                className="border-2 border-gray-600 rounded-lg p-3 bg-black"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-white">
                    {formatTimestamp(entry.timestamp)}
                  </span>
                  <span className={`text-xs font-bold ${entry.status === 'healing' ? 'text-yellow-400' : entry.status === 'healthy' ? 'text-green-400' : 'text-gray-400'}`}>
                    {entry.status?.toUpperCase() || 'UNKNOWN'}
                  </span>
                </div>
                {entry.issues_detected && entry.issues_detected.length > 0 && (
                  <div className="mt-2">
                    <p className="text-xs text-gray-400">Issues:</p>
                    <ul className="list-disc list-inside text-xs text-gray-500 ml-2">
                      {entry.issues_detected.map((issue, i) => (
                        <li key={i}>{issue.component}: {issue.message}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {entry.healing_actions && entry.healing_actions.length > 0 && (
                  <div className="mt-2">
                    <p className="text-xs text-green-400">Actions taken:</p>
                    <ul className="list-disc list-inside text-xs text-gray-500 ml-2">
                      {entry.healing_actions.map((action, i) => (
                        <li key={i}>{action.action}: {action.message}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default SystemHealthDashboard;








