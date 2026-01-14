import React, { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

const ServiceStatusBoxes = () => {
  // State for current view mode
  const [viewMode, setViewMode] = useState('services'); // 'services', 'system', 'processes'

  // Fetch service status every 2 seconds - ONLY from API, NO fallbacks
  const { data: servicesStatus, isLoading } = useQuery({
    queryKey: ['systemServicesStatus'],
    queryFn: async () => {
      const response = await fetch('/api/system-services/status', {
        signal: AbortSignal.timeout(2000),
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      if (!data.services || !Array.isArray(data.services)) {
        throw new Error('Invalid response format');
      }
      return data;
    },
    refetchInterval: 2000,
    staleTime: 1000,
    retry: 1,
  });

  // Fetch system metrics every 5 seconds
  const { data: systemMetrics } = useQuery({
    queryKey: ['systemMetrics'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/system/metrics', {
          signal: AbortSignal.timeout(2000),
        });
        if (!response.ok) {
          // Return default metrics if endpoint doesn't exist
          return {
            cpu: { usage: 0, cores: 1 },
            memory: { used: 0, total: 1, percentage: 0 },
            disk: { used: 0, total: 1, percentage: 0 },
            network: { connections: 0, rx: 0, tx: 0 },
            processes: { total: 0, running: 0 },
            uptime: 0
          };
        }
        return response.json();
      } catch (error) {
        console.debug('System metrics endpoint not available');
        return {
          cpu: { usage: 0, cores: 1 },
          memory: { used: 0, total: 1, percentage: 0 },
          disk: { used: 0, total: 1, percentage: 0 },
          network: { connections: 0, rx: 0, tx: 0 },
          processes: { total: 0, running: 0 },
          uptime: 0
        };
      }
    },
    refetchInterval: 5000,
    staleTime: 2000,
    retry: 1,
  });


  // Use actual status data or show loading state - no optimistic defaults
  // Use ONLY actual status data - NO fallbacks
  // Remove duplicates by service name and limit to 5 services
  const services = useMemo(() => {
    const serviceMap = new Map();
    (servicesStatus?.services || []).forEach(service => {
      if (service && service.name) {
        // Only keep the first occurrence of each service
        if (!serviceMap.has(service.name)) {
          serviceMap.set(service.name, service);
        }
      }
    });
    // Return only first 5 services to prevent overflow
    return Array.from(serviceMap.values()).slice(0, 5);
  }, [servicesStatus?.services]);

  const handleServiceClick = (serviceName) => {
    window.dispatchEvent(new CustomEvent('ui:details', {
      detail: { type: 'service-details', data: { serviceName } }
    }));
  };

  const handleSystemViewClick = (viewType) => {
    if (viewType === 'system-overview') {
      window.dispatchEvent(new CustomEvent('ui:details', {
        detail: { type: 'system-overview-details', data: { metrics: systemMetrics } }
      }));
    } else if (viewType === 'processes') {
      window.dispatchEvent(new CustomEvent('ui:details', {
        detail: { type: 'system-processes-details', data: { metrics: systemMetrics } }
      }));
    }
  };

  const handleViewModeChange = (mode) => {
    setViewMode(mode);
  };

  const getServiceStyles = (status) => {
    if (status === 'running') {
      return {
        boxBg: 'bg-gradient-to-br from-green-600 via-green-500 to-green-700',
        border: 'border-green-400',
        glow: 'shadow-[0_0_20px_rgba(34,197,94,0.6)] shadow-green-500/50',
        pulse: 'animate-pulse',
        hoverGlow: 'hover:shadow-[0_0_30px_rgba(34,197,94,0.8)]',
      };
    } else if (status === 'stopped') {
      return {
        boxBg: 'bg-gradient-to-br from-red-600 via-red-500 to-red-700',
        border: 'border-red-400',
        glow: 'shadow-[0_0_20px_rgba(239,68,68,0.6)] shadow-red-500/50',
        pulse: '',
        hoverGlow: 'hover:shadow-[0_0_30px_rgba(239,68,68,0.8)]',
      };
    } else {
      return {
        boxBg: 'bg-gradient-to-br from-gray-700 via-gray-600 to-gray-800',
        border: 'border-gray-500',
        glow: 'shadow-[0_0_10px_rgba(156,163,175,0.4)]',
        pulse: '',
        hoverGlow: 'hover:shadow-[0_0_20px_rgba(156,163,175,0.6)]',
      };
    }
  };

  // Render different views based on mode
  const renderContent = () => {
    switch (viewMode) {
      case 'system':
        return (
          <div className="flex-1 overflow-hidden p-3 bg-black">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 h-full">
              {/* CPU Usage */}
              <div
                className="group relative flex flex-col items-center justify-center border-2 border-blue-500 rounded-lg cursor-pointer transition-all duration-300 ease-in-out hover:scale-105 hover:-translate-y-1 active:scale-95 transform overflow-hidden p-2 bg-gradient-to-br from-blue-600 via-blue-500 to-blue-700"
                onClick={() => handleSystemViewClick('system-overview')}
              >
                <div className="relative z-10 text-center">
                  <div className="text-xl md:text-2xl font-bold text-white mb-1">🖥️</div>
                  <div className="text-white text-xs md:text-sm font-bold">CPU</div>
                  <div className="text-white/80 text-xs">
                    {systemMetrics?.cpu?.usage ? `${systemMetrics.cpu.usage.toFixed(1)}%` : 'N/A'}
                  </div>
                  <div className="text-white/60 text-2xs">
                    {systemMetrics?.cpu?.cores ? `${systemMetrics.cpu.cores} cores` : ''}
                  </div>
                </div>
              </div>

              {/* Memory Usage */}
              <div
                className="group relative flex flex-col items-center justify-center border-2 border-purple-500 rounded-lg cursor-pointer transition-all duration-300 ease-in-out hover:scale-105 hover:-translate-y-1 active:scale-95 transform overflow-hidden p-2 bg-gradient-to-br from-purple-600 via-purple-500 to-purple-700"
                onClick={() => handleSystemViewClick('system-overview')}
              >
                <div className="relative z-10 text-center">
                  <div className="text-xl md:text-2xl font-bold text-white mb-1">🧠</div>
                  <div className="text-white text-xs md:text-sm font-bold">RAM</div>
                  <div className="text-white/80 text-xs">
                    {systemMetrics?.memory?.percentage ? `${systemMetrics.memory.percentage.toFixed(1)}%` : 'N/A'}
                  </div>
                  <div className="text-white/60 text-2xs">
                    {systemMetrics?.memory?.used && systemMetrics?.memory?.total
                      ? `${(systemMetrics.memory.used / 1024 / 1024 / 1024).toFixed(1)}GB / ${(systemMetrics.memory.total / 1024 / 1024 / 1024).toFixed(1)}GB`
                      : ''
                    }
                  </div>
                </div>
              </div>

              {/* Disk Usage */}
              <div
                className="group relative flex flex-col items-center justify-center border-2 border-orange-500 rounded-lg cursor-pointer transition-all duration-300 ease-in-out hover:scale-105 hover:-translate-y-1 active:scale-95 transform overflow-hidden p-2 bg-gradient-to-br from-orange-600 via-orange-500 to-orange-700"
                onClick={() => handleSystemViewClick('system-overview')}
              >
                <div className="relative z-10 text-center">
                  <div className="text-xl md:text-2xl font-bold text-white mb-1">💾</div>
                  <div className="text-white text-xs md:text-sm font-bold">DISK</div>
                  <div className="text-white/80 text-xs">
                    {systemMetrics?.disk?.percentage ? `${systemMetrics.disk.percentage.toFixed(1)}%` : 'N/A'}
                  </div>
                  <div className="text-white/60 text-2xs">
                    {systemMetrics?.disk?.used && systemMetrics?.disk?.total
                      ? `${(systemMetrics.disk.used / 1024 / 1024 / 1024).toFixed(1)}GB / ${(systemMetrics.disk.total / 1024 / 1024 / 1024).toFixed(1)}GB`
                      : ''
                    }
                  </div>
                </div>
              </div>

              {/* Network */}
              <div
                className="group relative flex flex-col items-center justify-center border-2 border-cyan-500 rounded-lg cursor-pointer transition-all duration-300 ease-in-out hover:scale-105 hover:-translate-y-1 active:scale-95 transform overflow-hidden p-2 bg-gradient-to-br from-cyan-600 via-cyan-500 to-cyan-700"
                onClick={() => handleSystemViewClick('system-overview')}
              >
                <div className="relative z-10 text-center">
                  <div className="text-xl md:text-2xl font-bold text-white mb-1">🌐</div>
                  <div className="text-white text-xs md:text-sm font-bold">NETWORK</div>
                  <div className="text-white/80 text-xs">
                    {systemMetrics?.network?.connections ? `${systemMetrics.network.connections}` : 'N/A'}
                  </div>
                  <div className="text-white/60 text-2xs">connections</div>
                </div>
              </div>

              {/* Processes */}
              <div
                className="group relative flex flex-col items-center justify-center border-2 border-pink-500 rounded-lg cursor-pointer transition-all duration-300 ease-in-out hover:scale-105 hover:-translate-y-1 active:scale-95 transform overflow-hidden p-2 bg-gradient-to-br from-pink-600 via-pink-500 to-pink-700"
                onClick={() => handleSystemViewClick('processes')}
              >
                <div className="relative z-10 text-center">
                  <div className="text-xl md:text-2xl font-bold text-white mb-1">⚙️</div>
                  <div className="text-white text-xs md:text-sm font-bold">PROCESSES</div>
                  <div className="text-white/80 text-xs">
                    {systemMetrics?.processes?.running ? systemMetrics.processes.running : 'N/A'}
                  </div>
                  <div className="text-white/60 text-2xs">running</div>
                </div>
              </div>

              {/* Uptime */}
              <div
                className="group relative flex flex-col items-center justify-center border-2 border-green-500 rounded-lg cursor-pointer transition-all duration-300 ease-in-out hover:scale-105 hover:-translate-y-1 active:scale-95 transform overflow-hidden p-2 bg-gradient-to-br from-green-600 via-green-500 to-green-700"
                onClick={() => handleSystemViewClick('system-overview')}
              >
                <div className="relative z-10 text-center">
                  <div className="text-xl md:text-2xl font-bold text-white mb-1">⏱️</div>
                  <div className="text-white text-xs md:text-sm font-bold">UPTIME</div>
                  <div className="text-white/80 text-xs">
                    {systemMetrics?.uptime ? formatUptime(systemMetrics.uptime) : 'N/A'}
                  </div>
                  <div className="text-white/60 text-2xs">system time</div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'processes':
        return (
          <div className="flex-1 overflow-hidden p-3 bg-black">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 h-full">
              {/* Process Count */}
              <div
                className="group relative flex flex-col items-center justify-center border-2 border-indigo-500 rounded-lg cursor-pointer transition-all duration-300 ease-in-out hover:scale-105 hover:-translate-y-1 active:scale-95 transform overflow-hidden p-2 bg-gradient-to-br from-indigo-600 via-indigo-500 to-indigo-700"
                onClick={() => handleSystemViewClick('processes')}
              >
                <div className="relative z-10 text-center">
                  <div className="text-xl md:text-2xl font-bold text-white mb-1">📊</div>
                  <div className="text-white text-xs md:text-sm font-bold">TOTAL</div>
                  <div className="text-white/80 text-xs">
                    {systemMetrics?.processes?.total || 'N/A'}
                  </div>
                  <div className="text-white/60 text-2xs">processes</div>
                </div>
              </div>

              {/* Running Services */}
              <div
                className="group relative flex flex-col items-center justify-center border-2 border-emerald-500 rounded-lg cursor-pointer transition-all duration-300 ease-in-out hover:scale-105 hover:-translate-y-1 active:scale-95 transform overflow-hidden p-2 bg-gradient-to-br from-emerald-600 via-emerald-500 to-emerald-700"
                onClick={() => handleServiceClick('all')}
              >
                <div className="relative z-10 text-center">
                  <div className="text-xl md:text-2xl font-bold text-white mb-1">🔧</div>
                  <div className="text-white text-xs md:text-sm font-bold">SERVICES</div>
                  <div className="text-white/80 text-xs">
                    {services.filter(s => s.status === 'running').length}/{services.length}
                  </div>
                  <div className="text-white/60 text-2xs">running</div>
                </div>
              </div>

              {/* System Load */}
              <div
                className="group relative flex flex-col items-center justify-center border-2 border-amber-500 rounded-lg cursor-pointer transition-all duration-300 ease-in-out hover:scale-105 hover:-translate-y-1 active:scale-95 transform overflow-hidden p-2 bg-gradient-to-br from-amber-600 via-amber-500 to-amber-700"
                onClick={() => handleSystemViewClick('system-overview')}
              >
                <div className="relative z-10 text-center">
                  <div className="text-xl md:text-2xl font-bold text-white mb-1">⚡</div>
                  <div className="text-white text-xs md:text-sm font-bold">LOAD</div>
                  <div className="text-white/80 text-xs">
                    {systemMetrics?.cpu?.load ? systemMetrics.cpu.load.toFixed(2) : 'N/A'}
                  </div>
                  <div className="text-white/60 text-2xs">avg load</div>
                </div>
              </div>

              {/* Network IO */}
              <div
                className="group relative flex flex-col items-center justify-center border-2 border-teal-500 rounded-lg cursor-pointer transition-all duration-300 ease-in-out hover:scale-105 hover:-translate-y-1 active:scale-95 transform overflow-hidden p-2 bg-gradient-to-br from-teal-600 via-teal-500 to-teal-700"
                onClick={() => handleSystemViewClick('system-overview')}
              >
                <div className="relative z-10 text-center">
                  <div className="text-xl md:text-2xl font-bold text-white mb-1">📡</div>
                  <div className="text-white text-xs md:text-sm font-bold">NETWORK I/O</div>
                  <div className="text-white/80 text-xs">
                    {systemMetrics?.network?.rx ? `${(systemMetrics.network.rx / 1024 / 1024).toFixed(1)}MB` : 'N/A'}
                  </div>
                  <div className="text-white/60 text-2xs">received</div>
                </div>
              </div>

              {/* Disk I/O */}
              <div
                className="group relative flex flex-col items-center justify-center border-2 border-rose-500 rounded-lg cursor-pointer transition-all duration-300 ease-in-out hover:scale-105 hover:-translate-y-1 active:scale-95 transform overflow-hidden p-2 bg-gradient-to-br from-rose-600 via-rose-500 to-rose-700"
                onClick={() => handleSystemViewClick('system-overview')}
              >
                <div className="relative z-10 text-center">
                  <div className="text-xl md:text-2xl font-bold text-white mb-1">💿</div>
                  <div className="text-white text-xs md:text-sm font-bold">DISK I/O</div>
                  <div className="text-white/80 text-xs">
                    {systemMetrics?.disk?.readSpeed ? `${systemMetrics.disk.readSpeed}MB/s` : 'N/A'}
                  </div>
                  <div className="text-white/60 text-2xs">read speed</div>
                </div>
              </div>

              {/* Temperature */}
              <div
                className="group relative flex flex-col items-center justify-center border-2 border-red-500 rounded-lg cursor-pointer transition-all duration-300 ease-in-out hover:scale-105 hover:-translate-y-1 active:scale-95 transform overflow-hidden p-2 bg-gradient-to-br from-red-600 via-red-500 to-red-700"
                onClick={() => handleSystemViewClick('system-overview')}
              >
                <div className="relative z-10 text-center">
                  <div className="text-xl md:text-2xl font-bold text-white mb-1">🌡️</div>
                  <div className="text-white text-xs md:text-sm font-bold">TEMP</div>
                  <div className="text-white/80 text-xs">
                    {systemMetrics?.cpu?.temperature ? `${systemMetrics.cpu.temperature}°C` : 'N/A'}
                  </div>
                  <div className="text-white/60 text-2xs">CPU temp</div>
                </div>
              </div>
            </div>
          </div>
        );

      default: // services view
        return (
          <div className="flex-1 overflow-hidden p-3 bg-black">
            <div className="grid grid-cols-5 gap-3 h-full">
              {isLoading && services.length === 0 ? (
                <div className="col-span-5 flex items-center justify-center text-gray-400">
                  Loading services...
                </div>
              ) : services.length === 0 ? (
                <div className="col-span-5 flex items-center justify-center text-red-400">
                  No service data available
                </div>
              ) : (
                services.map((service, index) => {
                const styles = getServiceStyles(service.status);
                const isRunning = service.status === 'running';

                return (
                  <div
                    key={`service-${service.name}-${index}`}
                    className={`
                      group relative
                      flex flex-col items-center justify-center
                      border-2 ${styles.border}
                      rounded-lg cursor-pointer
                      transition-all duration-300 ease-in-out
                      ${styles.glow}
                      ${styles.hoverGlow}
                      hover:scale-110 hover:-translate-y-1
                      active:scale-95
                      transform
                      overflow-hidden
                      p-2
                    `}
                    onClick={() => handleServiceClick(service.name)}
                    title={`${service.name}: ${service.status.toUpperCase()}`}
                  >
                    {/* Animated background gradient - crisp */}
                    <div className={`
                      absolute inset-0
                      ${styles.boxBg}
                      transition-opacity duration-300
                    `} />

                    {/* Status indicator square - crisp, no blur effects - SMALLER SIZE */}
                    <div className={`
                      relative z-10
                      w-14 h-14 md:w-16 md:h-16
                      ${styles.boxBg}
                      rounded-lg mb-2
                      flex items-center justify-center
                      transition-all duration-300
                      group-hover:scale-110
                      border-2 ${styles.border}
                    `}>
                      {/* No inner glow - completely crisp */}
                    </div>

                    {/* Service name - below indicator, crisp text */}
                    <div className="relative z-10 text-hacker-green text-xs md:text-sm text-center font-mono font-bold leading-tight w-full break-words overflow-hidden min-h-[2rem] flex items-center justify-center" title={service.name}>
                      {service.name}
                    </div>

                    {/* Hover overlay effect */}
                    <div className={`
                      absolute inset-0
                      rounded-lg
                      bg-gradient-to-br from-white/10 to-transparent
                      opacity-0 group-hover:opacity-100
                      transition-opacity duration-300
                      pointer-events-none
                    `} />
                  </div>
                );
              })
              )}
            </div>
          </div>
        );
    }
  };

  const formatUptime = (seconds) => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  return (
    <div className="h-full w-full flex flex-col bg-gradient-to-b from-black via-gray-950 to-black border-2 border-hacker-green rounded-lg overflow-hidden shadow-2xl">
      {/* Enhanced Header with tabs */}
      <div className="bg-gradient-to-r from-green-700 via-green-600 to-green-700 border-b-2 border-hacker-green px-2 py-1 flex-shrink-0 shadow-lg">
        <div className="flex items-center justify-between">
          <h2 className="text-xxs md:text-2xs font-bold text-white flex items-center gap-1 drop-shadow-lg">
            <span className="text-xs animate-pulse">🔧</span>
            <span className="tracking-wider">SYSTEM</span>
            {isLoading && <span className="text-xxs animate-spin">●</span>}
          </h2>

          {/* View Mode Tabs */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => handleViewModeChange('services')}
              className={`px-2 py-0.5 text-2xs font-bold rounded transition-all ${
                viewMode === 'services'
                  ? 'bg-white/20 text-white border border-white/40'
                  : 'text-white/70 hover:text-white hover:bg-white/10'
              }`}
              title="Show Services"
            >
              🔧
            </button>
            <button
              onClick={() => handleViewModeChange('system')}
              className={`px-2 py-0.5 text-2xs font-bold rounded transition-all ${
                viewMode === 'system'
                  ? 'bg-white/20 text-white border border-white/40'
                  : 'text-white/70 hover:text-white hover:bg-white/10'
              }`}
              title="Show System Metrics"
            >
              🖥️
            </button>
            <button
              onClick={() => handleViewModeChange('processes')}
              className={`px-2 py-0.5 text-2xs font-bold rounded transition-all ${
                viewMode === 'processes'
                  ? 'bg-white/20 text-white border border-white/40'
                  : 'text-white/70 hover:text-white hover:bg-white/10'
              }`}
              title="Show Process Info"
            >
              ⚙️
            </button>
          </div>
        </div>
      </div>

      {/* Content based on view mode */}
      {renderContent()}
    </div>
  );
};

export default ServiceStatusBoxes;

