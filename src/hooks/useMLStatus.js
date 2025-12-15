import { useQuery } from '@tanstack/react-query';
import { useSocket } from './useSocket.js';

/**
 * Hook to manage ML engine status with React Query and WebSocket updates
 */
export const useMLStatus = () => {
  // Get real-time updates from WebSocket
  const wsMLData = useSocket('statusUpdate');

  // Use React Query for caching and fallback
  // CRITICAL: Validates data freshness - rejects data older than 60 seconds
  const { data: apiData, isLoading, error, refetch } = useQuery({
    queryKey: ['ml-status'],
    queryFn: async () => {
      const response = await fetch('/api/status');
      if (!response.ok) {
        throw new Error('Failed to fetch ML status');
      }
      const data = await response.json();
      const mlStatus = data.mlStatus;
      
      // CRITICAL: Validate data freshness - reject data older than 60 seconds
      const currentTime = Date.now();
      const maxAgeMs = 60000; // 60 seconds - crypto markets change by the second
      
      if (mlStatus && mlStatus.timestamp) {
        const ageMs = currentTime - mlStatus.timestamp;
        if (ageMs > maxAgeMs) {
          console.warn(`⚠️ Stale ML status data detected (age=${(ageMs/1000).toFixed(1)}s). Refreshing...`);
          // Trigger automatic refresh
          await refetch();
          return null; // Return null to trigger refetch
        }
      }
      
      // Filter out stale predictions
      if (mlStatus && mlStatus.predictions && Array.isArray(mlStatus.predictions)) {
        mlStatus.predictions = mlStatus.predictions.filter(pred => {
          if (!pred || !pred.timestamp) return false;
          const predTimestamp = typeof pred.timestamp === 'string' ? parseInt(pred.timestamp) : pred.timestamp;
          const ageMs = currentTime - predTimestamp;
          return ageMs <= maxAgeMs;
        });
      }
      
      return mlStatus;
    },
    staleTime: 0, // Always consider stale - fetch fresh data immediately (crypto markets change by the second)
    refetchInterval: 30000, // Refetch every 30 seconds for real-time updates
    refetchOnWindowFocus: true, // Refetch when window gains focus
  });

  const { data: modelData } = useQuery({
    queryKey: ['ml-models'],
    queryFn: async () => {
      const response = await fetch('/api/ml/models');
      if (!response.ok) {
        return [];
      }
      const data = await response.json();
      return data.models || [];
    },
    staleTime: 60000,
    refetchInterval: 120000,
    refetchOnWindowFocus: false,
  });

  // CRITICAL: Fetch accuracy from dedicated endpoint (not from old mlData.accuracy)
  const { data: accuracyData } = useQuery({
    queryKey: ['ml-accuracy'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/ml/accuracy');
        if (!response.ok) return { accuracy: 0, totalPredictions: 0, timestamp: Date.now() };
        return await response.json();
      } catch (error) {
        return { accuracy: 0, totalPredictions: 0, timestamp: Date.now() };
      }
    },
    staleTime: 0, // Always consider stale - fetch fresh data immediately
    refetchInterval: 10000, // Update every 10 seconds for real-time accuracy
    refetchOnWindowFocus: true,
  });

  // Merge WebSocket data with API data
  const mlStatus = {
    // Start with API data as base
    isLearning: apiData?.isLearning || false,
    isAnalyzing: apiData?.isAnalyzing || false,
    // CRITICAL: Use accuracy from dedicated endpoint (not from old mlData.accuracy)
    accuracy: accuracyData?.accuracy || apiData?.accuracy || 0,
    learningTime: apiData?.learningTime || 0,
    learningHours: apiData?.learningHours || 0,
    totalPredictions: accuracyData?.totalPredictions || apiData?.totalPredictions || 0,
    correctPredictions: accuracyData?.correctPredictions || apiData?.correctPredictions || 0,
    dataRate: apiData?.dataRate || 0,
    symbolsTracked: apiData?.symbolsTracked || 0,
    symbolsWithIndicators: apiData?.symbolsWithIndicators || 0,
    summary: apiData?.summary || null,
    models: modelData || [],
    
    // Override with WebSocket data if available
    ...wsMLData?.mlStatus,
  };

  return {
    data: mlStatus,
    isLoading,
    error,
    refetch,
    isConnected: !!wsMLData,
  };
};

/**
 * Hook to get ML predictions
 */
export const useMLPredictions = () => {
  const { data: statusData, isLoading, error } = useMLStatus();
  const wsMarketData = useSocket('statusUpdate');

  const predictions = wsMarketData?.marketAnalysis?.mlPredictions || [];

  return {
    predictions,
    isLoading,
    error,
  };
};

/**
 * Hook to get ML patterns
 */
export const useMLPatterns = () => {
  const { data: statusData, isLoading, error } = useMLStatus();
  const wsMarketData = useSocket('statusUpdate');

  const patterns = wsMarketData?.marketAnalysis?.mlPatterns || [];

  return {
    patterns,
    isLoading,
    error,
  };
};
