import React, { useEffect, useMemo, useState } from 'react';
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

const summarizeInspection = (keys = []) => {
  if (!keys.length) {
    return {
      status: 'unknown',
      total: 0,
      counts: {},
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

  keys.forEach((item) => {
    const bucket = item.freshness && freshnessOrder.includes(item.freshness)
      ? item.freshness
      : 'unknown';
    counts[bucket] = (counts[bucket] || 0) + 1;

    if (typeof item.age === 'number' && Number.isFinite(item.age)) {
      freshest = Math.min(freshest, item.age);
      stalest = Math.max(stalest, item.age);
    }
  });

  const total = keys.length;
  const activeCount = counts.very_fresh + counts.fresh + counts.recent;
  const archivedCount = counts.old + counts.very_old;

  let status = 'recent';
  const freshShare = activeCount / total;
  const warnShare = (counts.recent + counts.stale) / total;
  const oldShare = archivedCount / total;

  if (freshShare >= 0.7) status = 'very_fresh';
  else if (freshShare >= 0.5) status = 'fresh';
  else if (warnShare >= 0.5) status = 'recent';
  else if (oldShare >= 0.4) status = 'old';
  else status = 'stale';

  if (Number.isFinite(freshest)) {
    if (freshest > 900) status = 'old';
    else if (freshest > 300 && status === 'very_fresh') status = 'recent';
  }

  return {
    status,
    total,
    counts,
    activeCount,
    archivedCount,
    latestAgeSec: Number.isFinite(freshest) ? freshest : null,
    stalestAgeSec: stalest || null,
  };
};

const statusBadgeStyles = {
  very_fresh: 'bg-green-900/30 text-green-300 border border-green-500/40',
  fresh: 'bg-emerald-900/30 text-emerald-200 border border-emerald-500/30',
  recent: 'bg-yellow-900/30 text-yellow-200 border border-yellow-400/40',
  stale: 'bg-orange-900/30 text-orange-200 border border-orange-500/30',
  old: 'bg-red-900/30 text-red-200 border border-red-500/40',
  very_old: 'bg-red-950/40 text-red-100 border border-red-500/50',
  unknown: 'bg-gray-800 text-gray-300 border border-gray-600/50',
};

const RedisInspector = ({ isFullSize = false }) => {
  const [selectedPattern, setSelectedPattern] = useState('ml:predictions:*'); // Default to predictions instead of all ML keys
  const [selectedType, setSelectedType] = useState('');

  const { data: inspection, isLoading, refetch } = useQuery({
    queryKey: ['redis-inspect', selectedPattern, selectedType],
    queryFn: async () => {
      const params = new URLSearchParams({ pattern: selectedPattern, limit: '200' });
      if (selectedType) params.append('type', selectedType);
      const response = await fetch(`/api/redis/inspect?${params}`);
      if (!response.ok) throw new Error('Failed to fetch Redis data');
      return response.json();
    },
    refetchInterval: 5000, // Refresh every 5 seconds
    staleTime: 2000,
  });

  const { data: stats } = useQuery({
    queryKey: ['redis-stats'],
    queryFn: async () => {
      const response = await fetch('/api/redis/stats');
      if (!response.ok) throw new Error('Failed to fetch Redis stats');
      return response.json();
    },
    refetchInterval: 5000, // Refresh every 5 seconds for real-time stats
    staleTime: 1000,
  });

  const getFreshnessColor = (freshness) => {
    switch (freshness) {
      case 'very_fresh': return 'text-green-400';
      case 'fresh': return 'text-green-300';
      case 'recent': return 'text-yellow-400';
      case 'stale': return 'text-orange-400';
      case 'old': return 'text-red-400';
      case 'very_old': return 'text-red-600';
      default: return 'text-gray-400';
    }
  };

  const getFreshnessBadge = (freshness) => {
    switch (freshness) {
      case 'very_fresh': return '🟢 VERY FRESH';
      case 'fresh': return '🟢 FRESH';
      case 'recent': return '🟡 RECENT';
      case 'stale': return '🟠 STALE';
      case 'old': return '🔴 OLD';
      case 'very_old': return '🔴 VERY OLD';
      default: return '⚪ UNKNOWN';
    }
  };

  const formatSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const commonPatterns = [
    { label: 'ML Predictions', pattern: 'ml:predictions:*' },
    { label: 'ML Training', pattern: 'ml:training:*' },
    { label: 'ML Status', pattern: 'ml:status:*' },
    { label: 'Coin Data', pattern: 'coin:data:*' },
    { label: 'Coin Indicators', pattern: 'coin:indicators:*' },
    { label: 'Coin History', pattern: 'coin:history:*' },
    { label: 'Trade Outcomes', pattern: 'trade:outcome:*' },
    { label: 'All ML Keys', pattern: 'ml:*' },
    { label: 'All Coin Keys', pattern: 'coin:*' },
    { label: 'All Keys', pattern: '*' },
  ];

  const inspectionSummary = useMemo(() => summarizeInspection(inspection?.keys || []), [inspection]);
  const archivedHints = useMemo(() => {
    if (!inspection?.keys) return [];
    return inspection.keys
      .filter((item) => ['old', 'very_old'].includes(item.freshness || '') || (item.age || 0) > 3600)
      .map((item) => item.key)
      .slice(0, 3);
  }, [inspection]);

  if (isFullSize) {
    return (
      <div className="h-full flex flex-col bg-black border-2 border-hacker-green rounded-lg overflow-hidden">
        <div className="bg-gradient-to-r from-green-600 to-green-800 text-white p-3 flex-shrink-0">
          <h2 className="text-lg font-bold">🔍 Redis Data Inspector</h2>
          <p className="text-xs opacity-80">Real-time data freshness and contents</p>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 bg-gray-900 space-y-4">
          {/* Stats Summary */}
          {stats && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="p-3 border border-hacker-green rounded bg-black/50">
                <div className="text-xs text-gray-400 mb-1">Total Keys</div>
                <div className="text-xl font-bold text-hacker-green">
                  {Object.values(stats.databases || {}).reduce((sum, db) => sum + (db.keys || 0), 0)}
                </div>
              </div>
              <div className="p-3 border border-hacker-green rounded bg-black/50">
                <div className="text-xs text-gray-400 mb-1">Memory Used</div>
                <div className="text-xl font-bold text-yellow-400">
                  {stats.memory?.used_memory_human || 'N/A'}
                </div>
              </div>
              <div className="p-3 border border-hacker-green rounded bg-black/50">
                <div className="text-xs text-gray-400 mb-1">Commands/sec</div>
                <div className="text-xl font-bold text-green-400">
                  {stats.stats?.instantaneous_ops_per_sec || '0'}
                </div>
              </div>
              <div className="p-3 border border-hacker-green rounded bg-black/50">
                <div className="text-xs text-gray-400 mb-1">Connected Clients</div>
                <div className="text-xl font-bold text-blue-400">
                  {stats.stats?.connected_clients || stats.clients?.connected_clients || '0'}
                </div>
              </div>
            </div>
          )}

          {/* Freshness Summary */}
          {inspectionSummary && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-2">
              <div className="p-3 border border-hacker-green rounded bg-black/60 flex flex-col gap-1">
                <div className="text-xs text-gray-400">Data Status</div>
                <span className={`text-xxs uppercase tracking-widest px-2 py-1 rounded ${statusBadgeStyles[inspectionSummary.status] || statusBadgeStyles.unknown}`}>
                  {inspectionSummary.status.replace('_', ' ')}
                </span>
                <div className="text-xxs text-gray-400">
                  Latest update&nbsp;
                  <span className="text-white/90">
                    {formatDurationSeconds(inspectionSummary.latestAgeSec)}
                  </span>
                  {inspection?.timestamp && (
                    <span className="text-gray-500">
                      {' '}• {new Date(inspection.timestamp).toLocaleTimeString()}
                    </span>
                  )}
                </div>
              </div>
              <div className="p-3 border border-hacker-green rounded bg-black/60">
                <div className="text-xs text-gray-400 mb-1">Active Keys</div>
                <div className="text-lg text-green-300 font-mono">
                  {inspectionSummary.activeCount}
                  <span className="text-gray-500 text-xxs"> / {inspectionSummary.total}</span>
                </div>
                <div className="text-xxs text-gray-400">Fresh / recent records currently indexed</div>
              </div>
              <div className="p-3 border border-hacker-green rounded bg-black/60">
                <div className="text-xs text-gray-400 mb-1">Archived Keys</div>
                <div className="text-lg text-yellow-300 font-mono">
                  {inspectionSummary.archivedCount}
                </div>
                <div className="text-xxs text-gray-400">
                  Older snapshots retained for audit. Use filters to isolate live data.
                </div>
              </div>
            </div>
          )}

          {inspectionSummary?.archivedCount > 0 && (
            <div className="mt-2 p-2 border border-yellow-700/40 rounded bg-yellow-900/10 text-xxs text-yellow-200 flex flex-col gap-1">
              <div className="font-mono">
                ⚠️ Detected {inspectionSummary.archivedCount} archived/stale entries in this pattern.
              </div>
              {archivedHints.length > 0 && (
                <div>
                  Example keys:{' '}
                  <span className="text-yellow-100">
                    {archivedHints.join(', ')}
                    {archivedHints.length >= 3 && '...'}
                  </span>
                </div>
              )}
              <div>
                Switch to <button className="underline hover:text-white" onClick={() => setSelectedPattern('ml:predictions:*')}>ML Predictions</button> for real-time data.
              </div>
            </div>
          )}

          {/* Pattern Selector */}
          <div className="p-3 border border-hacker-green rounded bg-black/50">
            <div className="text-sm text-hacker-green mb-2">🔍 Search Pattern</div>
            <div className="flex flex-wrap gap-2 mb-2">
              {commonPatterns.map(({ label, pattern }) => (
                <button
                  key={pattern}
                  onClick={() => setSelectedPattern(pattern)}
                  className={`px-2 py-1 text-xs border rounded ${
                    selectedPattern === pattern
                      ? 'border-hacker-green bg-hacker-green/20 text-hacker-green'
                      : 'border-gray-600 text-gray-400 hover:border-gray-500'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={selectedPattern}
                onChange={(e) => setSelectedPattern(e.target.value)}
                className="flex-1 px-2 py-1 bg-black border border-gray-600 rounded text-xs text-white"
                placeholder="Enter Redis key pattern (e.g., ml:*)"
              />
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="px-2 py-1 bg-black border border-gray-600 rounded text-xs text-white"
              >
                <option value="">All Types</option>
                <option value="string">String</option>
                <option value="hash">Hash</option>
                <option value="list">List</option>
                <option value="set">Set</option>
                <option value="zset">Sorted Set</option>
                <option value="stream">Stream</option>
              </select>
            </div>
          </div>

          {/* Data Table */}
          {isLoading ? (
            <div className="text-center p-6">
              <div className="w-8 h-8 border-2 border-hacker-green border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
              <div className="text-hacker-green">Loading Redis data...</div>
            </div>
          ) : inspection?.keys?.length === 0 ? (
            <div className="text-center p-6 border border-hacker-green rounded bg-gray-800">
              <p className="text-hacker-green">No keys found matching pattern: {selectedPattern}</p>
            </div>
          ) : (
            <div className="border border-hacker-green rounded bg-black/50 overflow-hidden">
              <div className="p-2 bg-gray-800 border-b border-hacker-green">
                <div className="text-sm text-hacker-green font-bold">
                  Found {inspection?.keys?.length || 0} keys
                </div>
              </div>
              <div className="overflow-x-auto max-h-96">
                <table className="w-full text-xs">
                  <thead className="bg-gray-800 sticky top-0">
                    <tr>
                      <th className="text-left p-2 text-hacker-green">Key</th>
                      <th className="text-left p-2 text-hacker-green">Type</th>
                      <th className="text-left p-2 text-hacker-green">Freshness</th>
                      <th className="text-left p-2 text-hacker-green">Age</th>
                      <th className="text-left p-2 text-hacker-green">TTL</th>
                      <th className="text-left p-2 text-hacker-green">Size</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inspection?.keys?.map((item, idx) => (
                      <tr key={idx} className="border-b border-gray-700 hover:bg-gray-800">
                        <td className="p-2 font-mono text-gray-300">{item.key}</td>
                        <td className="p-2 text-yellow-400">{item.type}</td>
                        <td className={`p-2 ${getFreshnessColor(item.freshness)}`}>
                          {getFreshnessBadge(item.freshness)}
                        </td>
                        <td className="p-2 text-gray-400">
                          {item.ageHuman || 'N/A'}
                        </td>
                        <td className="p-2 text-gray-400">
                          {typeof item.ttl === 'number' ? `${item.ttl}s` : item.ttl}
                        </td>
                        <td className="p-2 text-gray-400">{formatSize(item.size)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Compact version
  return (
    <div className="h-full w-full flex flex-col bg-black border border-hacker-green rounded overflow-hidden cursor-pointer hover:bg-hacker-green/5 transition-colors">
      <div className="bg-black border-b border-hacker-green p-1 text-center flex-shrink-0">
        <h2 className="text-2xs font-bold text-hacker-green">🔍 REDIS DATA <span className="opacity-50">(click)</span></h2>
      </div>
      <div className="flex-1 overflow-hidden p-1 bg-black flex flex-col justify-center items-center text-2xs">
        {isLoading ? (
          <div className="text-hacker-green animate-pulse">Loading...</div>
        ) : inspection?.keys?.length > 0 ? (
          <div className="w-full space-y-1">
            <div className="flex justify-between">
              <span className="text-hacker-green/70">Keys:</span>
              <span className="text-hacker-green">{inspection.keys.length}</span>
            </div>
            {inspection.keys.slice(0, 3).map((item, idx) => (
              <div key={idx} className="flex justify-between text-xxs">
                <span className="text-gray-400 truncate flex-1">{item.key.split(':').pop()}</span>
                <span className={`${getFreshnessColor(item.freshness)} ml-1`}>
                  {item.freshness === 'very_fresh' ? '🟢' : item.freshness === 'fresh' ? '🟢' : item.freshness === 'recent' ? '🟡' : '🔴'}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-hacker-green/60 text-center">No data</div>
        )}
      </div>
    </div>
  );
};

export default RedisInspector;






