import { useQuery } from '@tanstack/react-query';
import { useSocket } from './useSocket.js';

/**
 * Hook to manage market data with React Query and WebSocket updates
 */
export const useMarketData = () => {
  // Get real-time updates from WebSocket
  const wsMarketData = useSocket('statusUpdate');

  // Use React Query for caching and fallback
  const { data: apiData, isLoading, error, refetch } = useQuery({
    queryKey: ['market-data'],
    queryFn: async () => {
      const response = await fetch('/api/status');
      if (!response.ok) {
        throw new Error('Failed to fetch market data');
      }
      const data = await response.json();
      return data.marketAnalysis;
    },
    staleTime: 5000, // Consider data fresh for 5 seconds
    refetchInterval: 30000, // Fallback polling every 30 seconds
    refetchOnWindowFocus: false,
  });

  // Merge WebSocket data with API data
  const marketData = {
    // Start with API data as base
    trends: apiData?.trends || [],
    volatility: apiData?.volatility || 0,
    strength: apiData?.strength || 0,
    monitoredSymbols: apiData?.monitoredSymbols || [],
    topRisers: apiData?.topRisers || [],
    topFallers: apiData?.topFallers || [],
    volumeSpikes: apiData?.volumeSpikes || [],
    hotOpportunities: apiData?.hotOpportunities || [],
    bullishVolumeSpikes: apiData?.bullishVolumeSpikes || [],
    bearishVolumeSpikes: apiData?.bearishVolumeSpikes || [],
    mlPredictions: apiData?.mlPredictions || [],
    mlPatterns: apiData?.mlPatterns || [],
    mlMonitoredSymbols: apiData?.mlMonitoredSymbols || [],
    
    // Override with WebSocket data if available
    ...wsMarketData?.marketAnalysis,
  };

  return {
    data: marketData,
    isLoading,
    error,
    refetch,
    isConnected: !!wsMarketData,
  };
};

/**
 * Hook to get real-time data statistics
 */
export const useRealTimeData = () => {
  const wsRealTimeData = useSocket('statusUpdate');

  const realTimeData = wsRealTimeData?.realTimeData || {
    totalSymbols: 0,
    dataPointsPerSecond: 0,
    rapidChanges: 0,
    volumeSpikes: 0,
  };

  return {
    data: realTimeData,
    isConnected: !!wsRealTimeData,
  };
};

/**
 * Hook to get top coins data
 */
export const useTopCoins = () => {
  const { data: statusData, isLoading, error } = useMarketData();
  const wsTopCoins = useSocket('topCoinsUpdate');

  const topCoins = wsTopCoins || statusData?.topCoins || [];

  return {
    data: topCoins,
    isLoading,
    error,
  };
};

/**
 * Hook to get storage statistics
 */
export const useStorageStats = () => {
  const wsStorageData = useSocket('statusUpdate');
  
  // Also fetch from API to get durable storage stats
  const { data: apiStats } = useQuery({
    queryKey: ['storage-stats'],
    queryFn: async () => {
      const response = await fetch('/api/storage/stats');
      if (!response.ok) throw new Error('Failed to fetch storage stats');
      return response.json();
    },
    staleTime: 10000,
    refetchInterval: 30000,
  });

  const storageStats = {
    ingestion: wsStorageData?.storageStats?.ingestion || apiStats?.ingestion || {},
    durable: apiStats?.durable || {},
    serving: wsStorageData?.storageStats?.serving || apiStats?.serving || {},
  };

  return {
    data: storageStats,
    isConnected: !!wsStorageData,
  };
};
