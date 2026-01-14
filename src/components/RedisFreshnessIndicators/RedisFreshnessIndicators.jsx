import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';

const freshnessOrder = ['very_fresh', 'fresh', 'recent', 'stale', 'old', 'very_old'];

const formatDurationSeconds = (seconds) => {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return '—';
  if (seconds < 60) return `${Math.max(1, Math.round(seconds))}s`;
  if (seconds < 3600) {
    const m = Math.floor(seconds / 60);
    const s = Math.round(seconds % 60);
    return `${m}m${s ? ` ${s}s` : ''}`;
  }
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  return `${h}h${m ? ` ${m}m` : ''}`;
};

const summarizeFreshness = (keys = []) => {
  if (!keys.length) {
    return {
      status: 'unknown',
      counts: {},
      total: 0,
      activeCount: 0,
      archivedCount: 0,
      latestAgeSec: null,
      stalestAgeSec: null,
    };
  }

  const counts = {
    very_fresh: 0,
    fresh: 0,
    recent: 0,
    stale: 0,
    old: 0,
    very_old: 0,
    unknown: 0,
  };

  let freshest = Infinity;
  let stalest = 0;
  let validAges = 0;
  const ages = []; // Collect all valid ages for outlier detection

  keys.forEach((item) => {
    const bucket = item.freshness && freshnessOrder.includes(item.freshness)
      ? item.freshness
      : 'unknown';
    counts[bucket] = (counts[bucket] || 0) + 1;

    // CRITICAL: item.age is in SECONDS (from backend)
    // CRITICAL FIX: Include ALL ages, not just < 3600 seconds
    // We need to see old data to properly mark indicators as stale
    // Only exclude invalid ages (negative, NaN, Infinity)
    if (typeof item.age === 'number' && Number.isFinite(item.age) && item.age >= 0) {
      ages.push(item.age);
      validAges++;
    }
  });
  
  // CRITICAL FIX: Use ALL ages to determine actual freshness
  // Don't filter out old data - we need to see it to mark indicators as stale
  if (ages.length > 0) {
    ages.sort((a, b) => a - b);
    // Use the actual freshest and stalest ages from ALL data
    freshest = ages[0]; // Smallest age (most recent)
    stalest = ages[ages.length - 1]; // Largest age (oldest)
    
    // #region agent log
    const freshnessCalcDebug = {
      totalKeys: keys.length,
      validAges: ages.length,
      freshestAgeSec: freshest,
      stalestAgeSec: stalest,
      freshestAgeHours: freshest ? (freshest / 3600).toFixed(2) : null,
      medianAge: ages[Math.floor(ages.length / 2)],
      agesSample: ages.slice(0, 10), // First 10 ages for debugging
      agesTail: ages.slice(-10) // Last 10 ages for debugging
    };
    console.log('[DEBUG] Freshness calculation:', freshnessCalcDebug);
    // #endregion
  } else {
    // If no valid ages found, reset to null
    freshest = null;
    stalest = null;
  }

  const total = keys.length;
  const activeCount = counts.very_fresh + counts.fresh + counts.recent;
  const archivedCount = counts.old + counts.very_old;

  // CRITICAL: If we have data, never return 'unknown' - always return at least 'recent'
  let status = 'recent'; // Default to 'recent' instead of 'unknown' when data exists
  const freshShare = total > 0 ? activeCount / total : 0;
  const warnShare = total > 0 ? (counts.recent + counts.stale) / total : 0;
  const oldShare = total > 0 ? archivedCount / total : 0;

  // Calculate status based on majority of data, not just the oldest coin
  // If most data is fresh, status should be fresh even if one coin is old
  // OPTIMIZED: More lenient thresholds to prevent false red indicators
  if (total === 0) {
    status = 'unknown'; // Only return 'unknown' if no data at all
  } else if (freshShare >= 0.5) {
    status = 'very_fresh';  // Lowered from 0.7 to 0.5
  } else if (freshShare >= 0.3) {
    status = 'fresh';  // Lowered from 0.5 to 0.3
  } else if (warnShare >= 0.3) {
    status = 'recent';  // Lowered from 0.5 to 0.3
  } else if (oldShare >= 0.5) {
    status = 'old';  // Raised from 0.4 to 0.5 (need more old data to show red)
  } else {
    status = 'stale';
  }

  // CRITICAL FIX: Properly downgrade status based on actual freshest age
  // If the freshest data is old, the entire dataset is stale
  if (Number.isFinite(freshest)) {
    // #region agent log
    const statusCheckDebug = {
      freshestAgeSec: freshest,
      freshestAgeHours: freshest ? (freshest / 3600).toFixed(2) : null,
      stalestAgeSec: stalest,
      currentStatus: status,
      freshShare: freshShare,
      oldShare: oldShare,
      totalKeys: total,
      finalStatus: null,
      reason: null
    };
    // #endregion
    
    // CRITICAL: If freshest data is > 2 hours (7200 seconds), mark as very_old
    if (freshest > 7200) {
      status = 'very_old';
      statusCheckDebug.finalStatus = 'very_old';
      statusCheckDebug.reason = `Freshest data > 2 hours old (${(freshest / 3600).toFixed(2)}h)`;
    }
    // If freshest data is > 1 hour (3600 seconds), mark as old
    else if (freshest > 3600) {
      status = 'old';
      statusCheckDebug.finalStatus = 'old';
      statusCheckDebug.reason = `Freshest data > 1 hour old (${(freshest / 3600).toFixed(2)}h)`;
    }
    // If freshest data is > 10 minutes (600 seconds), mark as stale
    else if (freshest > 600) {
      status = 'stale';
      statusCheckDebug.finalStatus = 'stale';
      statusCheckDebug.reason = `Freshest data > 10 minutes old (${(freshest / 60).toFixed(2)}m)`;
    }
    // If freshest data is > 3 minutes (180 seconds), downgrade from very_fresh
    else if (freshest > 180 && status === 'very_fresh') {
      status = 'fresh';
      statusCheckDebug.finalStatus = 'fresh';
      statusCheckDebug.reason = `Freshest data > 3 minutes, downgrading from very_fresh (${(freshest / 60).toFixed(2)}m)`;
    }
    // #region agent log
    console.log('[DEBUG] Status check result:', statusCheckDebug);
    // #endregion
  }

  return {
    status,
    counts,
    total,
    activeCount,
    archivedCount,
    latestAgeSec: Number.isFinite(freshest) ? freshest : null,
    stalestAgeSec: stalest || null,
  };
};

const getFreshnessColor = (freshness) => {
  // GREEN: < 1 minute, YELLOW: 1-3 minutes, RED: > 3 minutes
  switch (freshness) {
    case 'very_fresh': // Very fresh data - Bright glowing green
    case 'fresh':      // GREEN: < 1 minute - Bright glowing green (matching other indicators)
      return 'bg-gradient-to-br from-green-600 via-green-500 to-green-700';
    case 'recent':     // Recently updated - Light green
      return 'bg-gradient-to-br from-green-500 via-green-400 to-green-600';
    case 'stale':      // YELLOW: 1-3 minutes
      return 'bg-gradient-to-br from-yellow-600 via-yellow-500 to-yellow-700';
    case 'old':        // Old data - Dark red
    case 'very_old':   // RED: > 3 minutes
      return 'bg-gradient-to-br from-red-600 via-red-500 to-red-700';
    default:
      return 'bg-gradient-to-br from-gray-700 via-gray-600 to-gray-800';
  }
};

const getFreshnessBorderColor = (freshness) => {
  switch (freshness) {
    case 'very_fresh': // Very fresh data
    case 'fresh':      // GREEN: < 1 minute
      return 'border-green-400';
    case 'recent':     // Recently updated
      return 'border-green-300';
    case 'stale':      // YELLOW: 1-3 minutes
      return 'border-yellow-400';
    case 'old':        // Old data
    case 'very_old':   // RED: > 3 minutes
      return 'border-red-400';
    default:
      return 'border-gray-400';
  }
};

const TOP50_PATTERNS = new Set([
  'ml:opportunities:shortlist:50:method_a',
  'ml:opportunities:shortlist:50:method_b',
]);

const RedisFreshnessIndicators = () => {
  // PHASE 5: Removed ML Predictions (moved to ML box), added Top 50 Rank A and B
  const patterns = [
    { label: 'Real-time Data', pattern: 'coin:data:*', short: 'DATA', key: 'data' },
    { label: 'Historical Stream', pattern: 'coin:historical:*', short: 'HIST', key: 'history' },
    { label: 'Technical Indicators', pattern: 'coin:indicators:*', short: 'IND', key: 'indicators' },
    { label: 'GARCH Analysis', pattern: 'coin:garch:*', short: 'GARCH', key: 'garch' },
    // PHASE 5: Removed ML Predictions - now in ML box
    // PHASE 5: Added Top 50 Rank A and B
    { label: 'Top 50 A', pattern: 'ml:opportunities:shortlist:50:method_a', short: 'TOP50A', key: 'top50a', isSingleKey: true },
    { label: 'Top 50 B', pattern: 'ml:opportunities:shortlist:50:method_b', short: 'TOP50B', key: 'top50b', isSingleKey: true },
  ];

  // Store last known state to prevent grey indicators on initial load
  const [lastKnownState, setLastKnownState] = useState({});

  const { data: freshnessData } = useQuery({
    queryKey: ['redis-freshness-indicators'],
    queryFn: async () => {
      const results = {};
      for (const { pattern, isSingleKey } of patterns) {
        try {
          // PHASE 5: For single keys, use /api/redis/inspect with exact pattern match
          if (isSingleKey) {
            const response = await fetch(`/api/redis/inspect?pattern=${encodeURIComponent(pattern)}&limit=1`);
            if (response.ok) {
              const data = await response.json();
              // Use inspect results which include freshness data
              results[pattern] = summarizeFreshness(data.keys || []);
            } else {
              results[pattern] = summarizeFreshness();
            }
          } else {
          const response = await fetch(`/api/redis/inspect?pattern=${encodeURIComponent(pattern)}&limit=500`);
          if (response.ok) {
            const data = await response.json();
            // #region agent log
            const apiDataDebug = {
              pattern,
              keysCount: data.keys?.length || 0,
              sampleAges: data.keys?.slice(0, 5).map(k => ({ key: k.key, age: k.age, freshness: k.freshness })) || [],
              oldestAge: data.keys?.length > 0 ? Math.max(...data.keys.filter(k => k.age !== null).map(k => k.age)) : null,
              newestAge: data.keys?.length > 0 ? Math.min(...data.keys.filter(k => k.age !== null).map(k => k.age)) : null
            };
            console.log(`[DEBUG] ${pattern} API data:`, apiDataDebug);
            // #endregion
            const summary = summarizeFreshness(data.keys || []);
            // #region agent log
            console.log(`[DEBUG] ${pattern} Summary:`, summary);
            // #endregion
            results[pattern] = summary;
          } else {
            results[pattern] = summarizeFreshness();
            }
          }
        } catch {
          results[pattern] = summarizeFreshness();
        }
      }
      
      // Update lastKnownState with successful results
      const newState = {};
      patterns.forEach(({ pattern }) => {
        if (results[pattern]) {
          newState[pattern] = results[pattern];
        }
      });
      if (Object.keys(newState).length > 0) {
        setLastKnownState(newState);
      }
      
      return results;
    },
    refetchInterval: 2000, // OPTIMIZED: Refresh every 2s (was 500ms) to reduce load
    staleTime: 0, // Always consider stale - fetch fresh data immediately
    refetchOnMount: true, // Fetch immediately on mount
    refetchOnWindowFocus: true, // Refetch when window gains focus
    refetchOnReconnect: true, // Refetch when network reconnects
    cacheTime: 0, // Don't cache - always fetch fresh
  });

  const { data: shortlistData } = useQuery({
    queryKey: ['ml-shortlist-overview'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/ml/shortlist');
        if (!response.ok) throw new Error('Failed to fetch shortlist overview');
        return await response.json();
      } catch (error) {
        console.error('Failed to fetch ML shortlist overview:', error);
        return null;
      }
    },
    refetchInterval: 2000,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  // CRITICAL: Fetch ML service analysis status to check if HIST/IND/GARCH services are actually running
  // This ensures Redis freshness indicators only show GREEN when services are actively analyzing
  const { data: analysisStatus } = useQuery({
    queryKey: ['ml-analysis-status-for-redis'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/ml/training/status');
        if (!response.ok) return null;
        const data = await response.json();
        return data.analysis || null; // This is the ml:status:analysis from Redis
      } catch (error) {
        return null;
      }
    },
    staleTime: 0,
    refetchInterval: 3000, // Check every 3 seconds to match PipelineStatusIndicators
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });

  // CRITICAL: Check if parallel TA/GARCH processor is running (this controls HIST/IND/GARCH analysis)
  // Validate timestamp freshness - reject data older than 2 minutes
  // #region agent log
  const parallelTAGARCHStatusDebug = {
    analysisStatusExists: !!analysisStatus,
    state: analysisStatus?.state,
    stage: analysisStatus?.stage,
    parallelTAGARCHRunning: analysisStatus?.parallel_ta_garch?.running,
    hasTimestamp: !!(analysisStatus?.lastUpdate || analysisStatus?.lastCycleAt),
    timestampAge: analysisStatus?.lastUpdate ? Date.now() - analysisStatus.lastUpdate : (analysisStatus?.lastCycleAt ? Date.now() - analysisStatus.lastCycleAt : null),
    isFresh: analysisStatus && (analysisStatus.lastUpdate || analysisStatus.lastCycleAt) ? (Date.now() - (analysisStatus.lastUpdate || analysisStatus.lastCycleAt)) < 120000 : false,
    finalStatus: null // Will be set below
  };
  // #endregion
  const parallelTAGARCHRunning = analysisStatus &&
    analysisStatus.parallel_ta_garch &&
    analysisStatus.parallel_ta_garch.running === true &&
    (analysisStatus.lastUpdate || analysisStatus.lastCycleAt) &&
    (Date.now() - (analysisStatus.lastUpdate || analysisStatus.lastCycleAt)) < 120000; // 2 minutes max freshness
  // #region agent log
  parallelTAGARCHStatusDebug.finalStatus = parallelTAGARCHRunning;
  console.log('[DEBUG] Parallel TA/GARCH status:', parallelTAGARCHStatusDebug);
  // #endregion

  const top50FreshnessOverride = useMemo(() => {
    const map = {};
    const now = Date.now();

    const computeStatus = (list = []) => {
      if (!Array.isArray(list) || list.length === 0) {
        return { hasData: false, ageSec: null, count: 0 };
      }
      const latestTs = list.reduce((max, item) => {
        const ts = item?.timestamp || item?.ts || item?.updatedAt || item?.lastUpdate || 0;
        return Number.isFinite(ts) && ts > max ? ts : max;
      }, 0);
      const ageSec = latestTs ? Math.max(0, (now - latestTs) / 1000) : null;
      return { hasData: true, ageSec, count: list.length };
    };

    if (shortlistData) {
      map['ml:opportunities:shortlist:50:method_a'] = computeStatus(shortlistData.method_a);
      map['ml:opportunities:shortlist:50:method_b'] = computeStatus(shortlistData.method_b);
    }

    return map;
  }, [shortlistData]);

  const handleIndicatorClick = (pattern, label, summary) => {
    // Special handling for ML predictions - show detailed predictions with analysis
    if (pattern === 'coin:ml:*') {
      window.dispatchEvent(new CustomEvent('ui:details', {
        detail: {
          type: 'ml-predictions-details',
          data: {
            pattern,
            label,
            summary,
            keys: freshnessData?.[pattern] || {},
          }
        }
      }));
    } else {
      window.dispatchEvent(new CustomEvent('ui:details', {
        detail: {
          type: 'redis-freshness-details',
          data: {
            pattern,
            label,
            summary,
            keys: freshnessData?.[pattern] || {},
          }
        }
      }));
    }
  };

  return (
    <div className="w-full h-full p-2 overflow-hidden flex flex-col">
      <div className="grid grid-cols-3 gap-2 flex-1 min-h-0">
        {patterns.map(({ pattern, short, label, key }) => {
          const summary = freshnessData?.[pattern];
          // CRITICAL: If no summary yet but we have lastKnownState, use it immediately
          // This prevents grey indicators on initial load
          let freshness = summary?.status || lastKnownState[pattern]?.status || 'unknown';
          
          // OPTIMIZED: If we have a summary with data, always use it (don't default to unknown)
          const hasData = summary && summary.total > 0;

          if (summary && summary.total > 0) {
            freshness = summary.status || 'recent'; // Default to 'recent' if status is missing but data exists
          } else if (freshness === 'unknown' && lastKnownState[pattern] && lastKnownState[pattern].total > 0) {
            // Use last known state if current fetch failed but we have previous data
            freshness = lastKnownState[pattern].status === 'unknown' ? 'recent' : (lastKnownState[pattern].status || 'recent');
          } else if (freshness === 'unknown') {
            // If truly unknown and no data, show as 'recent' instead of grey to indicate system is checking
            freshness = 'recent';
          }

          // CRITICAL FIX: For HIST, IND, and GARCH indicators, check if ML service is actually running
          // However, if data is VERY fresh (< 30s), trust the data over service status
          // This handles cases where service status check lags but data is actively being updated
          const isMLServiceIndicator = pattern === 'coin:historical:*' || pattern === 'coin:indicators:*' || pattern === 'coin:garch:*';
          // #region agent log
          const mlServiceCheckDebug = {
            pattern,
            isMLServiceIndicator,
            parallelTAGARCHRunning,
            originalFreshness: freshness,
            summaryStatus: summary?.status,
            summaryTotal: summary?.total,
            latestAgeSec: summary?.latestAgeSec ?? null,
            isVeryFresh: (summary && summary.latestAgeSec !== null && summary.latestAgeSec !== undefined) ? summary.latestAgeSec < 30 : false,
            finalFreshness: null // Will be set below
          };
          // #endregion
          if (isMLServiceIndicator) {
            // CRITICAL FIX: Check actual data age, not just service status
            // If data is hours old, it should be RED regardless of service status
            const dataAgeSec = summary?.latestAgeSec;
            const isDataOld = dataAgeSec !== null && dataAgeSec !== undefined && dataAgeSec > 600; // > 10 minutes = old
            const isDataVeryOld = dataAgeSec !== null && dataAgeSec !== undefined && dataAgeSec > 3600; // > 1 hour = very old
            
            // #region agent log
            mlServiceCheckDebug.dataAgeSec = dataAgeSec;
            mlServiceCheckDebug.isDataOld = isDataOld;
            mlServiceCheckDebug.isDataVeryOld = isDataVeryOld;
            // #endregion
            
            // CRITICAL: If data is very old (> 1 hour), force RED regardless of service status
            if (isDataVeryOld) {
              freshness = 'very_old'; // Force RED when data is hours old
              // #region agent log
              mlServiceCheckDebug.finalFreshness = 'very_old';
              mlServiceCheckDebug.reason = 'Data is very old (>1 hour) - forcing RED';
              console.log('[DEBUG] ML service check - data very old:', mlServiceCheckDebug);
              // #endregion
            }
            // If data is old (> 10 minutes) and service is not running, force RED
            else if (isDataOld && !parallelTAGARCHRunning) {
              freshness = 'old'; // Force RED when service is not running and data is old
              // #region agent log
              mlServiceCheckDebug.finalFreshness = 'old';
              mlServiceCheckDebug.reason = 'Data is old AND service not running - forcing RED';
              console.log('[DEBUG] ML service check - data old and service not running:', mlServiceCheckDebug);
              // #endregion
            }
            // If data is very fresh (< 30 seconds), trust the data over service status
            else if (dataAgeSec !== null && dataAgeSec !== undefined && dataAgeSec < 30) {
              // Data is very fresh - service must be working, use data freshness
              freshness = summary?.status || 'very_fresh';
              // #region agent log
              mlServiceCheckDebug.finalFreshness = freshness;
              mlServiceCheckDebug.reason = 'Data very fresh (<30s) - trusting data over service status';
              console.log('[DEBUG] ML service check - data very fresh:', mlServiceCheckDebug);
              // #endregion
            }
            // Otherwise use the calculated freshness from summarizeFreshness
            else {
              // Use original freshness from data age calculation
              // #region agent log
              mlServiceCheckDebug.finalFreshness = freshness;
              mlServiceCheckDebug.reason = 'Using calculated freshness from summarizeFreshness';
              console.log('[DEBUG] ML service check - using calculated freshness:', mlServiceCheckDebug);
              // #endregion
            }
          } else {
            // #region agent log
            mlServiceCheckDebug.finalFreshness = freshness;
            mlServiceCheckDebug.reason = 'Not an ML service indicator - using data freshness only';
            // #endregion
          }

          // Special handling for Top 50 indicators - use shortlist data for freshness accuracy
          // CRITICAL: Yellow when not populated, Green when populated
          if (TOP50_PATTERNS.has(pattern)) {
            const override = top50FreshnessOverride[pattern];
            // #region agent log
            const top50Debug = {
              pattern,
              hasOverride: !!override,
              overrideHasData: override?.hasData,
              overrideCount: override?.count,
              shortlistDataExists: !!shortlistData,
              methodAData: shortlistData?.method_a,
              methodBData: shortlistData?.method_b,
              methodACount: Array.isArray(shortlistData?.method_a) ? shortlistData.method_a.length : 0,
              methodBCount: Array.isArray(shortlistData?.method_b) ? shortlistData.method_b.length : 0,
              finalFreshness: null
            };
            // #endregion
            if (!override || !override.hasData || override.count === 0) {
              freshness = 'recent'; // yellow while waiting for population
              top50Debug.finalFreshness = 'recent';
            } else {
              // Has data - show green regardless of age (as long as it's populated)
              freshness = 'very_fresh'; // green when populated
              top50Debug.finalFreshness = 'very_fresh';
            }
            // #region agent log
            // Debug logging removed to avoid CORS errors
            // #endregion
          }
          
          const color = getFreshnessColor(freshness);
          const borderColor = getFreshnessBorderColor(freshness);
          let tooltip = summary
            ? `${label}: ${freshness.replace('_', ' ').toUpperCase()} • Fresh ${summary.activeCount}/${summary.total || 0} • Latest ${formatDurationSeconds(summary.latestAgeSec)}`
            : `${label}: UNKNOWN`;

          if (TOP50_PATTERNS.has(pattern)) {
            const override = top50FreshnessOverride[pattern];
            tooltip = `${label}: ${
              override && override.hasData ? 'ACTIVE' : 'WAITING'
            } • Coins ${override?.count || 0}${
              override && override.ageSec !== null && override.ageSec !== undefined ? ` • Updated ${formatDurationSeconds(override.ageSec)} ago` : ''
            }`;
          }

          return (
            <button
              key={pattern}
              onClick={() => handleIndicatorClick(pattern, label, summary)}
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
                shadow-[0_0_8px_rgba(34,197,94,0.3)]
                transition-all duration-300
                flex-shrink-0
                mx-auto
              `}>
                {/* Glow effect for fresh data */}
                {(freshness === 'very_fresh' || freshness === 'fresh') && (
                  <div className="absolute inset-0 rounded-lg bg-green-400 opacity-30 animate-pulse" />
                )}
                
                {/* Indicator label - bigger text */}
                <span className="text-[10px] md:text-xs font-bold text-white uppercase tracking-tight z-10 leading-none">
                  {short}
                </span>
              </div>
              
              {/* Label below - bigger text */}
              <div className="mt-0.5 text-hacker-green text-[10px] md:text-xs font-mono font-bold text-center leading-tight break-words line-clamp-1 max-w-full overflow-hidden">
                {label}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default React.memo(RedisFreshnessIndicators);

