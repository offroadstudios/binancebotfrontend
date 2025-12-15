import React, { createContext, useContext, useState, useCallback, useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useWebSocket } from './WebSocketContext.jsx';

const NetworkContext = createContext();

export const useNetwork = () => {
  const context = useContext(NetworkContext);
  if (!context) {
    throw new Error('useNetwork must be used within a NetworkProvider');
  }
  return context;
};

export const NetworkProvider = ({ children }) => {
  const { socketService } = useWebSocket();
  const queryClient = useQueryClient();
  const [selectedNetwork, setSelectedNetwork] = useState('mainnet');
  const [serverNetwork, setServerNetwork] = useState(null);
  const [isSwitching, setIsSwitching] = useState(false);
  
  // Leverage state - store separately for each network
  const [leverage, setLeverage] = useState({
    mainnet: parseInt(import.meta.env.VITE_DEFAULT_LEVERAGE || '10'),
    testnet: parseInt(import.meta.env.VITE_DEFAULT_LEVERAGE || '10'),
  });
  const [isSettingLeverage, setIsSettingLeverage] = useState(false);
  
  // USDT margin amount state - store separately for each network and symbol
  // Format: { network: { symbol: marginUSDT } }
  const [marginAmounts, setMarginAmounts] = useState({
    mainnet: {},
    testnet: {},
  });

  // Get current network mode from backend - reduced polling frequency
  const { data: networkMode } = useQuery({
    queryKey: ['network-mode'],
    queryFn: async () => {
      const response = await fetch('/api/mode');
      if (!response.ok) throw new Error('Failed to fetch network mode');
      const data = await response.json();
      const mode = data.mode;
      return typeof mode === 'string' ? mode : (mode?.mode || 'mainnet');
    },
    staleTime: 15000,
    refetchInterval: 30000, // Reduced from 10s to 30s for better performance
  });
  
  // Sync selectedNetwork with backend mode
  useEffect(() => {
    if (networkMode && typeof networkMode === 'string') {
      const backendMode = networkMode.toLowerCase();
      if (backendMode === 'testnet' || backendMode === 'mainnet') {
        setSelectedNetwork(backendMode);
        setServerNetwork(backendMode);
      }
    }
  }, [networkMode]);

  // Compute activeNetwork and activeLeverage BEFORE they're used in callbacks
  const activeNetwork = serverNetwork || selectedNetwork;
  const activeLeverage = leverage[activeNetwork] || leverage.mainnet;

  // Switch network and fetch data
  const switchNetwork = useCallback(async (network) => {
    // Validate network parameter
    if (network !== 'mainnet' && network !== 'testnet') {
      console.error(`Invalid network: ${network}. Must be 'mainnet' or 'testnet'`);
      alert(`Invalid network: ${network}`);
      return;
    }

    // Check if already on the requested network
    if (network === activeNetwork) {
      console.log(`Already on ${network}, no switch needed`);
      return;
    }

    // Prevent multiple simultaneous switches
    if (isSwitching) {
      console.log(`Network switch already in progress, ignoring request for ${network}`);
      return;
    }
    
    console.log(`🔄 Switching network from ${activeNetwork} to ${network}...`);
    setIsSwitching(true);
    
    try {
      // Import dashboardDataService dynamically to avoid circular dependency
      const { dashboardDataService } = await import('../services/dashboardDataService.js');
      
      // Switch backend network using dashboardDataService
      console.log(`📡 Calling backend to switch to ${network}...`);
      const response = await dashboardDataService.switchNetwork(network);
      console.log(`✅ Network switch response:`, response);
      
      if (!response || !response.success) {
        throw new Error(response?.message || `Failed to switch to ${network}`);
      }
      
      // Update frontend state immediately
      setSelectedNetwork(network);
      setServerNetwork(network);
      
      // Verify backend mode was updated
      try {
        const modeResponse = await fetch('/api/mode');
        if (modeResponse.ok) {
          const modeData = await modeResponse.json();
          const backendMode = (modeData.mode || '').toLowerCase();
          console.log(`✅ Backend mode verified: ${backendMode}`);
          
          if (backendMode !== network) {
            console.warn(`⚠️ Backend mode mismatch: expected ${network}, got ${backendMode}`);
          }
        }
      } catch (modeError) {
        console.warn('⚠️ Could not verify backend mode:', modeError);
      }
      
      // Request fresh data for the new network via WebSocket if available
      if (socketService) {
        try {
          if (socketService.emit && socketService.getConnectionStatus?.().connected) {
            console.log(`📡 Requesting fresh status via WebSocket...`);
            socketService.emit('getStatus');
          }
        } catch (wsError) {
          console.warn('⚠️ Could not emit WebSocket status request:', wsError);
        }
      }
      
      // Force refetch of network mode to sync state
      // Invalidate React Query cache to force refetch
      if (queryClient) {
        queryClient.invalidateQueries({ queryKey: ['network-mode'] });
        queryClient.invalidateQueries({ queryKey: ['account-data'] });
        queryClient.invalidateQueries({ queryKey: ['statistics'] });
        queryClient.invalidateQueries({ queryKey: ['trade-history-stats'] });
      }
      
      console.log(`✅ Successfully switched to ${network}`);
      
    } catch (error) {
      console.error(`❌ Network switch failed:`, error);
      const errorMessage = error.message || `Failed to switch to ${network}`;
      alert(`Failed to switch to ${network.toUpperCase()}: ${errorMessage}`);
      
      // Revert state on error
      setIsSwitching(false);
      // Don't update network state on error
    } finally {
      // Reset switching flag after a delay to allow UI to update
      setTimeout(() => {
        setIsSwitching(false);
      }, 1000);
    }
  }, [activeNetwork, isSwitching, socketService, queryClient]);

  // Calculate margin amount in USDT from position data
  // Margin = (Quantity * EntryPrice) / Leverage
  const calculateMarginAmount = useCallback((quantity, entryPrice, leverage) => {
    if (!Number.isFinite(quantity) || !Number.isFinite(entryPrice) || !Number.isFinite(leverage)) {
      return 0;
    }
    if (leverage <= 0) return quantity * entryPrice; // No leverage = full amount
    return (quantity * entryPrice) / leverage;
  }, []);

  // Set margin amount for a symbol on a network
  const setMarginAmount = useCallback((network, symbol, marginUSDT) => {
    if (!Number.isFinite(marginUSDT) || marginUSDT < 0) {
      console.warn(`Invalid margin amount: ${marginUSDT}`);
      return;
    }
    
    setMarginAmounts(prev => ({
      ...prev,
      [network]: {
        ...prev[network],
        [symbol]: marginUSDT,
      },
    }));
    
    console.log(`Margin amount set for ${symbol} on ${network}: $${marginUSDT.toFixed(2)}`);
  }, []);

  // Get margin amount for a symbol on active network
  const getMarginAmount = useCallback((symbol, network = null) => {
    const net = network || activeNetwork;
    return marginAmounts[net]?.[symbol] || 0;
  }, [activeNetwork, marginAmounts]);

  // Get total margin amount for active network
  const getTotalMarginAmount = useCallback((network = null) => {
    const net = network || activeNetwork;
    const margins = marginAmounts[net] || {};
    return Object.values(margins).reduce((total, margin) => total + (Number(margin) || 0), 0);
  }, [activeNetwork, marginAmounts]);

  // Clear margin amount for a symbol (when position is closed)
  const clearMarginAmount = useCallback((network, symbol) => {
    setMarginAmounts(prev => ({
      ...prev,
      [network]: {
        ...prev[network],
        [symbol]: undefined,
      },
    }));
  }, []);

  // Get leverage for a specific symbol from backend
  const { data: leverageData } = useQuery({
    queryKey: ['leverage', activeNetwork],
    queryFn: async () => {
      try {
        const response = await fetch('/api/trading/leverage');
        if (!response.ok) return null;
        const data = await response.json();
        return data.leverage || activeLeverage;
      } catch (error) {
        console.error('Failed to fetch leverage:', error);
        return null;
      }
    },
    staleTime: 30000,
    refetchInterval: 60000,
    enabled: true,
  });

  // Sync leverage from backend
  useEffect(() => {
    if (leverageData && typeof leverageData === 'number') {
      setLeverage(prev => ({
        ...prev,
        [activeNetwork]: leverageData,
      }));
    }
  }, [leverageData, activeNetwork]);

  // Set leverage function
  const setLeverageForNetwork = useCallback(async (network, newLeverage, symbol = null) => {
    if (!Number.isInteger(newLeverage) || newLeverage < 1 || newLeverage > 125) {
      throw new Error('Leverage must be between 1 and 125');
    }

    setIsSettingLeverage(true);
    try {
      const endpoint = '/api/trading/set-leverage';
      const body = symbol ? { symbol, leverage: newLeverage } : { leverage: newLeverage };
      
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }

      const data = await response.json().catch(() => ({}));
      
      // Update local state
      setLeverage(prev => ({
        ...prev,
        [network]: newLeverage,
      }));

      console.log(`Leverage set to ${newLeverage}x for ${network}${symbol ? ` (${symbol})` : ''}`);
      return data;
    } catch (error) {
      console.error('Failed to set leverage:', error);
      throw error;
    } finally {
      setIsSettingLeverage(false);
    }
  }, []);

  // Memoize context value to prevent unnecessary re-renders
  const value = useMemo(() => ({
    selectedNetwork,
    serverNetwork,
    activeNetwork,
    isSwitching,
    switchNetwork,
    leverage,
    activeLeverage,
    isSettingLeverage,
    setLeverage: setLeverageForNetwork,
    marginAmounts,
    getMarginAmount,
    getTotalMarginAmount,
    setMarginAmount,
    clearMarginAmount,
    calculateMarginAmount,
  }), [
    selectedNetwork,
    serverNetwork,
    activeNetwork,
    isSwitching,
    switchNetwork,
    leverage,
    activeLeverage,
    isSettingLeverage,
    setLeverageForNetwork,
    marginAmounts,
    getMarginAmount,
    getTotalMarginAmount,
    setMarginAmount,
    clearMarginAmount,
    calculateMarginAmount,
  ]);

  return (
    <NetworkContext.Provider value={value}>
      {children}
    </NetworkContext.Provider>
  );
};








