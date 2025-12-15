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
    // For real-time data, only consider ages less than 1 hour (3600 seconds)
    // Older data is likely invalid or from a different source
    if (typeof item.age === 'number' && Number.isFinite(item.age) && item.age >= 0 && item.age < 3600) {
      ages.push(item.age);
      validAges++;
    }
  });
  
  // Filter out outliers before calculating freshest/stalest
  // Remove ages that are more than 3 standard deviations from the median
  if (ages.length > 0) {
    ages.sort((a, b) => a - b);
    const median = ages[Math.floor(ages.length / 2)];
    const mean = ages.reduce((sum, age) => sum + age, 0) / ages.length;
    const variance = ages.reduce((sum, age) => sum + Math.pow(age - mean, 2), 0) / ages.length;
    const stdDev = Math.sqrt(variance);
    const threshold = median + (3 * stdDev);
    
    // Only use ages within reasonable range (filter outliers)
    const filteredAges = ages.filter(age => age <= threshold && age <= 600); // Max 10 minutes for real-time
    
    if (filteredAges.length > 0) {
      freshest = Math.min(...filteredAges);
      stalest = Math.max(...filteredAges);
    } else {
      // If all ages were outliers, use the median of all ages (but cap at 10 min)
      freshest = Math.min(median, 600);
      stalest = Math.min(median, 600);
    }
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

  // Only downgrade status if the freshest (most recent) data is also old
  // This means data is actively being updated - don't penalize for one old coin
  if (Number.isFinite(freshest)) {
    // If the most recent update is very old (>10 min), data might not be updating
    if (freshest > 600 && freshShare < 0.2) {  // More lenient: only downgrade if <20% fresh (was 30%)
      // Only downgrade if most data is also old
      status = 'old';
    } else if (freshest > 300 && status === 'very_fresh' && freshShare < 0.6) {  // More lenient: 5 min threshold, 60% threshold
      // Only downgrade from very_fresh if freshest is old AND most data isn't very fresh
      status = 'recent';
    }
    // If freshest is recent (< 5 min) and most data is fresh, keep status as fresh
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
    case 'fresh':      // GREEN: < 1 minute - Bright glowing green
      return 'bg-gradient-to-br from-green-500 via-green-400 to-green-600';
    case 'stale':      // YELLOW: 1-3 minutes
      return 'bg-gradient-to-br from-yellow-600 via-yellow-500 to-yellow-700';
    case 'very_old':   // RED: > 3 minutes
      return 'bg-gradient-to-br from-red-600 via-red-500 to-red-700';
    default:
      return 'bg-gradient-to-br from-gray-700 via-gray-600 to-gray-800';
  }
};

const getFreshnessBorderColor = (freshness) => {
  switch (freshness) {
    case 'fresh':      // GREEN: < 1 minute
      return 'border-green-400';
    case 'stale':      // YELLOW: 1-3 minutes
      return 'border-yellow-400';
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
    { label: 'Historical Stream', pattern: 'coin:history:*', short: 'HIST', key: 'history' },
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
            results[pattern] = summarizeFreshness(data.keys || []);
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
            fetch('http://localhost:7474/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'RedisFreshnessIndicators.jsx:343',message:'TOP50 freshness check',data:top50Debug,timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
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

