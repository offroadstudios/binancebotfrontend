import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';

const SystemOverviewDetails = ({ metrics: initialMetrics }) => {
  const [expandedSections, setExpandedSections] = useState({
    cpu: true,
    memory: true,
    disk: false,
    network: false,
    system: false
  });

  // Fetch detailed system metrics
  const { data: systemMetrics, isLoading } = useQuery({
    queryKey: ['systemMetricsDetailed'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/system/metrics/detailed', {
          signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) {
          // Fallback to provided metrics or default
          return initialMetrics || {
            cpu: { usage: 0, cores: 1, temperature: 0, load: 0 },
            memory: { used: 0, total: 1, percentage: 0, swapUsed: 0, swapTotal: 0 },
            disk: { used: 0, total: 1, percentage: 0, readSpeed: 0, writeSpeed: 0 },
            network: { connections: 0, rx: 0, tx: 0, rxSpeed: 0, txSpeed: 0 },
            system: { uptime: 0, loadAverage: [0, 0, 0], os: 'Unknown', hostname: 'Unknown' },
            processes: { total: 0, running: 0, sleeping: 0, zombie: 0 }
          };
        }
        return response.json();
      } catch (error) {
        console.debug('Detailed system metrics endpoint not available');
        return initialMetrics || {
          cpu: { usage: 0, cores: 1, temperature: 0, load: 0 },
          memory: { used: 0, total: 1, percentage: 0, swapUsed: 0, swapTotal: 0 },
          disk: { used: 0, total: 1, percentage: 0, readSpeed: 0, writeSpeed: 0 },
          network: { connections: 0, rx: 0, tx: 0, rxSpeed: 0, txSpeed: 0 },
          system: { uptime: 0, loadAverage: [0, 0, 0], os: 'Unknown', hostname: 'Unknown' },
          processes: { total: 0, running: 0, sleeping: 0, zombie: 0 }
        };
      }
    },
    refetchInterval: 5000,
    staleTime: 2000,
    retry: 1,
  });

  const toggleSection = (section) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  const formatBytes = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatUptime = (seconds) => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    if (days > 0) return `${days} days, ${hours} hours, ${minutes} minutes`;
    if (hours > 0) return `${hours} hours, ${minutes} minutes`;
    return `${minutes} minutes`;
  };

  const MetricBox = ({ title, value, subtitle, color = 'text-hacker-green', icon, expanded = false, onToggle, children }) => (
    <div className="border border-hacker-green rounded-lg bg-black/50 p-4 mb-4">
      <div
        className="flex items-center justify-between cursor-pointer"
        onClick={onToggle}
      >
        <div className="flex items-center gap-3">
          <span className="text-xl">{icon}</span>
          <div>
            <h3 className="text-lg font-bold text-hacker-green">{title}</h3>
            <div className={`text-2xl font-bold ${color}`}>{value}</div>
            {subtitle && <div className="text-sm text-gray-400">{subtitle}</div>}
          </div>
        </div>
        <div className="text-hacker-green">
          {expanded ? '▼' : '▶'}
        </div>
      </div>
      {expanded && children && (
        <div className="mt-4 pt-4 border-t border-gray-700">
          {children}
        </div>
      )}
    </div>
  );

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-hacker-green">Loading system metrics...</div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto bg-black p-6">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-2xl font-bold text-hacker-green mb-6 text-center">
          🖥️ System Overview Dashboard
        </h1>

        {/* CPU Section */}
        <MetricBox
          title="CPU Usage"
          value={`${systemMetrics?.cpu?.usage?.toFixed(1) || 0}%`}
          subtitle={`${systemMetrics?.cpu?.cores || 1} cores`}
          color="text-blue-400"
          icon="🖥️"
          expanded={expandedSections.cpu}
          onToggle={() => toggleSection('cpu')}
        >
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-sm text-gray-400">Temperature</div>
              <div className="text-lg font-bold text-red-400">
                {systemMetrics?.cpu?.temperature ? `${systemMetrics.cpu.temperature}°C` : 'N/A'}
              </div>
            </div>
            <div className="text-center">
              <div className="text-sm text-gray-400">Load Average</div>
              <div className="text-lg font-bold text-yellow-400">
                {systemMetrics?.cpu?.load?.toFixed(2) || 'N/A'}
              </div>
            </div>
            <div className="text-center">
              <div className="text-sm text-gray-400">User %</div>
              <div className="text-lg font-bold text-green-400">
                {systemMetrics?.cpu?.userPercent?.toFixed(1) || 'N/A'}%
              </div>
            </div>
            <div className="text-center">
              <div className="text-sm text-gray-400">System %</div>
              <div className="text-lg font-bold text-purple-400">
                {systemMetrics?.cpu?.systemPercent?.toFixed(1) || 'N/A'}%
              </div>
            </div>
          </div>
        </MetricBox>

        {/* Memory Section */}
        <MetricBox
          title="Memory Usage"
          value={`${systemMetrics?.memory?.percentage?.toFixed(1) || 0}%`}
          subtitle={`${formatBytes(systemMetrics?.memory?.used || 0)} / ${formatBytes(systemMetrics?.memory?.total || 1)}`}
          color="text-purple-400"
          icon="🧠"
          expanded={expandedSections.memory}
          onToggle={() => toggleSection('memory')}
        >
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="text-center">
              <div className="text-sm text-gray-400">Used</div>
              <div className="text-lg font-bold text-red-400">
                {formatBytes(systemMetrics?.memory?.used || 0)}
              </div>
            </div>
            <div className="text-center">
              <div className="text-sm text-gray-400">Free</div>
              <div className="text-lg font-bold text-green-400">
                {formatBytes(systemMetrics?.memory?.free || 0)}
              </div>
            </div>
            <div className="text-center">
              <div className="text-sm text-gray-400">Swap Used</div>
              <div className="text-lg font-bold text-yellow-400">
                {systemMetrics?.memory?.swapUsed ? formatBytes(systemMetrics.memory.swapUsed) : 'N/A'}
              </div>
            </div>
          </div>
        </MetricBox>

        {/* Disk Section */}
        <MetricBox
          title="Disk Usage"
          value={`${systemMetrics?.disk?.percentage?.toFixed(1) || 0}%`}
          subtitle={`${formatBytes(systemMetrics?.disk?.used || 0)} / ${formatBytes(systemMetrics?.disk?.total || 1)}`}
          color="text-orange-400"
          icon="💾"
          expanded={expandedSections.disk}
          onToggle={() => toggleSection('disk')}
        >
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-sm text-gray-400">Read Speed</div>
              <div className="text-lg font-bold text-blue-400">
                {systemMetrics?.disk?.readSpeed ? `${systemMetrics.disk.readSpeed} MB/s` : 'N/A'}
              </div>
            </div>
            <div className="text-center">
              <div className="text-sm text-gray-400">Write Speed</div>
              <div className="text-lg font-bold text-green-400">
                {systemMetrics?.disk?.writeSpeed ? `${systemMetrics.disk.writeSpeed} MB/s` : 'N/A'}
              </div>
            </div>
            <div className="text-center">
              <div className="text-sm text-gray-400">IOPS Read</div>
              <div className="text-lg font-bold text-purple-400">
                {systemMetrics?.disk?.iopsRead || 'N/A'}
              </div>
            </div>
            <div className="text-center">
              <div className="text-sm text-gray-400">IOPS Write</div>
              <div className="text-lg font-bold text-pink-400">
                {systemMetrics?.disk?.iopsWrite || 'N/A'}
              </div>
            </div>
          </div>
        </MetricBox>

        {/* Network Section */}
        <MetricBox
          title="Network Activity"
          value={`${systemMetrics?.network?.connections || 0}`}
          subtitle="Active connections"
          color="text-cyan-400"
          icon="🌐"
          expanded={expandedSections.network}
          onToggle={() => toggleSection('network')}
        >
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-sm text-gray-400">Received</div>
              <div className="text-lg font-bold text-blue-400">
                {formatBytes(systemMetrics?.network?.rx || 0)}
              </div>
            </div>
            <div className="text-center">
              <div className="text-sm text-gray-400">Transmitted</div>
              <div className="text-lg font-bold text-green-400">
                {formatBytes(systemMetrics?.network?.tx || 0)}
              </div>
            </div>
            <div className="text-center">
              <div className="text-sm text-gray-400">RX Speed</div>
              <div className="text-lg font-bold text-purple-400">
                {systemMetrics?.network?.rxSpeed ? `${systemMetrics.network.rxSpeed} MB/s` : 'N/A'}
              </div>
            </div>
            <div className="text-center">
              <div className="text-sm text-gray-400">TX Speed</div>
              <div className="text-lg font-bold text-pink-400">
                {systemMetrics?.network?.txSpeed ? `${systemMetrics.network.txSpeed} MB/s` : 'N/A'}
              </div>
            </div>
          </div>
        </MetricBox>

        {/* System Info Section */}
        <MetricBox
          title="System Information"
          value={systemMetrics?.system?.hostname || 'Unknown'}
          subtitle={`Uptime: ${formatUptime(systemMetrics?.system?.uptime || 0)}`}
          color="text-green-400"
          icon="⚙️"
          expanded={expandedSections.system}
          onToggle={() => toggleSection('system')}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="text-sm text-gray-400 mb-2">Operating System</div>
              <div className="text-lg font-bold text-white">
                {systemMetrics?.system?.os || 'Unknown'}
              </div>
            </div>
            <div>
              <div className="text-sm text-gray-400 mb-2">Load Average (1m, 5m, 15m)</div>
              <div className="text-lg font-bold text-yellow-400">
                {(systemMetrics?.system?.loadAverage || [0, 0, 0]).map(load => load.toFixed(2)).join(', ')}
              </div>
            </div>
            <div>
              <div className="text-sm text-gray-400 mb-2">Architecture</div>
              <div className="text-lg font-bold text-white">
                {systemMetrics?.system?.arch || 'Unknown'}
              </div>
            </div>
            <div>
              <div className="text-sm text-gray-400 mb-2">Kernel Version</div>
              <div className="text-lg font-bold text-white">
                {systemMetrics?.system?.kernel || 'Unknown'}
              </div>
            </div>
          </div>
        </MetricBox>
      </div>
    </div>
  );
};

export default SystemOverviewDetails;
