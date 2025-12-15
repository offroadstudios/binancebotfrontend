import { useQuery } from '@tanstack/react-query';

/**
 * Hook to fetch GARCH analysis data for a symbol
 */
export const useGARCHAnalysis = (symbol) => {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['garch-analysis', symbol],
    queryFn: async () => {
      if (!symbol) return null;
      const response = await fetch(`/api/garch-analysis/${symbol}`);
      if (!response.ok) {
        throw new Error('Failed to fetch GARCH analysis');
      }
      return response.json();
    },
    enabled: !!symbol,
    staleTime: 10000, // Consider data fresh for 10 seconds
    refetchInterval: 30000, // Refetch every 30 seconds
    refetchOnWindowFocus: false,
  });

  return {
    data,
    isLoading,
    error,
    refetch,
  };
};













