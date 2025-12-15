import { useQuery } from '@tanstack/react-query';
import { useNetwork } from '../contexts/NetworkContext.jsx';
import { dashboardDataService } from '../services/dashboardDataService.js';

/**
 * Hook to manage account data - clean, bulletproof implementation
 * Single source of truth: API calls through dashboardDataService
 * Network-aware: Respects network selection from NetworkContext
 * NO WebSocket merging - prevents conflicts
 */
export const useAccountData = () => {
  const { activeNetwork } = useNetwork();

  // Use React Query with dashboardDataService - single source of truth
  // Include network in query key so it refetches when network changes
  const { data: accountData, isLoading, error, refetch } = useQuery({
    queryKey: ['account', activeNetwork],
    queryFn: async () => {
      return await dashboardDataService.fetchAccountStatus(activeNetwork);
    },
    staleTime: 5000, // Fresh for 5s
    refetchInterval: 10000, // Poll every 10 seconds (reduced from 2s for performance)
    refetchOnWindowFocus: false,
  });

  // Return clean data - no merging, no conflicts
  return {
    data: accountData || {
      accountBalance: 0,
      tradeBalance: 0,
      amountInTrade: 0,
      profit24h: 0,
      totalPnL: 0,
      isTrading: false,
      isInitialized: false,
      drawdownProtection: false,
      positions: [],
      todaysTrades: 0,
      tradeHistory: [],
      network: activeNetwork === 'testnet' ? 'TESTNET' : 'MAINNET',
      isTestnet: activeNetwork === 'testnet',
    },
    isLoading,
    error,
    refetch,
    isConnected: false, // Removed WebSocket dependency
  };
};

/**
 * Hook to get trading status
 */
export const useTradingStatus = () => {
  const { data: accountData, isLoading, error } = useAccountData();
  
  return {
    isTrading: accountData?.isTrading || false,
    isInitialized: accountData?.isInitialized || false,
    drawdownProtection: accountData?.drawdownProtection || false,
    isLoading,
    error,
  };
};

/**
 * Hook to get account balance information
 */
export const useAccountBalance = () => {
  const { data: accountData, isLoading, error } = useAccountData();
  
  return {
    accountBalance: accountData?.accountBalance || 0,
    tradeBalance: accountData?.tradeBalance || 0,
    amountInTrade: accountData?.amountInTrade || 0,
    profit24h: accountData?.profit24h || 0,
    totalPnL: accountData?.totalPnL || 0,
    isLoading,
    error,
  };
};
