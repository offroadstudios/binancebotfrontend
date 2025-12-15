import { useEffect, useState, useRef } from 'react';
import { useWebSocket } from '../contexts/WebSocketContext.jsx';

/**
 * Hook to subscribe to WebSocket events with automatic cleanup
 * @param {string} event - The event name to subscribe to
 * @param {any} initialData - Initial data value
 * @returns {any} The current data from the event
 */
export const useSocket = (event, initialData = null) => {
  const { socketService } = useWebSocket();
  const [data, setData] = useState(initialData);
  const isSubscribed = useRef(false);

  useEffect(() => {
    if (!event || isSubscribed.current) return;

    isSubscribed.current = true;
    
    const unsubscribe = socketService.subscribe(event, (newData) => {
      setData(prevData => {
        // If newData is a partial update, merge with previous data
        if (typeof newData === 'object' && newData !== null && !Array.isArray(newData)) {
          return { ...prevData, ...newData };
        }
        return newData;
      });
    });

    return () => {
      unsubscribe();
      isSubscribed.current = false;
    };
  }, [event, socketService]);

  return data;
};

/**
 * Hook to emit WebSocket events
 * @returns {Function} Function to emit events
 */
export const useSocketEmit = () => {
  const { socketService } = useWebSocket();

  return (event, data) => {
    socketService.emit(event, data);
  };
};

/**
 * Hook to get connection status
 * @returns {Object} Connection status information
 */
export const useConnectionStatus = () => {
  const { isConnected, connectionError } = useWebSocket();
  
  return {
    isConnected,
    connectionError,
    status: isConnected ? 'connected' : 'disconnected',
  };
};

/**
 * Re-export useWebSocket from context for convenience
 */
export { useWebSocket } from '../contexts/WebSocketContext.jsx';