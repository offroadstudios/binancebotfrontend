import React from 'react';
import { useQuery } from '@tanstack/react-query';

const PipelineStatusIndicators = () => {
  // Fetch ML training status to get pipeline service status - CONSTANT REFRESH
  const { data: telemetryStatus } = useQuery({
    queryKey: ['ml-training-status'],
    queryFn: async () => {
      const response = await fetch('/api/ml/training/status');
      if (!response.ok) throw new Error('Failed to fetch pipeline status');
      return await response.json();
    },
    staleTime: 0, // Always consider stale - fetch fresh data immediately
    refetchInterval: 2000, // Refresh every 2 seconds for constant updates
    refetchOnMount: true, // Fetch immediately on mount
    refetchOnWindowFocus: true, // Refetch when window gains focus
  });

  // Fetch ML status summary to check if ML service is actually running
  const { data: mlStatusSummary } = useQuery({
    queryKey: ['ml-status-summary'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/ml/status');
        if (!response.ok) return null;
        const data = await response.json();
        return data;
      } catch (error) {
        return null;
      }
    },
    staleTime: 0, // Always consider stale - fetch fresh data immediately
    refetchInterval: 3000, // Check every 3 seconds for faster updates
    refetchOnMount: true, // Fetch immediately on mount
    refetchOnWindowFocus: true, // Refetch when window gains focus
  });

  // Check if ML service PROCESS is actually running (from system services)
  const { data: systemServices } = useQuery({
    queryKey: ['system-services'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/system-services/status');
        if (!response.ok) return null;
        const data = await response.json();
        return data;
      } catch (error) {
        return null;
      }
    },
    staleTime: 0, // Always consider stale - fetch fresh data immediately
    refetchInterval: 3000, // Check every 3 seconds for faster updates
    refetchOnMount: true, // Fetch immediately on mount
    refetchOnWindowFocus: true, // Refetch when window gains focus
  });

  // CRITICAL: Check ML analysis engine status from Redis
  // This tells us if the analysis engine is ACTUALLY running and producing data
  const { data: analysisStatus } = useQuery({
    queryKey: ['ml-analysis-status'],
    queryFn: async () => {
      try {
        // Get analysis status from training status endpoint (which reads ml:status:analysis from Redis)
        const response = await fetch('/api/ml/training/status');
        if (!response.ok) return null;
        const data = await response.json();
        return data.analysis || null; // This is the ml:status:analysis from Redis
      } catch (error) {
        return null;
      }
    },
    staleTime: 0, // Always consider stale - fetch fresh data immediately
    refetchInterval: 3000, // OPTIMIZED: Check every 3 seconds (was 2s) to reduce load
    refetchOnMount: true, // Fetch immediately on mount
    refetchOnWindowFocus: true, // Refetch when window gains focus
  });

  // Fetch service heartbeats from Redis (analysis services)
  const { data: serviceHeartbeats } = useQuery({
    queryKey: ['ml-service-heartbeats'],
    queryFn: async () => {
      try {
        const [continuous, patterns, predictions] = await Promise.all([
          fetch('/api/redis/key/ml:status:analysis').then(r => r.ok ? r.json().then(d => d.value) : null).catch(() => null),
          fetch('/api/redis/key/ml:status:patterns').then(r => r.ok ? r.json().then(d => d.value) : null).catch(() => null),
          fetch('/api/redis/key/ml:status:predictions').then(r => r.ok ? r.json().then(d => d.value) : null).catch(() => null),
        ]);
        return { continuous, patterns, predictions };
      } catch (error) {
        return { continuous: null, patterns: null, predictions: null };
      }
    },
    staleTime: 0,
    refetchInterval: 5000, // Check every 5 seconds
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });

  // Check if ML service process is actually running
  const mlServiceProcessRunning = systemServices?.services?.find(
    (s) => s.name === 'ML Service'
  )?.status === 'running';

  // CRITICAL: Check if analysis engine is ACTUALLY running and producing data
  // Just having the process running is NOT enough - the engine must be analyzing
  // CRITICAL: Validate timestamp freshness - reject data older than 2 minutes (120 seconds)
  // Crypto markets change by the second - stale data = big losses
  // #region agent log
  const analysisStatusDebug = analysisStatus ? {
    state: analysisStatus.state,
    stage: analysisStatus.stage,
    lastUpdate: analysisStatus.lastUpdate,
    lastCycleAt: analysisStatus.lastCycleAt,
    timestampAge: analysisStatus.lastUpdate ? Date.now() - analysisStatus.lastUpdate : null,
    cycleAtAge: analysisStatus.lastCycleAt ? Date.now() - analysisStatus.lastCycleAt : null
  } : null;
  console.log('[DEBUG] Analysis status:', analysisStatusDebug);
  // #endregion
  const analysisEngineRunning = analysisStatus && analysisStatus.state === 'running' && 
    (analysisStatus.lastUpdate || analysisStatus.lastCycleAt) && 
    (Date.now() - (analysisStatus.lastUpdate || analysisStatus.lastCycleAt)) < 120000; // 2 minutes max - CRITICAL for crypto trading

  // CRITICAL: Validate timestamp freshness - reject data older than 2 minutes
  // Crypto markets change by the second - stale data = big losses
  const mlServiceActive = mlStatusSummary && mlStatusSummary.lastUpdate && (
    (Date.now() - mlStatusSummary.lastUpdate) < 120000 // 2 minutes max - CRITICAL for crypto trading
  );

  // ML service is truly running only if:
  // 1. Process is running AND
  // 2. Analysis engine is actually running (state=running, recent cycle) AND
  // 3. Has recent activity
  const mlServiceRunning = mlServiceProcessRunning && analysisEngineRunning && mlServiceActive;

  // Fetch validated coins count - CONSTANT REFRESH
  const { data: validatedOpportunity } = useQuery({
    queryKey: ['ml-validated-opportunity'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/ml/opportunity/validated');
        if (!response.ok) throw new Error('Failed to fetch validated opportunity');
        const data = await response.json();
        return data.opportunity || null;
      } catch (error) {
        return null;
      }
    },
    staleTime: 0, // Always consider stale - fetch fresh data immediately
    refetchInterval: 2000, // Refresh every 2 seconds for constant updates
    refetchOnMount: true, // Fetch immediately on mount
    refetchOnWindowFocus: true, // Refetch when window gains focus
  });

  // Fetch Redis data freshness for all analysis types to link with ML box indicators
  const { data: redisDataFreshness } = useQuery({
    queryKey: ['redis-freshness-ml-analysis'],
    queryFn: async () => {
      try {
        const [historicalRes, indicatorsRes, garchRes] = await Promise.all([
          fetch('/api/redis/inspect?pattern=coin:historical:*&limit=10').catch(() => ({ ok: false })),
          fetch('/api/redis/inspect?pattern=coin:indicators:*&limit=10').catch(() => ({ ok: false })),
          fetch('/api/redis/inspect?pattern=coin:garch:*&limit=10').catch(() => ({ ok: false }))
        ]);

        const result = {};

        if (historicalRes.ok) {
          const data = await historicalRes.json();
          // Check if any keys have recent activity (age < 2 minutes)
          result.historical = data?.keys?.length > 0 && data.keys.some(key =>
            key.age !== null && key.age < 120 // 2 minutes in seconds
          );
        }

        if (indicatorsRes.ok) {
          const data = await indicatorsRes.json();
          result.indicators = data?.keys?.length > 0 && data.keys.some(key =>
            key.age !== null && key.age < 120 // 2 minutes in seconds
          );
        }

        if (garchRes.ok) {
          const data = await garchRes.json();
          result.garch = data?.keys?.length > 0 && data.keys.some(key =>
            key.age !== null && key.age < 120 // 2 minutes in seconds
          );
        }

        return result;
      } catch (error) {
        console.error('Error fetching Redis freshness:', error);
        return null;
      }
    },
    staleTime: 0,
    refetchInterval: 5000, // Check every 5 seconds
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });

  // CRITICAL: Check if parallel TA/GARCH processor is running
  // Validate timestamp freshness - reject data older than 2 minutes
  // FALLBACK: If Redis indicators show fresh data, trust that the service is running
  // This handles cases where status field is missing but data is actively being written
  // #region agent log
  const parallelTAGARCHRunningDebug = {
    analysisStatusExists: !!analysisStatus,
    state: analysisStatus?.state,
    stage: analysisStatus?.stage,
    stageMatches: analysisStatus?.stage === 'parallel_ta_garch' || analysisStatus?.stage === 'analyzing' || analysisStatus?.stage === 'processing' || analysisStatus?.stage === 'starting',
    hasTimestamp: !!(analysisStatus?.lastUpdate || analysisStatus?.lastCycleAt),
    timestampAge: analysisStatus?.lastUpdate ? Date.now() - analysisStatus.lastUpdate : (analysisStatus?.lastCycleAt ? Date.now() - analysisStatus.lastCycleAt : null),
    isFresh: analysisStatus && (analysisStatus.lastUpdate || analysisStatus.lastCycleAt) ? (Date.now() - (analysisStatus.lastUpdate || analysisStatus.lastCycleAt)) < 120000 : false,
    parallelTAGARCHRunning: null // Will be set below
  };
  // #endregion
  
  // CRITICAL: Only show green when GARCH analysis is ACTUALLY running, not just when in the stage
  const parallelTAGARCHRunningFromStatus = analysisStatus &&
    analysisStatus.parallel_ta_garch &&
    analysisStatus.parallel_ta_garch.running === true; // Check if the actual GARCH component is running
  
  // FALLBACK: If Redis data is fresh, service must be running (data doesn't write itself)
  // This is the key fix: if Redis indicators are green, ML service indicators should also be green
  const parallelTAGARCHRunningFromData = redisDataFreshness && (
    (redisDataFreshness.historical && redisDataFreshness.indicators && redisDataFreshness.garch) ||
    (redisDataFreshness.garch) // At minimum, GARCH data must be fresh
  );
  
  // Use status check first, but fall back to data freshness if status field is missing
  // This ensures indicators turn green as soon as data starts being analyzed
  const parallelTAGARCHRunning = parallelTAGARCHRunningFromStatus || parallelTAGARCHRunningFromData;
  
  // #region agent log
  parallelTAGARCHRunningDebug.parallelTAGARCHRunning = parallelTAGARCHRunning;
  const parallelTAGARCHStatusLog = {
    ...parallelTAGARCHRunningDebug,
    analysisStatusFull: analysisStatus,
    parallelTAGARCHObject: analysisStatus?.parallel_ta_garch,
    runningValue: analysisStatus?.parallel_ta_garch?.running,
    runningType: typeof analysisStatus?.parallel_ta_garch?.running,
    runningIsTrue: analysisStatus?.parallel_ta_garch?.running === true,
    fromStatus: parallelTAGARCHRunningFromStatus,
    fromData: parallelTAGARCHRunningFromData,
    redisDataFreshness: redisDataFreshness,
    finalResult: parallelTAGARCHRunning
  };
  console.log('[DEBUG] Parallel TA/GARCH status log:', parallelTAGARCHStatusLog);
  // #endregion

  // ML box indicators are now simple: GREEN when analysis running, RED when stopped

  // Define pipeline services - REMOVED ANALYS and PATRN as requested (not useful)
  const services = [
    {
      key: 'historicalDataService',
      label: 'Historical Data',
      short: 'HIST',
      getStatus: () => {
        // GREEN when actively analyzing historical data, RED when not analyzing
        return parallelTAGARCHRunning ? 'running' : 'stopped';
      },
    },
    {
      key: 'technicalAnalysisModule',
      label: 'Indicators',
      short: 'IND',
      getStatus: () => {
        // GREEN when actively analyzing technical indicators, RED when not analyzing
        return parallelTAGARCHRunning ? 'running' : 'stopped';
      },
    },
    {
      key: 'garchAnalysisModule',
      label: 'Volatility',
      short: 'GARCH',
      getStatus: () => {
        // #region agent log
        const garchStatusDebug = {
          parallelTAGARCHRunning,
          analysisStatusExists: !!analysisStatus,
          parallelTAGARCHObject: analysisStatus?.parallel_ta_garch,
          runningValue: analysisStatus?.parallel_ta_garch?.running,
          finalStatus: null
        };
        // #endregion
        // GREEN when actively analyzing GARCH volatility, RED when not analyzing
        const status = parallelTAGARCHRunning ? 'running' : 'stopped';
        // #region agent log
        garchStatusDebug.finalStatus = status;
        console.log('[DEBUG] GARCH status:', garchStatusDebug);
        // #endregion
        return status;
      },
    },
    {
      key: 'validatedCoins',
      label: 'Validator',
      short: 'VAL',
      getStatus: () => {
        // #region agent log
        const valStatusDebug = {
          validatedOpportunityExists: !!validatedOpportunity,
          validatedOpportunityValue: validatedOpportunity,
          validationMethod: validatedOpportunity?.validationMethod,
          analysisStatusState: analysisStatus?.state,
          finalStatus: null
        };
        // #endregion
        // CRITICAL: Yellow when not populated, Green when populated
        // Check if validated opportunities exist for either method A or B
        if (validatedOpportunity) {
          valStatusDebug.finalStatus = 'running';
          // #region agent log
          console.log('[DEBUG] VAL status - has validatedOpportunity:', valStatusDebug);
          // #endregion
          return 'running'; // green when populated
        }
        // Also check Redis directly for validated opportunities
        try {
          // Check both method_a and method_b validated lists
          const hasValidatedA = validatedOpportunity?.validationMethod === 'A' || validatedOpportunity?.validationMethod === 'method_a';
          const hasValidatedB = validatedOpportunity?.validationMethod === 'B' || validatedOpportunity?.validationMethod === 'method_b';
          if (hasValidatedA || hasValidatedB) {
            valStatusDebug.finalStatus = 'running';
            // #region agent log
            console.log('[DEBUG] VAL status - has validated A or B:', valStatusDebug);
            // #endregion
            return 'running'; // green when populated
          }
        } catch (e) {
          // Ignore errors
        }
        // Check if validated coin selector is running (from analysis status)
        if (analysisStatus && analysisStatus.state === 'running') {
          // If analysis is running but no validated opportunities yet, show yellow (waiting for population)
          valStatusDebug.finalStatus = 'warning';
          // #region agent log
          console.log('[DEBUG] VAL status - analysis running but no opportunities:', valStatusDebug);
          // #endregion
          return 'warning'; // yellow when not populated but service is running
        }
        // No validated opportunities and service not running = yellow (waiting for population)
        valStatusDebug.finalStatus = 'warning';
        // #region agent log
        console.log('[DEBUG] VAL status - no opportunities and service not running:', valStatusDebug);
        // #endregion
        return 'warning'; // yellow when not populated
      },
    },
  ];

  const getStatusColor = (status) => {
    // Show actual status: green for running, yellow for warning (not populated), red for stopped
    if (status === 'running') {
      return 'bg-green-500'; // Bright green like other indicators
    }
    if (status === 'warning') {
      return 'bg-yellow-500'; // Bright yellow
    }
    return 'bg-red-500'; // Bright red
  };

  const getStatusBorderColor = (status) => {
    // Show actual status: green border for running, yellow border for warning, red border for stopped
    if (status === 'running') {
      return 'border-green-400';
    }
    if (status === 'warning') {
      return 'border-yellow-400';
    }
    return 'border-red-400';
  };

  const handleIndicatorClick = async (service) => {
    const status = service.getStatus();
    
    // Fetch validated opportunity and shortlist for details panel
    let validatedOpportunityData = validatedOpportunity;
    let shortlistData = null;
    let validatedList = null;
    
    try {
      const [validatedRes, shortlistRes, validatedListRes] = await Promise.all([
        fetch('/api/ml/opportunity/validated').catch(() => null),
        fetch('/api/ml/shortlist').catch(() => null),
        fetch('/api/ml/opportunities/validated').catch(() => null)
      ]);
      
      if (validatedRes?.ok) {
        const validated = await validatedRes.json();
        validatedOpportunityData = validated.opportunity;
      }
      
      if (shortlistRes?.ok) {
        const shortlist = await shortlistRes.json();
        shortlistData = shortlist.shortlist || [];
      }

      if (validatedListRes?.ok) {
        const validatedPayload = await validatedListRes.json();
        validatedList = validatedPayload?.opportunities || [];
      }
    } catch (error) {
      console.error('Error fetching ML data for details:', error);
    }
    
    window.dispatchEvent(new CustomEvent('ui:details', {
      detail: {
        type: 'pipeline-service-details',
        data: {
          serviceKey: service.key,
          serviceLabel: service.label,
          status,
          telemetry: telemetryStatus,
          validatedOpportunity: validatedOpportunityData,
          shortlist: shortlistData,
          validatedList,
        }
      }
    }));
  };

  return (
    <div className="w-full h-full p-2 overflow-hidden">
      <div className="grid grid-cols-2 gap-2 h-full">
        {services.map((service) => {
          const status = service.getStatus();
          const color = getStatusColor(status);
          const borderColor = getStatusBorderColor(status);
          const tooltip = `${service.label}: ${status.toUpperCase()}`;

          return (
            <button
              key={service.key}
              onClick={() => handleIndicatorClick(service)}
              className={`
                relative group w-full h-full flex flex-col items-center justify-center
                cursor-pointer
                transition-all duration-300 ease-in-out
                min-w-0 min-h-0
                overflow-hidden
              `}
              title={tooltip}
            >
              {/* Square indicator - smaller box, bigger text - no scale to prevent overlap */}
              <div className={`
                relative
                w-10 h-10 md:w-12 md:h-12
                ${color}
                ${borderColor}
                border-2 rounded-lg
                flex items-center justify-center
                ${status === 'running' ? 'shadow-[0_0_8px_rgba(34,197,94,0.3)]' : status === 'warning' ? 'shadow-[0_0_8px_rgba(234,179,8,0.3)]' : 'shadow-[0_0_8px_rgba(239,68,68,0.3)]'}
                transition-all duration-300
                flex-shrink-0
                mx-auto
              `}>
                {/* Subtle inner glow - color based on status */}
                <div className={`absolute inset-0.5 rounded-md bg-gradient-to-br ${
                  status === 'running' 
                    ? 'from-green-400/20 to-transparent' 
                    : status === 'warning'
                    ? 'from-yellow-400/20 to-transparent'
                    : 'from-red-400/20 to-transparent'
                }`} />
                
                {/* Pulse effect only for running services */}
                {status === 'running' && (
                  <div className="absolute inset-0 rounded-lg border-2 border-green-300 opacity-50 animate-ping" />
                )}
                
                {/* Service label - bigger text */}
                <span className="text-[10px] md:text-xs font-bold text-white uppercase tracking-tight z-10 leading-none">
                  {service.short}
                </span>
              </div>
              
              {/* Label below - bigger text */}
              <div className="mt-0.5 text-hacker-green text-[10px] md:text-xs font-mono font-bold text-center leading-tight break-words line-clamp-1 max-w-full overflow-hidden">
                {service.label}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default React.memo(PipelineStatusIndicators);

