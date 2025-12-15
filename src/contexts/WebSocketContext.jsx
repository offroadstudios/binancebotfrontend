import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import dataStream from '../services/dataStream.js';

const WebSocketContext = createContext();

export const useWebSocket = () => {
  const context = useContext(WebSocketContext);
  if (!context) {
    throw new Error('useWebSocket must be used within a WebSocketProvider');
  }
  return context;
};

export const WebSocketProvider = ({ children }) => {
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState(null);
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    // Ensure dataStream is started
    if (!dataStream.started) {
      try {
        dataStream.start();
      } catch (err) {
        console.error('Error starting dataStream:', err);
      }
    }

    // Use dataStream's socket instead of creating a new one
    setSocket(dataStream.socket);
    
    // Check initial connection status once on mount
    const checkInitialStatus = () => {
      if (dataStream.socket && dataStream.socket.connected) {
        setIsConnected(true);
        setConnectionError(null);
      } else if (dataStream.isConnected && typeof dataStream.isConnected === 'function') {
        const connected = dataStream.isConnected();
        setIsConnected(connected);
        if (!connected) {
          const latestConnection = dataStream.getLatest('connection');
          setConnectionError(latestConnection?.error || null);
        }
      } else {
        const latestConnection = dataStream.getLatest('connection');
        if (latestConnection) {
          setIsConnected(latestConnection.connected);
          setConnectionError(latestConnection.error || null);
        }
      }
    };

    // Check initial status once on mount
    checkInitialStatus();

    // Function to update connection status
    const updateConnectionStatus = (connected, error = null) => {
      setIsConnected(prev => {
        // Only update if value actually changed
        if (prev !== connected) {
          return connected;
        }
        return prev;
      });
      setConnectionError(error);
      if (connected) {
        try {
          // Request initial snapshots on connect via dataStream
          dataStream.send('getStatus');
          dataStream.send('getMarketVolumeLists');
          dataStream.send('getMLAccuracyDetails');
        } catch {}
      }
    };

    // Subscribe to dataStream connection events (single source of truth)
    // This is the only way we update connection status - no periodic polling
    const unsubscribeDataStream = dataStream.subscribe('connection', (data) => {
      updateConnectionStatus(data.connected, data.error || null);
    });

    // Cleanup on unmount
    return () => {
      unsubscribeDataStream();
    };
  }, []);

  // Memoize context value to prevent unnecessary re-renders
  const value = useMemo(() => ({
    isConnected,
    connectionError,
    socket,
    socketService: dataStream, // Provide dataStream as socketService for backward compatibility
  }), [isConnected, connectionError, socket]);

  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  );
};







