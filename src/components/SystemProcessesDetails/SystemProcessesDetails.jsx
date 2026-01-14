import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';

const SystemProcessesDetails = ({ metrics: initialMetrics }) => {
  const [sortBy, setSortBy] = useState('cpu');
  const [filterBy, setFilterBy] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Fetch detailed process information
  const { data: processesData, isLoading } = useQuery({
    queryKey: ['systemProcessesDetailed', sortBy, filterBy],
    queryFn: async () => {
      try {
        const response = await fetch(`/api/system/processes?sort=${sortBy}&filter=${filterBy}`, {
          signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) {
          // Fallback to basic process info from metrics
          return {
            processes: [],
            summary: initialMetrics?.processes || { total: 0, running: 0, sleeping: 0, zombie: 0 },
            systemLoad: initialMetrics?.cpu?.load || 0
          };
        }
        return response.json();
      } catch (error) {
        console.debug('Detailed processes endpoint not available');
        return {
          processes: [],
          summary: initialMetrics?.processes || { total: 0, running: 0, sleeping: 0, zombie: 0 },
          systemLoad: initialMetrics?.cpu?.load || 0
        };
      }
    },
    refetchInterval: 3000,
    staleTime: 1000,
    retry: 1,
  });

  const processes = processesData?.processes || [];
  const summary = processesData?.summary || { total: 0, running: 0, sleeping: 0, zombie: 0 };

  // Filter processes based on search term
  const filteredProcesses = processes.filter(process =>
    process.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    process.command?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    process.pid?.toString().includes(searchTerm)
  );

  const formatMemory = (bytes) => {
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let value = bytes;
    let unitIndex = 0;
    while (value >= 1024 && unitIndex < units.length - 1) {
      value /= 1024;
      unitIndex++;
    }
    return `${value.toFixed(1)} ${units[unitIndex]}`;
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'running': return 'text-green-400';
      case 'sleeping': return 'text-blue-400';
      case 'zombie': return 'text-red-400';
      case 'stopped': return 'text-gray-400';
      default: return 'text-yellow-400';
    }
  };

  const ProcessRow = ({ process, index }) => (
    <tr className={`border-b border-gray-700 hover:bg-gray-800/50 ${index % 2 === 0 ? 'bg-gray-900/20' : ''}`}>
      <td className="px-4 py-2 text-sm font-mono text-gray-300">{process.pid || 'N/A'}</td>
      <td className="px-4 py-2 text-sm font-mono text-gray-300 max-w-xs truncate" title={process.name || process.command}>
        {process.name || process.command || 'Unknown'}
      </td>
      <td className={`px-4 py-2 text-sm font-bold ${getStatusColor(process.status)}`}>
        {process.status || 'Unknown'}
      </td>
      <td className="px-4 py-2 text-sm text-right font-mono text-blue-400">
        {process.cpu ? `${process.cpu.toFixed(1)}%` : '0.0%'}
      </td>
      <td className="px-4 py-2 text-sm text-right font-mono text-purple-400">
        {formatMemory(process.memory)}
      </td>
      <td className="px-4 py-2 text-sm text-right font-mono text-cyan-400">
        {process.threads || 'N/A'}
      </td>
      <td className="px-4 py-2 text-sm font-mono text-gray-400 truncate max-w-xs" title={process.command}>
        {process.command || 'N/A'}
      </td>
    </tr>
  );

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-hacker-green">Loading process information...</div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-black">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-700 to-blue-800 text-white p-4 border-b-2 border-hacker-green flex-shrink-0">
        <h1 className="text-xl font-bold mb-2">⚙️ System Processes Monitor</h1>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div className="text-center">
            <div className="text-white/70">Total Processes</div>
            <div className="text-lg font-bold text-white">{summary.total || 0}</div>
          </div>
          <div className="text-center">
            <div className="text-green-300">Running</div>
            <div className="text-lg font-bold text-green-400">{summary.running || 0}</div>
          </div>
          <div className="text-center">
            <div className="text-blue-300">Sleeping</div>
            <div className="text-lg font-bold text-blue-400">{summary.sleeping || 0}</div>
          </div>
          <div className="text-center">
            <div className="text-red-300">Zombie</div>
            <div className="text-lg font-bold text-red-400">{summary.zombie || 0}</div>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="p-4 border-b border-gray-700 bg-gray-900 flex-shrink-0">
        <div className="flex flex-wrap gap-4 items-center">
          {/* Sort By */}
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-400">Sort by:</label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-2 py-1 text-sm bg-gray-800 border border-gray-600 rounded text-white focus:border-hacker-green focus:outline-none"
            >
              <option value="cpu">CPU Usage</option>
              <option value="memory">Memory Usage</option>
              <option value="pid">PID</option>
              <option value="name">Name</option>
            </select>
          </div>

          {/* Filter By */}
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-400">Filter:</label>
            <select
              value={filterBy}
              onChange={(e) => setFilterBy(e.target.value)}
              className="px-2 py-1 text-sm bg-gray-800 border border-gray-600 rounded text-white focus:border-hacker-green focus:outline-none"
            >
              <option value="all">All Processes</option>
              <option value="running">Running Only</option>
              <option value="high-cpu">High CPU (&gt;5%)</option>
              <option value="high-memory">High Memory (&gt;100MB)</option>
            </select>
          </div>

          {/* Search */}
          <div className="flex items-center gap-2 flex-1 min-w-64">
            <label className="text-sm text-gray-400">Search:</label>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Process name, command, or PID..."
              className="flex-1 px-2 py-1 text-sm bg-gray-800 border border-gray-600 rounded text-white placeholder-gray-500 focus:border-hacker-green focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Process Table */}
      <div className="flex-1 overflow-auto">
        {filteredProcesses.length === 0 ? (
          <div className="flex items-center justify-center h-full text-gray-400">
            {processes.length === 0 ? 'No process data available' : 'No processes match your search criteria'}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-800 sticky top-0">
              <tr className="border-b border-gray-600">
                <th className="px-4 py-3 text-left text-gray-300 font-bold">PID</th>
                <th className="px-4 py-3 text-left text-gray-300 font-bold">Name</th>
                <th className="px-4 py-3 text-left text-gray-300 font-bold">Status</th>
                <th className="px-4 py-3 text-right text-gray-300 font-bold">CPU %</th>
                <th className="px-4 py-3 text-right text-gray-300 font-bold">Memory</th>
                <th className="px-4 py-3 text-right text-gray-300 font-bold">Threads</th>
                <th className="px-4 py-3 text-left text-gray-300 font-bold">Command</th>
              </tr>
            </thead>
            <tbody>
              {filteredProcesses.map((process, index) => (
                <ProcessRow key={process.pid || index} process={process} index={index} />
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Footer */}
      <div className="p-2 border-t border-gray-700 bg-gray-900 text-xs text-gray-400 text-center flex-shrink-0">
        Showing {filteredProcesses.length} of {processes.length} processes
        {searchTerm && ` (filtered by "${searchTerm}")`}
        {filterBy !== 'all' && ` (${filterBy} filter active)`}
      </div>
    </div>
  );
};

export default SystemProcessesDetails;
