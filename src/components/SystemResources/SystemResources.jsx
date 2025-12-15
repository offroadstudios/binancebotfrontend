import React from 'react';
import { useQuery } from '@tanstack/react-query';

const SystemResources = () => {
  const { data: resources } = useQuery({
    queryKey: ['system-resources'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/system/resources');
        if (!response.ok) throw new Error('Failed to fetch system resources');
        return response.json();
      } catch (error) {
        console.error('Error fetching system resources:', error);
        return {
          cpu: { usagePercent: 0, cores: 18 },
          memory: { usagePercent: 0, totalGB: 220, usedGB: 0 },
          gpu: { usagePercent: 0, memoryUsagePercent: 0, memoryTotalGB: 12, available: false },
        };
      }
    },
    staleTime: 2000,
    refetchInterval: 5000, // Update every 5 seconds
    retry: 2,
  });

  const cpuUsage = resources?.cpu?.usagePercent || 0;
  const memoryUsage = resources?.memory?.usagePercent || 0;
  const gpuUsage = resources?.gpu?.usagePercent || 0;
  const gpuMemoryUsage = resources?.gpu?.memoryUsagePercent || 0;

  const getColor = (usage) => {
    if (usage >= 90) return 'bg-red-500';
    if (usage >= 70) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  const getBorderColor = (usage) => {
    if (usage >= 90) return 'border-red-400';
    if (usage >= 70) return 'border-yellow-400';
    return 'border-green-400';
  };

  return (
    <div className="w-full h-full p-1.5 flex flex-col gap-1.5 overflow-hidden">
      {/* CPU Usage */}
      <div className="flex flex-col gap-0.5">
        <div className="flex justify-between items-center">
          <span className="text-hacker-green text-[9px] font-bold">CPU</span>
          <span className="text-hacker-green text-[9px] font-mono">
            {cpuUsage.toFixed(1)}% | {resources?.cpu?.usedCores?.toFixed(1) || 0}/{resources?.cpu?.cores || 18} cores
          </span>
        </div>
        <div className="relative h-1.5 bg-black border border-hacker-green rounded overflow-hidden">
          <div
            className={`absolute top-0 left-0 h-full ${getColor(cpuUsage)} transition-all duration-300`}
            style={{ width: `${Math.min(100, Math.max(0, cpuUsage))}%` }}
          />
        </div>
      </div>

      {/* RAM Usage */}
      <div className="flex flex-col gap-0.5">
        <div className="flex justify-between items-center">
          <span className="text-hacker-green text-[9px] font-bold">RAM</span>
          <span className="text-hacker-green text-[9px] font-mono">
            {memoryUsage.toFixed(1)}% | {resources?.memory?.usedGB?.toFixed(1) || 0}/{resources?.memory?.totalGB?.toFixed(0) || 220} GB
          </span>
        </div>
        <div className="relative h-1.5 bg-black border border-hacker-green rounded overflow-hidden">
          <div
            className={`absolute top-0 left-0 h-full ${getColor(memoryUsage)} transition-all duration-300`}
            style={{ width: `${Math.min(100, Math.max(0, memoryUsage))}%` }}
          />
        </div>
      </div>

      {/* GPU Usage */}
      <div className="flex flex-col gap-0.5">
        <div className="flex justify-between items-center">
          <span className="text-hacker-green text-[9px] font-bold">GPU</span>
          <span className="text-hacker-green text-[9px] font-mono">
            {gpuUsage.toFixed(1)}% | {resources?.gpu?.memoryUsedGB?.toFixed(1) || 0}/{resources?.gpu?.memoryTotalGB || 12} GB
          </span>
        </div>
        <div className="relative h-1.5 bg-black border border-hacker-green rounded overflow-hidden">
          <div
            className={`absolute top-0 left-0 h-full ${getColor(gpuUsage)} transition-all duration-300`}
            style={{ width: `${Math.min(100, Math.max(0, gpuUsage))}%` }}
          />
        </div>
      </div>
    </div>
  );
};

export default React.memo(SystemResources);

