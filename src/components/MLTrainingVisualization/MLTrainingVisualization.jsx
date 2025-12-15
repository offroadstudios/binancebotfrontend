import React, { useEffect, useState, useRef } from 'react';

const MLTrainingVisualization = ({ isFullSize = false }) => {
  const [history, setHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const monitoringIntervalRef = useRef(null);
  const [statusData, setStatusData] = useState(null);

  useEffect(() => {
    fetchTrainingHistory();
    monitoringIntervalRef.current = setInterval(fetchTrainingHistory, 5000);
    return () => {
      if (monitoringIntervalRef.current) clearInterval(monitoringIntervalRef.current);
    };
  }, []);

  const formatTime = (ts) => {
    if (!ts) return '—';
    try {
      const value = typeof ts === 'number' ? ts : Number(ts);
      if (!Number.isFinite(value)) return '—';
      return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '—';
    }
  };

  const fetchTrainingHistory = async () => {
    try {
      const [historyRes, statusRes] = await Promise.all([
        fetch('/api/ml/training/history'),
        fetch('/api/ml/training/status')
      ]);
      if (!historyRes.ok) throw new Error(`HTTP error! status: ${historyRes.status}`);
      const historyJson = await historyRes.json();
      setHistory(historyJson.history || []);
      if (statusRes.ok) {
        const statusJson = await statusRes.json();
        setStatusData(statusJson);
      }
      setIsLoading(false);
    } catch (error) {
      console.error('Error fetching training history:', error);
      setIsLoading(false);
    }
  };

  // Get latest metrics
  const latestRun = history.length > 0 ? history[history.length - 1] : null;
  const loss = latestRun?.metrics?.loss || 0;
  const accuracy = latestRun?.metrics?.accuracy || 0;
  const trainingStatus = statusData?.training || {};
  const analysisStatus = statusData?.analysis || {};
  const telemetryError = statusData?.error;
  const trainingState = (trainingStatus.state || 'idle').toLowerCase();
  const trainingLabel = trainingState === 'running'
    ? 'RUNNING'
    : trainingState === 'error'
      ? 'ERROR'
      : 'IDLE';
  const trainingColorClass = trainingState === 'running'
    ? 'text-green-400'
    : trainingState === 'error'
      ? 'text-red-400'
      : 'text-hacker-green';
  const analysisState = (analysisStatus.state || 'idle').toLowerCase();
  const analysisLabel = analysisState === 'running'
    ? String(analysisStatus.stage || 'RUNNING').toUpperCase()
    : analysisState === 'error'
      ? 'ERROR'
      : 'IDLE';
  const analysisColorClass = analysisState === 'running'
    ? 'text-green-400'
    : analysisState === 'error'
      ? 'text-red-400'
      : 'text-yellow-300';
  const trainingProgress = trainingStatus.totalSymbols
    ? `${trainingStatus.completedSymbols || 0}/${trainingStatus.totalSymbols}`
    : null;
  const trainingDetail = trainingStatus.active
    ? `Processing ${trainingStatus.currentSymbol || '—'}${trainingProgress ? ` (${trainingProgress})` : ''}`
    : trainingStatus.lastError
      ? `Last issue: ${trainingStatus.lastError}`
      : trainingStatus.lastCompletedAt
        ? `Last run ${formatTime(trainingStatus.lastCompletedAt)}`
        : telemetryError
          ? `Telemetry error: ${telemetryError}`
          : 'No recent runs';
  const analysisDetail = analysisState === 'running'
    ? `${analysisStatus.stage || 'RUNNING'}${analysisStatus.symbolsProcessed ? ` • ${analysisStatus.symbolsProcessed} symbols` : ''}`
    : analysisStatus.lastError
      ? `Last issue: ${analysisStatus.lastError}`
      : analysisStatus.lastCompletedAt
        ? `Last cycle ${formatTime(analysisStatus.lastCompletedAt)}`
        : telemetryError
          ? `Telemetry error: ${telemetryError}`
          : 'Idle';
  const trainingBadgeClass = trainingState === 'running'
    ? 'bg-green-500/20 text-green-100 border-green-200/40'
    : trainingState === 'error'
      ? 'bg-red-500/20 text-red-100 border-red-300/40'
      : 'bg-white/10 text-white border-white/30';
  const analysisBadgeClass = analysisState === 'running'
    ? 'bg-green-500/20 text-green-100 border-green-200/40'
    : analysisState === 'error'
      ? 'bg-red-500/20 text-red-100 border-red-300/40'
      : 'bg-white/10 text-white border-white/30';

  const openInDetailsPanel = () => {
    window.dispatchEvent(new CustomEvent('ui:details', { 
      detail: { type: 'ml-training-full', data: { history, status: statusData } } 
    }));
  };

  // Full size version for details panel
  if (isFullSize) {
  return (
    <div className="h-full flex flex-col bg-black border-2 border-hacker-green rounded-lg overflow-hidden">
      <div className="bg-gradient-to-r from-green-600 to-green-800 text-white p-3 text-center flex-shrink-0">
        <h2 className="text-lg font-bold">📊 ML Training Visualization</h2>
          <p className="text-xs opacity-80">Real-time training metrics and history</p>
          <div className="flex items-center justify-center gap-2 mt-2 text-[11px] font-hacker">
            <span className={`px-2 py-0.5 rounded-full border ${trainingBadgeClass}`}>Training: {trainingLabel}</span>
            <span className={`px-2 py-0.5 rounded-full border ${analysisBadgeClass}`}>Analysis: {analysisLabel}</span>
          </div>
      </div>
      <div className="flex-1 overflow-y-auto p-4 bg-gray-900">
          {isLoading ? (
            <div className="text-center p-6">
              <div className="w-8 h-8 border-2 border-hacker-green border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
              <div className="text-hacker-green">Loading training data...</div>
            </div>
          ) : history.length === 0 ? (
            <div className="text-center p-6 border border-hacker-green rounded bg-gray-800">
              <p className="text-hacker-green text-lg mb-2">No training history available yet</p>
              <p className="text-gray-400 text-sm">Training metrics will appear here once the ML model starts learning.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Current Metrics */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="p-3 border border-hacker-green rounded bg-black/50">
                  <div className="text-xs text-gray-400 mb-1">Current Loss</div>
                  <div className="text-2xl font-bold text-red-400">{loss.toFixed(4)}</div>
                </div>
                <div className="p-3 border border-hacker-green rounded bg-black/50">
                  <div className="text-xs text-gray-400 mb-1">Current Accuracy</div>
                  <div className="text-2xl font-bold text-green-400">{(accuracy * 100).toFixed(1)}%</div>
                </div>
                <div className="p-3 border border-hacker-green rounded bg-black/50">
                  <div className="text-xs text-gray-400 mb-1">Training Runs</div>
                  <div className="text-2xl font-bold text-hacker-green">{history.length}</div>
                </div>
                <div className="p-3 border border-hacker-green rounded bg-black/50">
                <div className="text-xs text-gray-400 mb-1">Training State</div>
                <div className={`text-lg font-bold ${trainingColorClass}`}>{trainingLabel}</div>
                {trainingProgress && (
                  <div className="text-xxs text-gray-400 mt-1">Progress: {trainingProgress}</div>
                )}
                </div>
              </div>

              {/* Progress Bar */}
              <div className="p-3 border border-hacker-green rounded bg-black/50">
                <div className="text-sm text-hacker-green mb-2">Accuracy Progress</div>
                <div className="w-full h-4 bg-black rounded overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-green-600 to-green-400 transition-all duration-500"
                    style={{ width: `${Math.min(100, accuracy * 100)}%` }}
                  />
                </div>
                <div className="text-xs text-gray-400 mt-1">{(accuracy * 100).toFixed(1)}% accuracy achieved</div>
              </div>

              {/* Pipeline Status */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3 border border-hacker-green rounded bg-black/50">
                  <div className="text-xs text-gray-400 mb-1">Training Detail</div>
                  <div className={`text-lg font-bold ${trainingColorClass}`}>{trainingLabel}</div>
                  <div className="text-xxs text-gray-400 mt-1">{trainingDetail}</div>
                </div>
                <div className="p-3 border border-hacker-green rounded bg-black/50">
                  <div className="text-xs text-gray-400 mb-1">Analysis Stage</div>
                  <div className={`text-lg font-bold ${analysisColorClass}`}>{analysisLabel}</div>
                  <div className="text-xxs text-gray-400 mt-1">{analysisDetail}</div>
                </div>
              </div>

              {/* Training History */}
              <div className="p-3 border border-hacker-green rounded bg-black/50">
                <div className="text-sm text-hacker-green mb-3">Training History (Last 10 runs)</div>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {history.slice(-10).reverse().map((run, idx) => (
                    <div key={idx} className="flex justify-between items-center p-2 bg-gray-800 rounded text-xs">
                      <span className="text-gray-400">Run #{history.length - idx}</span>
                      <span className="text-red-400">Loss: {(run.metrics?.loss || 0).toFixed(4)}</span>
                      <span className="text-green-400">Acc: {((run.metrics?.accuracy || 0) * 100).toFixed(1)}%</span>
                      <span className="text-gray-500">{run.timestamp ? new Date(run.timestamp).toLocaleTimeString() : 'N/A'}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Compact version for dashboard strip
  return (
    <div 
      className="h-full w-full flex flex-col bg-black border border-hacker-green rounded overflow-hidden cursor-pointer hover:bg-hacker-green/5 transition-colors"
      onClick={openInDetailsPanel}
    >
      <div className="bg-black border-b border-hacker-green p-1 text-center flex-shrink-0 flex items-center justify-between gap-1">
        <h2 className="text-2xs font-bold text-hacker-green text-left">📊 ML TRAINING <span className="opacity-50">(click)</span></h2>
        <span className={`text-2xs font-hacker ${trainingColorClass}`}>{trainingLabel}</span>
      </div>
      <div className="flex-1 overflow-hidden p-1 bg-black flex flex-col justify-center items-center">
        {isLoading ? (
          <div className="text-hacker-green text-2xs animate-pulse">Loading...</div>
        ) : history.length === 0 ? (
          <div className="text-hacker-green text-2xs opacity-60 text-center space-y-1">
            <div>No training history yet</div>
            <div className={`font-hacker ${trainingColorClass}`}>Training: {trainingLabel}</div>
            <div className="text-gray-500">{trainingDetail}</div>
          </div>
        ) : (
          <div className="w-full space-y-1">
            <div className="flex justify-between items-center text-2xs">
              <span className="text-hacker-green/70">Loss:</span>
              <span className="text-red-400 font-mono">{loss.toFixed(4)}</span>
            </div>
            <div className="flex justify-between items-center text-2xs">
              <span className="text-hacker-green/70">Accuracy:</span>
              <span className="text-green-400 font-mono">{(accuracy * 100).toFixed(1)}%</span>
            </div>
            <div className="flex justify-between items-center text-2xs">
              <span className="text-hacker-green/70">Runs:</span>
              <span className="text-hacker-green font-mono">{history.length}</span>
            </div>
            {/* Mini progress bar */}
            <div className="w-full h-1 bg-black/50 rounded overflow-hidden">
              <div 
                className="h-full bg-green-400 transition-all"
                style={{ width: `${Math.min(100, accuracy * 100)}%` }}
              />
            </div>
            <div className="text-2xs text-gray-500 leading-tight pt-1">
              {trainingDetail}
            </div>
            <div className="flex justify-between items-center text-2xs">
              <span className="text-hacker-green/70">Analysis</span>
              <span className={`font-hacker ${analysisColorClass}`}>{analysisLabel}</span>
            </div>
            <div className="text-2xs text-gray-500 leading-tight">
              {analysisDetail}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MLTrainingVisualization;
