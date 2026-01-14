import React from 'react';
import { useQuery } from '@tanstack/react-query';

const Top50TimeframePanel = () => {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['top50-timeframe-predictions'],
    queryFn: async () => {
      const response = await fetch('/api/data/top50-predictions');
      if (!response.ok) {
        throw new Error(`Failed to fetch: ${response.status}`);
      }
      const result = await response.json();
      return result;
    },
    refetchInterval: 30000, // Refresh every 30 seconds
    staleTime: 15000,
  });

  if (isLoading) {
    return (
      <div className="h-full overflow-auto p-4">
        <div className="text-hacker-green">Loading Top 50 Timeframe Analysis...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full overflow-auto p-4">
        <div className="border-2 border-red-500 rounded-lg p-4 bg-red-500/10">
          <div className="text-red-400 font-bold mb-2">Error Loading Timeframe Data</div>
          <div className="text-red-300 text-sm">{error.message}</div>
          <button
            onClick={() => refetch()}
            className="mt-2 px-3 py-1 bg-red-600 hover:bg-red-700 text-white text-sm rounded"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const predictions = data || [];

  return (
    <div className="h-full overflow-auto p-4 space-y-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-bold text-hacker-green">
          Top 50 Coins - Timeframe Analysis
        </h3>
        <button
          onClick={() => refetch()}
          className="px-3 py-1 bg-hacker-green hover:bg-hacker-green/80 text-black text-sm rounded font-bold"
        >
          Refresh
        </button>
      </div>

      {/* Summary Stats */}
      <div className="border border-hacker-green rounded p-3 space-y-2">
        <div className="text-sm font-bold text-hacker-green">Analysis Summary</div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
          <div>
            <span className="text-gray-400">Total Coins:</span>
            <span className="ml-2 text-hacker-green font-bold">{predictions.length}</span>
          </div>
          <div>
            <span className="text-gray-400">Bullish:</span>
            <span className="ml-2 text-green-400 font-bold">
              {predictions.filter(p => p.sentiment === 'bullish').length}
            </span>
          </div>
          <div>
            <span className="text-gray-400">Bearish:</span>
            <span className="ml-2 text-red-400 font-bold">
              {predictions.filter(p => p.sentiment === 'bearish').length}
            </span>
          </div>
          <div>
            <span className="text-gray-400">Neutral:</span>
            <span className="ml-2 text-gray-400 font-bold">
              {predictions.filter(p => p.sentiment === 'neutral').length}
            </span>
          </div>
        </div>
        <div className="text-xs text-gray-400 mt-2">
          Last updated: {predictions.length > 0 ? new Date(predictions[0]?.lastUpdate || Date.now()).toLocaleTimeString() : 'Never'}
        </div>
      </div>

      {/* Timeframe Headers */}
      <div className="border border-hacker-green rounded p-3">
        <div className="text-sm font-bold text-hacker-green mb-3">Timeframe Performance</div>
        <div className="grid grid-cols-6 gap-1 text-xs font-bold text-center mb-2">
          <div className="text-gray-400">Rank</div>
          <div className="text-gray-400">Symbol</div>
          <div className="text-gray-400">1m</div>
          <div className="text-gray-400">5m</div>
          <div className="text-gray-400">1h</div>
          <div className="text-gray-400">12h</div>
          <div className="text-gray-400">24h</div>
          <div className="text-gray-400">Score</div>
        </div>
      </div>

      {/* Predictions List */}
      {predictions.length > 0 ? (
        <div className="space-y-1 max-h-[600px] overflow-y-auto">
          {predictions.map((prediction, idx) => (
            <div
              key={prediction.symbol}
              className={`border rounded p-2 hover:border-hacker-green hover:bg-hacker-green/5 transition-all ${
                prediction.sentiment === 'bullish' ? 'border-green-500/30 bg-green-500/5' :
                prediction.sentiment === 'bearish' ? 'border-red-500/30 bg-red-500/5' :
                'border-gray-600'
              }`}
            >
              <div className="grid grid-cols-8 gap-1 text-xs items-center">
                {/* Rank */}
                <div className="text-center">
                  <span className="text-hacker-green font-bold">#{idx + 1}</span>
                </div>

                {/* Symbol */}
                <div className="text-center">
                  <span className="text-hacker-green font-bold">{prediction.symbol}</span>
                </div>

                {/* Timeframe Changes */}
                {['1m', '5m', '1h', '12h', '24h'].map(timeframe => {
                  const tfData = prediction.timeframes?.[timeframe];
                  const changePercent = tfData?.changePercent;
                  const status = tfData?.status;

                  let displayValue = 'N/A';
                  let colorClass = 'text-gray-400';

                  if (status === 'success' && changePercent !== null && changePercent !== undefined) {
                    displayValue = `${changePercent >= 0 ? '+' : ''}${changePercent.toFixed(2)}%`;
                    colorClass = changePercent >= 0 ? 'text-green-400' : 'text-red-400';
                  } else if (status === 'insufficient_data') {
                    displayValue = 'N/A';
                    colorClass = 'text-gray-500';
                  }

                  return (
                    <div key={timeframe} className="text-center">
                      <span className={`font-mono ${colorClass}`}>
                        {displayValue}
                      </span>
                    </div>
                  );
                })}

                {/* Combined Score */}
                <div className="text-center">
                  <span className="text-hacker-green font-bold">
                    {prediction.combinedScore?.toFixed(2) || 'N/A'}
                  </span>
                </div>
              </div>

              {/* Additional Details Row */}
              <div className="mt-2 pt-2 border-t border-gray-700">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                  <div>
                    <span className="text-gray-400">Sentiment:</span>
                    <span className={`ml-1 font-bold ${
                      prediction.sentiment === 'bullish' ? 'text-green-400' :
                      prediction.sentiment === 'bearish' ? 'text-red-400' :
                      'text-gray-400'
                    }`}>
                      {prediction.sentiment || 'neutral'}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400">Valid TFs:</span>
                    <span className="ml-1 text-hacker-green">{prediction.validTimeframes || 0}/5</span>
                  </div>
                  <div>
                    <span className="text-gray-400">Consistency:</span>
                    <span className="ml-1 text-hacker-green">
                      {prediction.consistencyBonus ? prediction.consistencyBonus.toFixed(2) : '0.00'}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400">Momentum:</span>
                    <span className="ml-1 text-hacker-green">
                      {prediction.momentumScore ? prediction.momentumScore.toFixed(2) : 'N/A'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="border border-yellow-500 rounded p-4 bg-yellow-500/10 text-center">
          <div className="text-yellow-400 font-bold mb-2">No Timeframe Data Available</div>
          <div className="text-yellow-300 text-sm">
            Unable to fetch timeframe analysis data. This may be due to:
          </div>
          <ul className="text-yellow-300 text-sm mt-2 space-y-1">
            <li>• Database connection issues</li>
            <li>• Insufficient historical data</li>
            <li>• Service not initialized</li>
          </ul>
          <button
            onClick={() => refetch()}
            className="mt-3 px-4 py-2 bg-yellow-600 hover:bg-yellow-700 text-white text-sm rounded"
          >
            Retry Loading Data
          </button>
        </div>
      )}
    </div>
  );
};

export default Top50TimeframePanel;
































