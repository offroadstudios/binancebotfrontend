import React from 'react';
import { useQuery } from '@tanstack/react-query';

const SystemResourcesDetails = ({ resources: initialResources }) => {
  // Fetch resources in real-time (every 2 seconds)
  const { data: resources } = useQuery({
    queryKey: ['system-resources'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/system/resources');
        if (!response.ok) throw new Error('Failed to fetch system resources');
        return response.json();
      } catch (error) {
        console.error('Error fetching system resources:', error);
        return initialResources || {
          cpu: { usagePercent: 0, cores: 18 },
          memory: { usagePercent: 0, totalGB: 220, usedGB: 0 },
          gpu: { usagePercent: 0, memoryUsagePercent: 0, memoryTotalGB: 12, available: false },
        };
      }
    },
    staleTime: 1000,
    refetchInterval: 2000, // Update every 2 seconds for real-time monitoring
    retry: 2,
    initialData: initialResources, // Use initial data if provided
  });

  const getColor = (usage) => {
    if (usage >= 90) return { bg: 'bg-red-500', border: 'border-red-400', text: 'text-red-400' };
    if (usage >= 70) return { bg: 'bg-yellow-500', border: 'border-yellow-400', text: 'text-yellow-400' };
    return { bg: 'bg-green-500', border: 'border-green-400', text: 'text-green-400' };
  };

  const cpuUsage = resources?.cpu?.usagePercent || 0;
  const memoryUsage = resources?.memory?.usagePercent || 0;
  const gpuUsage = resources?.gpu?.usagePercent || 0;
  const gpuMemoryUsage = resources?.gpu?.memoryUsagePercent || 0;

  const cpuColors = getColor(cpuUsage);
  const memoryColors = getColor(memoryUsage);
  const gpuColors = getColor(gpuUsage);
  const gpuMemColors = getColor(gpuMemoryUsage);

  return (
    <div className="h-full overflow-auto space-y-4 p-4">
      {/* Header */}
      <div className="border-2 border-hacker-green rounded-lg p-4 bg-black/50">
        <h3 className="text-hacker-green font-hacker font-bold text-lg mb-2">
          💻 System Resources
        </h3>
        <div className="text-xs text-gray-400 font-mono">
          Real-time monitoring • Updates every 2 seconds
        </div>
      </div>

      {/* CPU Details */}
      <div className="border-2 border-hacker-green rounded-lg p-4 bg-black/50">
        <h4 className="text-hacker-green font-hacker font-bold text-base mb-3 flex items-center justify-between">
          <span>🖥️ CPU</span>
          <span className={`text-lg font-mono ${cpuColors.text}`}>
            {cpuUsage.toFixed(1)}%
          </span>
        </h4>
        
        {/* CPU Usage Bar */}
        <div className="relative h-6 bg-black border-2 border-hacker-green rounded overflow-hidden mb-4">
          <div
            className={`absolute top-0 left-0 h-full ${cpuColors.bg} transition-all duration-300`}
            style={{ width: `${Math.min(100, Math.max(0, cpuUsage))}%` }}
          />
          <div className="absolute inset-0 flex items-center justify-center text-xs font-bold text-hacker-green">
            {cpuUsage.toFixed(1)}%
          </div>
        </div>

        {/* CPU Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
          <div>
            <span className="text-gray-400">Total Cores:</span>
            <div className="text-lg font-bold text-hacker-green mt-1 font-mono">
              {resources?.cpu?.cores || 18}
            </div>
          </div>
          <div>
            <span className="text-gray-400">Used Cores:</span>
            <div className="text-lg font-bold text-hacker-green mt-1 font-mono">
              {resources?.cpu?.usedCores?.toFixed(1) || '0.0'}
            </div>
          </div>
          <div>
            <span className="text-gray-400">Available Cores:</span>
            <div className="text-lg font-bold text-green-400 mt-1 font-mono">
              {((resources?.cpu?.cores || 18) - (resources?.cpu?.usedCores || 0)).toFixed(1)}
            </div>
          </div>
          {resources?.cpu?.model && (
            <div className="col-span-2 md:col-span-3">
              <span className="text-gray-400">Model:</span>
              <div className="text-xs font-mono text-hacker-green mt-1 break-all">
                {resources.cpu.model}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Memory (RAM) Details */}
      <div className="border-2 border-hacker-green rounded-lg p-4 bg-black/50">
        <h4 className="text-hacker-green font-hacker font-bold text-base mb-3 flex items-center justify-between">
          <span>💾 RAM</span>
          <span className={`text-lg font-mono ${memoryColors.text}`}>
            {memoryUsage.toFixed(1)}%
          </span>
        </h4>
        
        {/* Memory Usage Bar */}
        <div className="relative h-6 bg-black border-2 border-hacker-green rounded overflow-hidden mb-4">
          <div
            className={`absolute top-0 left-0 h-full ${memoryColors.bg} transition-all duration-300`}
            style={{ width: `${Math.min(100, Math.max(0, memoryUsage))}%` }}
          />
          <div className="absolute inset-0 flex items-center justify-center text-xs font-bold text-hacker-green">
            {memoryUsage.toFixed(1)}%
          </div>
        </div>

        {/* Memory Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
          <div>
            <span className="text-gray-400">Total Memory:</span>
            <div className="text-lg font-bold text-hacker-green mt-1 font-mono">
              {resources?.memory?.totalGB?.toFixed(1) || '220.0'} GB
            </div>
          </div>
          <div>
            <span className="text-gray-400">Used Memory:</span>
            <div className="text-lg font-bold text-red-400 mt-1 font-mono">
              {resources?.memory?.usedGB?.toFixed(1) || '0.0'} GB
            </div>
          </div>
          <div>
            <span className="text-gray-400">Available Memory:</span>
            <div className="text-lg font-bold text-green-400 mt-1 font-mono">
              {((resources?.memory?.totalGB || 220) - (resources?.memory?.usedGB || 0)).toFixed(1)} GB
            </div>
          </div>
        </div>
      </div>

      {/* GPU Details */}
      <div className="border-2 border-hacker-green rounded-lg p-4 bg-black/50">
        <h4 className="text-hacker-green font-hacker font-bold text-base mb-3 flex items-center justify-between">
          <span>🎮 GPU</span>
          {resources?.gpu?.available ? (
            <span className={`text-lg font-mono ${gpuColors.text}`}>
              {gpuUsage.toFixed(1)}%
            </span>
          ) : (
            <span className="text-sm text-gray-500">Not Available</span>
          )}
        </h4>

        {resources?.gpu?.available ? (
          <>
            {/* GPU Usage Bar */}
            <div className="relative h-6 bg-black border-2 border-hacker-green rounded overflow-hidden mb-4">
              <div
                className={`absolute top-0 left-0 h-full ${gpuColors.bg} transition-all duration-300`}
                style={{ width: `${Math.min(100, Math.max(0, gpuUsage))}%` }}
              />
              <div className="absolute inset-0 flex items-center justify-center text-xs font-bold text-hacker-green">
                {gpuUsage.toFixed(1)}%
              </div>
            </div>

            {/* GPU Memory Usage Bar */}
            <div className="mb-3">
              <div className="flex justify-between items-center mb-1">
                <span className="text-sm text-gray-400">GPU Memory:</span>
                <span className={`text-sm font-mono ${gpuMemColors.text}`}>
                  {gpuMemoryUsage.toFixed(1)}%
                </span>
              </div>
              <div className="relative h-6 bg-black border-2 border-hacker-green rounded overflow-hidden">
                <div
                  className={`absolute top-0 left-0 h-full ${gpuMemColors.bg} transition-all duration-300`}
                  style={{ width: `${Math.min(100, Math.max(0, gpuMemoryUsage))}%` }}
                />
                <div className="absolute inset-0 flex items-center justify-center text-xs font-bold text-hacker-green">
                  {gpuMemoryUsage.toFixed(1)}%
                </div>
              </div>
            </div>

            {/* GPU Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
              <div>
                <span className="text-gray-400">Total GPU Memory:</span>
                <div className="text-lg font-bold text-hacker-green mt-1 font-mono">
                  {resources?.gpu?.memoryTotalGB || 12} GB
                </div>
              </div>
              <div>
                <span className="text-gray-400">Used GPU Memory:</span>
                <div className="text-lg font-bold text-red-400 mt-1 font-mono">
                  {resources?.gpu?.memoryUsedGB?.toFixed(1) || '0.0'} GB
                </div>
              </div>
              <div>
                <span className="text-gray-400">Available GPU Memory:</span>
                <div className="text-lg font-bold text-green-400 mt-1 font-mono">
                  {((resources?.gpu?.memoryTotalGB || 12) - (resources?.gpu?.memoryUsedGB || 0)).toFixed(1)} GB
                </div>
              </div>
              {resources?.gpu?.name && (
                <div className="col-span-2 md:col-span-3">
                  <span className="text-gray-400">GPU Name:</span>
                  <div className="text-xs font-mono text-hacker-green mt-1 break-all">
                    {resources.gpu.name}
                  </div>
                </div>
              )}
              {resources?.gpu?.temperature !== undefined && (
                <div>
                  <span className="text-gray-400">Temperature:</span>
                  <div className={`text-lg font-bold mt-1 font-mono ${
                    resources.gpu.temperature > 80 ? 'text-red-400' : 
                    resources.gpu.temperature > 60 ? 'text-yellow-400' : 'text-green-400'
                  }`}>
                    {resources.gpu.temperature.toFixed(1)}°C
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="text-center py-8 text-gray-500">
            <div className="text-4xl mb-2">🎮</div>
            <div className="text-sm">GPU monitoring not available</div>
            <div className="text-xs mt-1">No GPU detected or monitoring disabled</div>
          </div>
        )}
      </div>

      {/* Additional System Info */}
      {(resources?.loadAverage || resources?.uptime) && (
        <div className="border-2 border-hacker-green rounded-lg p-4 bg-black/50">
          <h4 className="text-hacker-green font-hacker font-bold text-base mb-3">
            📊 System Info
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            {resources?.loadAverage && Array.isArray(resources.loadAverage) && (
              <div>
                <span className="text-gray-400">Load Average:</span>
                <div className="text-xs font-mono text-hacker-green mt-1">
                  {resources.loadAverage.map((load, idx) => (
                    <span key={idx} className="mr-2">
                      {load.toFixed(2)}{idx < resources.loadAverage.length - 1 ? ',' : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {resources?.uptime && (
              <div>
                <span className="text-gray-400">Uptime:</span>
                <div className="text-sm font-mono text-hacker-green mt-1">
                  {(() => {
                    const hours = Math.floor(resources.uptime / 3600);
                    const minutes = Math.floor((resources.uptime % 3600) / 60);
                    const days = Math.floor(hours / 24);
                    const hoursRemainder = hours % 24;
                    if (days > 0) return `${days}d ${hoursRemainder}h ${minutes}m`;
                    if (hours > 0) return `${hours}h ${minutes}m`;
                    return `${Math.floor(resources.uptime)}s`;
                  })()}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Last Updated */}
      <div className="text-center text-xs text-gray-500 font-mono">
        Last updated: {new Date().toLocaleTimeString()}
      </div>
    </div>
  );
};

export default SystemResourcesDetails;





