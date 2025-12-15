import React, { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

const ServiceStatusBoxes = () => {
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

  return (
    <div className="h-full w-full flex flex-col bg-gradient-to-b from-black via-gray-950 to-black border-2 border-hacker-green rounded-lg overflow-hidden shadow-2xl">
      {/* Header with gradient - smaller heading, no legend */}
      <div className="bg-gradient-to-r from-green-700 via-green-600 to-green-700 border-b-2 border-hacker-green px-2 py-1 flex items-center justify-center flex-shrink-0 shadow-lg">
        <h2 className="text-xxs md:text-2xs font-bold text-white flex items-center gap-1 drop-shadow-lg">
          <span className="text-xs animate-pulse">🔧</span>
          <span className="tracking-wider">SERVICES</span>
          {isLoading && <span className="text-xxs animate-spin">●</span>}
        </h2>
      </div>

      {/* Service Boxes Grid */}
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
                
                {/* Pulse ring for running services - removed to prevent duplication */}
                {false && isRunning && (
                  <div className="absolute inset-0 rounded-lg border-2 border-green-300 animate-ping opacity-75" />
                )}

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

    </div>
  );
};

export default ServiceStatusBoxes;

