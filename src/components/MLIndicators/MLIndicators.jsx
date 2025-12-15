import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useMLStatus } from '../../hooks/useMLStatus.js';

const MLIndicators = () => {
  // Use existing ML status hook
  const { data: mlStatus } = useMLStatus();
  
  // Extract mlStatus from the hook's return value
  const mlData = mlStatus || {};

  // Fetch ML accuracy data
  const { data: telemetryStatus } = useQuery({
    queryKey: ['ml-accuracy'],
    queryFn: async () => {
      const response = await fetch('/api/ml/accuracy');
      if (!response.ok) throw new Error('Failed to fetch ML accuracy');
      return await response.json();
    },
    staleTime: 500,
    refetchInterval: 2000,
  });

  // PHASE 5: Fetch ML predictions count from Redis
  const { data: mlPredictionsCount } = useQuery({
    queryKey: ['ml-predictions-count'],
    queryFn: async () => {
      try {
        // Use inspect endpoint to get keys with pattern
        const response = await fetch('/api/redis/inspect?pattern=ml:predictions:*&limit=1000');
        if (!response.ok) throw new Error('Failed to fetch ML predictions count');
        const data = await response.json();
        return data.keys ? data.keys.length : 0;
      } catch (error) {
        console.error('Error fetching ML predictions count:', error);
        return 0;
      }
    },
    staleTime: 5000,
    refetchInterval: 10000, // Update every 10 seconds
    retry: 2,
  });

  // CRITICAL: Fetch accuracy from dedicated endpoint (not from old mlData.accuracy)
  const { data: accuracyData } = useQuery({
    queryKey: ['ml-accuracy'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/ml/accuracy');
        if (!response.ok) throw new Error('Failed to fetch ML accuracy');
        const data = await response.json();
        return data;
      } catch (error) {
        console.error('Error fetching ML accuracy:', error);
        return { accuracy: 0, totalPredictions: 0, timestamp: Date.now() };
      }
    },
    staleTime: 0, // Always consider stale - fetch fresh data immediately (crypto markets change by the second)
    refetchInterval: 10000, // Update every 10 seconds for real-time accuracy
    refetchOnWindowFocus: true,
  });

  // Define ML indicators
  const indicators = [
    {
      key: 'predictions',
      label: 'ML Predictions',
      short: 'PRED',
      getStatus: () => {
        // CRITICAL: NO FALLBACKS - Show real state or NO DATA
        if (mlPredictionsCount === undefined || mlPredictionsCount === null) {
          return 'no_data';  // Show gray indicator if data doesn't exist
        }
        return mlPredictionsCount > 0 ? 'active' : 'inactive';
      },
      getValue: () => {
        // CRITICAL: NO FALLBACKS - Return actual value or null
        return mlPredictionsCount !== undefined && mlPredictionsCount !== null ? mlPredictionsCount : null;
      },
    },
    {
      key: 'patterns',
      label: 'Patterns',
      short: 'PAT',
      getStatus: () => {
        // CRITICAL: NO FALLBACKS - Show real state or NO DATA
        const patterns = mlData?.patterns;
        if (!patterns || !Array.isArray(patterns)) {
          return 'no_data';  // Show gray indicator if data doesn't exist
        }
        return patterns.length > 0 ? 'active' : 'inactive';
      },
      getValue: () => {
        // CRITICAL: NO FALLBACKS - Return actual value or null
        const patterns = mlData?.patterns;
        return Array.isArray(patterns) ? patterns.length : null;
      },
    },
    {
      key: 'training',
      label: 'Training',
      short: 'TRN',
      getStatus: () => {
        // CRITICAL: NO FALLBACKS - Show real state or NO DATA
        const training = telemetryStatus?.training;
        if (!training || typeof training !== 'object') {
          return 'no_data';  // Show gray indicator if data doesn't exist
        }
        return training.state === 'running' ? 'active' : 'inactive';
      },
      getValue: () => {
        // CRITICAL: NO FALLBACKS - Return actual value or null
        const training = telemetryStatus?.training;
        if (!training || typeof training !== 'object') {
          return null;
        }
        return training.state === 'running' ? 1 : 0;
      },
    },
    {
      key: 'analysis',
      label: 'Analysis',
      short: 'ANL',
      getStatus: () => {
        // CRITICAL: NO FALLBACKS - Show real state or NO DATA
        const analysis = telemetryStatus?.analysis;
        if (!analysis || typeof analysis !== 'object') {
          return 'no_data';  // Show gray indicator if data doesn't exist
        }
        return analysis.state === 'running' ? 'active' : 'inactive';
      },
      getValue: () => {
        // CRITICAL: NO FALLBACKS - Return actual value or null
        const analysis = telemetryStatus?.analysis;
        if (!analysis || typeof analysis !== 'object') {
          return null;
        }
        return analysis.state === 'running' ? 1 : 0;
      },
    },
    {
      key: 'accuracy',
      label: 'Accuracy',
      short: 'ACC',
      getStatus: () => {
        // CRITICAL: NO FALLBACKS - Show real state or NO DATA
        if (!accuracyData || accuracyData.accuracy === undefined || accuracyData.accuracy === null) {
          return 'no_data';  // Show gray indicator if data doesn't exist
        }
        
        const accuracy = accuracyData.accuracy;
        const accValue = typeof accuracy === 'number' ? accuracy : 0;
        
        // Validate freshness - reject stale data (> 60 seconds old)
        if (accuracyData.timestamp) {
          const ageMs = Date.now() - accuracyData.timestamp;
          if (ageMs > 60000) {
            // Data is stale - show warning
            return 'warning';
          }
        }
        
        if (accValue >= 70) return 'active';
        if (accValue >= 50) return 'warning';
        return 'inactive';
      },
      getValue: () => {
        // CRITICAL: NO FALLBACKS - Return actual value or null
        if (!accuracyData || accuracyData.accuracy === undefined || accuracyData.accuracy === null) {
          return null;
        }
        return typeof accuracyData.accuracy === 'number' ? accuracyData.accuracy : null;
      },
    },
  ];

  const getStatusColor = (status) => {
    switch (status) {
      case 'active':
        return 'bg-green-500';
      case 'warning':
        return 'bg-yellow-500';
      case 'inactive':
        return 'bg-red-500';
      case 'no_data':
        return 'bg-gray-400';  // Gray for NO DATA (not fake green)
      default:
        return 'bg-gray-500';
    }
  };

  const getStatusBorderColor = (status) => {
    switch (status) {
      case 'active':
        return 'border-green-400';
      case 'warning':
        return 'border-yellow-400';
      case 'inactive':
        return 'border-red-400';
      case 'no_data':
        return 'border-gray-400';  // Gray border for NO DATA
      default:
        return 'border-gray-400';
    }
  };

  const handleIndicatorClick = (indicator) => {
    window.dispatchEvent(new CustomEvent('ui:details', {
      detail: {
        type: 'ml-indicators-details',
        data: {
          indicator: indicator.key,
          label: indicator.label,
          status: indicator.getStatus(),
          value: indicator.getValue(),
          mlStatus: mlData,
          telemetry: telemetryStatus,
        }
      }
    }));
  };

  return (
    <div className="flex flex-wrap items-center justify-center gap-1 w-full h-full p-0.5 overflow-hidden">
      {indicators.map((indicator) => {
        const status = indicator.getStatus();
        const color = getStatusColor(status);
        const borderColor = getStatusBorderColor(status);
        const value = indicator.getValue();
        const tooltip = `${indicator.label}: ${status === 'no_data' ? 'NO DATA' : status.toUpperCase()}${value !== null && value !== undefined ? ` (${value})` : ''}`;

        return (
          <button
            key={indicator.key}
            onClick={() => handleIndicatorClick(indicator)}
            className={`
              relative group flex items-center justify-center
              w-8 h-8 md:w-9 md:h-9
              ${color} ${borderColor}
              border-2 rounded-full
              cursor-pointer
              hover:scale-110 hover:shadow-lg
              transition-all duration-300
              active:scale-95
              flex-shrink-0
            `}
            title={tooltip}
          >
            {/* Glow effect for active indicators */}
            {status === 'active' && (
              <div className="absolute inset-0 rounded-full bg-green-400 opacity-30 animate-pulse" />
            )}
            
            {/* Indicator label - smaller and centered */}
            <span className="text-[7px] md:text-[8px] font-bold text-white uppercase tracking-tighter z-10 leading-none">
              {indicator.short}
            </span>
          </button>
        );
      })}
    </div>
  );
};

export default React.memo(MLIndicators);

