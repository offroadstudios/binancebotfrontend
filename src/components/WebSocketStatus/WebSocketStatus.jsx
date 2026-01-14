import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useWebSocket } from '../../contexts/WebSocketContext.jsx';

const WebSocketStatus = () => {
  const { socketService } = useWebSocket();
  const [userDataWSStatus, setUserDataWSStatus] = useState(null);
  
  // Listen for real-time WebSocket status updates
  useEffect(() => {
    if (!socketService?.socket) return;
    
    const handleUserDataWSStatus = (status) => {
      setUserDataWSStatus(status);
      console.log('[WebSocketStatus] UserDataWS status update:', status);
    };
    
    socketService.socket.on('userDataWSStatus', handleUserDataWSStatus);
    
    return () => {
      socketService.socket.off('userDataWSStatus', handleUserDataWSStatus);
    };
  }, [socketService]);
  
  const { data: wsStatus, isLoading } = useQuery({
    queryKey: ['websocket-status'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/ws-status', {
          cache: 'no-store', // Prevent browser caching
        });
        if (!response.ok) throw new Error('Failed to fetch WebSocket status');
        return await response.json();
      } catch (error) {
        console.error('Error fetching WebSocket status:', error);
        return null;
      }
    },
    staleTime: 2000,
    refetchInterval: 2000,
  });

  const websockets = [
    {
      key: 'binanceUserData',
      label: 'Binance User Data',
      short: 'U',
      getStatus: () => {
        // CRITICAL: Use real-time status from WebSocket event if available, otherwise fallback to API
        if (userDataWSStatus) {
          return userDataWSStatus.connected ? 'running' : 'stopped';
        }
        const ws = wsStatus?.websockets?.binanceUserData || {};
        // CRITICAL: Check both connection AND if we're actually receiving data
        // WebSocket might be connected but not receiving ACCOUNT_UPDATE events
        const isConnected = ws.isConnected || ws.readyState === 1;
        const isReceivingData = ws.isReceivingData !== false; // Default to true if not specified
        const lastUpdateAge = ws.lastAccountUpdateAge; // Age in seconds
        
        // #region agent log
        const wsDebug = {
          hasUserDataWSStatus: !!userDataWSStatus,
          wsExists: !!ws,
          isConnected,
          isReceivingData,
          lastUpdateAge,
          readyState: ws.readyState,
          willShowStopped: isConnected && !isReceivingData && lastUpdateAge && lastUpdateAge > 60,
          finalStatus: null
        };
        // #endregion
        
        // If connected but not receiving data for more than 60 seconds, show as stopped
        if (isConnected && !isReceivingData && lastUpdateAge && lastUpdateAge > 60) {
          wsDebug.finalStatus = 'stopped';
          return 'stopped';
        }
        
        wsDebug.finalStatus = isConnected ? 'running' : 'stopped';
        return isConnected ? 'running' : 'stopped';
      },
      getDetails: () => {
        const apiDetails = wsStatus?.websockets?.binanceUserData || {};
        // Merge real-time status with API status
        return userDataWSStatus ? { ...apiDetails, ...userDataWSStatus } : apiDetails;
      },
    },
    {
      key: 'marketData',
      label: 'Market Data',
      short: 'M',
      getStatus: () => {
        const ws = wsStatus?.websockets?.marketData || {};
        return ws.isConnected || ws.tickerStreamConnected ? 'running' : 'stopped';
      },
      getDetails: () => wsStatus?.websockets?.marketData || {},
    },
    {
      key: 'socketIO',
      label: 'Socket.IO',
      short: 'S',
      getStatus: () => {
        const ws = wsStatus?.websockets?.socketIO || {};
        return ws.isConnected ? 'running' : 'stopped';
      },
      getDetails: () => wsStatus?.websockets?.socketIO || {},
    },
  ];

  const getStatusColor = (status) => {
    return status === 'running' 
      ? 'bg-gradient-to-br from-green-600 via-green-500 to-green-700'
      : 'bg-gradient-to-br from-red-600 via-red-500 to-red-700';
  };

  const getStatusBorderColor = (status) => {
    return status === 'running' ? 'border-green-400' : 'border-red-400';
  };

  const handleIndicatorClick = (websocket) => {
    window.dispatchEvent(new CustomEvent('ui:details', {
      detail: {
        type: 'websocket-status-details',
        data: {
          websocketKey: websocket.key,
          websocketLabel: websocket.label,
          status: websocket.getStatus(),
          details: websocket.getDetails(),
          fullStatus: wsStatus,
        }
      }
    }));
  };

  if (isLoading || !wsStatus) {
    return (
      <div className="w-full h-full p-0.5">
        <div className="grid grid-cols-2 gap-0.5 h-full">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="flex items-center justify-center min-w-0 min-h-0"
            >
              <div className="w-full h-full max-w-full max-h-full aspect-square bg-gray-500 border-2 border-gray-400 rounded-lg flex items-center justify-center flex-shrink-0">
                <span className="text-[7px] font-bold text-white">—</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full p-2 overflow-hidden">
      <div className="flex flex-row items-center justify-center gap-2 h-full">
        {websockets.map((websocket) => {
          const status = websocket.getStatus();
          const color = getStatusColor(status);
          const borderColor = getStatusBorderColor(status);
          const tooltip = `${websocket.label}: ${status.toUpperCase()}`;

          return (
            <button
              key={websocket.key}
              onClick={() => handleIndicatorClick(websocket)}
              className={`
                relative group flex-1 h-full flex items-center justify-center
                cursor-pointer
                transition-all duration-300 ease-in-out
                min-w-0 min-h-0
                max-w-full
                overflow-hidden
              `}
              title={tooltip}
            >
              {/* Square indicator - smaller box, bigger text - no scale to prevent overlap */}
              <div className={`
                relative
                w-14 h-14 md:w-16 md:h-16
                ${color}
                ${borderColor}
                border-2 rounded-lg
                flex items-center justify-center
                shadow-[0_0_8px_rgba(34,197,94,0.3)]
                transition-all duration-300
                flex-shrink-0
              `}>
                {/* Glow effect for running services */}
                {status === 'running' && (
                  <div className="absolute inset-0 rounded-lg bg-green-400 opacity-30 animate-pulse" />
                )}
                
                {/* Service label - bigger text */}
                <span className="text-[10px] md:text-xs font-bold text-white uppercase tracking-tight z-10 leading-none">
                  {websocket.short}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default React.memo(WebSocketStatus);
