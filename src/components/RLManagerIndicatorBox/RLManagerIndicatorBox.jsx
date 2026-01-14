import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';

const RLManagerIndicatorBox = ({ onClick }) => {
  const [rlStatus, setRlStatus] = useState(null);
  const [liveActivePositions, setLiveActivePositions] = useState(0);

  // Fetch RL status
  const { data: rlStatusData } = useQuery({
    queryKey: ['rl-status-indicator'],
    queryFn: async () => {
      const response = await fetch('/api/rl/status');
      if (!response.ok) return null;
      const result = await response.json();
      return result.success ? result.data : null;
    },
    refetchInterval: 5000,
    staleTime: 2000,
  });

  // Fetch active positions count
  const { data: activeTradesData } = useQuery({
    queryKey: ['active-trades-for-rl-indicator'],
    queryFn: async () => {
      const response = await fetch('/api/details/active-trades');
      if (!response.ok) return { active: [] };
      const result = await response.json();
      return result.data || { active: [] };
    },
    refetchInterval: 5000,
    staleTime: 2000,
  });

  useEffect(() => {
    if (rlStatusData) {
      setRlStatus(rlStatusData);
    }
  }, [rlStatusData]);

  useEffect(() => {
    if (activeTradesData?.active) {
      setLiveActivePositions(activeTradesData.active.length);
    }
  }, [activeTradesData]);

  const getServiceStatus = () => {
    if (!rlStatus) return { status: 'unknown', color: 'gray', text: 'UNK', short: 'UNK' };
    
    if (!rlStatus.running) {
      return { status: 'stopped', color: 'red', text: 'STOP', short: 'STOP' };
    }

    const wsConnected = rlStatus.ws_health?.connected || false;
    if (!wsConnected) {
      return { status: 'disconnected', color: 'red', text: 'DISC', short: 'DISC' };
    }

    // Check if there are active positions
    const activePositions = liveActivePositions || rlStatus.active_positions || 0;
    if (activePositions > 0) {
      return { status: 'active', color: 'green', text: 'ACT', short: 'ACT' };
    }

    return { status: 'waiting', color: 'yellow', text: 'WAIT', short: 'WAIT' };
  };

  const getColorClasses = (status) => {
    switch (status) {
      case 'active':
        return 'bg-gradient-to-br from-green-600 via-green-500 to-green-700 border-green-400';
      case 'waiting':
        return 'bg-gradient-to-br from-yellow-600 via-yellow-500 to-yellow-700 border-yellow-400';
      case 'disconnected':
      case 'stopped':
        return 'bg-gradient-to-br from-red-600 via-red-500 to-red-700 border-red-400';
      default:
        return 'bg-gradient-to-br from-gray-600 via-gray-500 to-gray-700 border-gray-400';
    }
  };

  const serviceStatus = getServiceStatus();

  const handleClick = () => {
    if (onClick) {
      onClick('rl-manager', {
        running: rlStatus?.running || false,
        activePositions: liveActivePositions || rlStatus?.active_positions || 0,
        wsConnected: rlStatus?.ws_health?.connected || false,
        modelsLoaded: rlStatus?.models_loaded || {},
        ...rlStatus
      });
    }
  };

  return (
    <div 
      className={`w-full h-full flex flex-col items-center justify-center border-2 rounded-lg cursor-pointer transition-all hover:scale-105 ${getColorClasses(serviceStatus.status)}`}
      onClick={handleClick}
    >
      <div className="text-white font-hacker font-bold text-xs md:text-sm text-center">
        RL
      </div>
      <div className="text-white font-hacker font-bold text-lg md:text-xl mt-1">
        {serviceStatus.short}
      </div>
      {liveActivePositions > 0 && (
        <div className="text-white/80 font-hacker text-[10px] mt-1">
          {liveActivePositions} POS
        </div>
      )}
    </div>
  );
};

export default RLManagerIndicatorBox;
