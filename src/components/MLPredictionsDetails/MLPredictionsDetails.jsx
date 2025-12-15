import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';

/**
 * ML Predictions Details Component
 * Shows ML predictions with full analysis and human-readable reports
 */
const MLPredictionsDetails = () => {
  const [selectedSymbol, setSelectedSymbol] = useState(null);
  const [expandedSymbols, setExpandedSymbols] = useState(new Set());

  // Fetch all ML predictions with full analysis
  const { data: predictionsData, isLoading, error } = useQuery({
    queryKey: ['ml-predictions-detailed'],
    queryFn: async () => {
      const response = await fetch('/api/ml/predictions/detailed');
      if (!response.ok) throw new Error('Failed to fetch predictions');
      return response.json();
    },
    refetchInterval: 5000, // Update every 5 seconds
    staleTime: 2000,
  });

  // Fetch human-readable report for selected symbol
  const { data: reportData, isLoading: reportLoading } = useQuery({
    queryKey: ['ml-prediction-report', selectedSymbol],
    queryFn: async () => {
      if (!selectedSymbol) return null;
      const response = await fetch(`/api/ml/predictions/${selectedSymbol}/report`, {
        method: 'POST',
      });
      if (!response.ok) throw new Error('Failed to generate report');
      return response.json();
    },
    enabled: !!selectedSymbol,
    staleTime: 30000, // Cache report for 30 seconds
  });

  const predictions = predictionsData?.predictions || [];
  const sortedPredictions = [...predictions].sort((a, b) => 
    (b.prediction?.confidence || 0) - (a.prediction?.confidence || 0)
  );

  const toggleExpand = (symbol) => {
    const newExpanded = new Set(expandedSymbols);
    if (newExpanded.has(symbol)) {
      newExpanded.delete(symbol);
    } else {
      newExpanded.add(symbol);
      setSelectedSymbol(symbol); // Generate report when expanding
    }
    setExpandedSymbols(newExpanded);
  };

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-hacker-green text-sm font-hacker">Loading ML predictions...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-red-400 text-sm font-hacker">Error loading predictions: {error.message}</div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto p-4 space-y-4">
      {/* Header */}
      <div className="border-2 border-hacker-green rounded-lg p-4 bg-black/50">
        <div className="text-xl font-bold text-hacker-green mb-2">🧠 ML TensorFlow Predictions</div>
        <div className="text-sm text-gray-300">
          Total Predictions: <span className="text-green-400 font-bold">{predictions.length}</span>
          {' • '}
          Last Updated: <span className="text-yellow-400">{new Date(predictionsData?.timestamp || Date.now()).toLocaleTimeString()}</span>
        </div>
      </div>

      {/* Predictions List */}
      {sortedPredictions.length === 0 ? (
        <div className="text-center p-8 border border-hacker-green rounded opacity-75">
          <div className="text-hacker-green text-sm">No ML predictions available yet.</div>
          <div className="text-gray-400 text-xs mt-2">The ML engine is analyzing market data...</div>
        </div>
      ) : (
        <div className="space-y-3">
          {sortedPredictions.map((pred, index) => {
            const symbol = pred.symbol;
            const isExpanded = expandedSymbols.has(symbol);
            const predData = pred.prediction || {};
            const ta = pred.technicalAnalysis;
            const garch = pred.garchAnalysis;
            const price = pred.priceData;
            const direction = (predData.direction || 'NEUTRAL').toUpperCase();
            const confidence = (predData.confidence || 0) * 100;
            const isBullish = direction === 'UP';
            const isBearish = direction === 'DOWN';

            return (
              <div
                key={symbol}
                className={`border-2 rounded-lg bg-black/30 transition-all ${
                  isExpanded
                    ? 'border-green-400 bg-black/50'
                    : isBullish
                    ? 'border-green-500/50 hover:border-green-400'
                    : isBearish
                    ? 'border-red-500/50 hover:border-red-400'
                    : 'border-yellow-500/50 hover:border-yellow-400'
                }`}
              >
                {/* Prediction Header - Clickable */}
                <button
                  onClick={() => toggleExpand(symbol)}
                  className="w-full p-4 text-left"
                >
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <span className="text-lg md:text-xl font-bold font-mono text-hacker-green">
                          {symbol}
                        </span>
                        <span
                          className={`px-3 py-1 rounded text-xs md:text-sm font-bold ${
                            isBullish
                              ? 'bg-green-500/30 text-green-400'
                              : isBearish
                              ? 'bg-red-500/30 text-red-400'
                              : 'bg-yellow-500/30 text-yellow-400'
                          }`}
                        >
                          {direction}
                        </span>
                        <span className="text-lg font-bold font-mono text-green-400">
                          {confidence.toFixed(1)}%
                        </span>
                      </div>
                      {price && (
                        <div className="text-sm text-gray-300">
                          Price: <span className="text-yellow-400 font-mono">${price.price.toFixed(2)}</span>
                          {price.priceChange !== 0 && (
                            <span className={`ml-2 ${price.priceChange >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                              {price.priceChange >= 0 ? '+' : ''}
                              {(price.priceChange * 100).toFixed(2)}%
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="text-xs text-gray-400">
                      {isExpanded ? '▼ Collapse' : '▶ Expand for Details'}
                    </div>
                  </div>
                </button>

                {/* Expanded Details */}
                {isExpanded && (
                  <div className="border-t border-hacker-green/30 p-4 space-y-4">
                    {/* Human-Readable Report */}
                    {symbol === selectedSymbol && (
                      <div className="border-2 border-blue-500/50 rounded-lg p-4 bg-black/50">
                        <div className="text-sm font-bold text-blue-400 mb-2">📄 AI-Generated Analysis Report</div>
                        {reportLoading ? (
                          <div className="text-xs text-gray-400">Generating report...</div>
                        ) : reportData?.report ? (
                          <div className="text-xs md:text-sm text-gray-300 whitespace-pre-wrap leading-relaxed">
                            {reportData.report}
                          </div>
                        ) : (
                          <div className="text-xs text-gray-400">Report not available</div>
                        )}
                      </div>
                    )}

                    {/* Technical Analysis */}
                    {ta && (
                      <div className="border border-hacker-green/30 rounded p-3 bg-black/30">
                        <div className="text-sm font-bold text-hacker-green mb-2">📊 Technical Indicators</div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                          <div>
                            <span className="text-gray-400">RSI:</span>
                            <span className={`ml-1 font-mono ${
                              ta.rsi > 70 ? 'text-red-400' : ta.rsi < 30 ? 'text-green-400' : 'text-yellow-400'
                            }`}>
                              {ta.rsi.toFixed(1)}
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-400">MACD:</span>
                            <span className="ml-1 font-mono text-yellow-400">{ta.macd.toFixed(4)}</span>
                          </div>
                          <div>
                            <span className="text-gray-400">SMA20:</span>
                            <span className="ml-1 font-mono text-hacker-green">${ta.sma20.toFixed(2)}</span>
                          </div>
                          <div>
                            <span className="text-gray-400">SMA50:</span>
                            <span className="ml-1 font-mono text-hacker-green">${ta.sma50.toFixed(2)}</span>
                          </div>
                          <div>
                            <span className="text-gray-400">BB Upper:</span>
                            <span className="ml-1 font-mono text-green-400">${ta.bbUpper.toFixed(2)}</span>
                          </div>
                          <div>
                            <span className="text-gray-400">BB Lower:</span>
                            <span className="ml-1 font-mono text-red-400">${ta.bbLower.toFixed(2)}</span>
                          </div>
                          <div>
                            <span className="text-gray-400">Volume Ratio:</span>
                            <span className="ml-1 font-mono text-yellow-400">{ta.volumeRatio.toFixed(2)}x</span>
                          </div>
                          {ta.timestamp && (
                            <div className="text-gray-400 text-xs">
                              Updated: {new Date(ta.timestamp).toLocaleTimeString()}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* GARCH Analysis */}
                    {garch && (
                      <div className="border border-hacker-green/30 rounded p-3 bg-black/30">
                        <div className="text-sm font-bold text-hacker-green mb-2">📈 GARCH Volatility Analysis</div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                          <div>
                            <span className="text-gray-400">Volatility:</span>
                            <span className="ml-1 font-mono text-yellow-400">
                              {(garch.volatility * 100).toFixed(2)}%
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-400">1H Vol:</span>
                            <span className="ml-1 font-mono text-yellow-400">
                              {(garch.volatility1h * 100).toFixed(2)}%
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-400">24H Vol:</span>
                            <span className="ml-1 font-mono text-yellow-400">
                              {(garch.volatility24h * 100).toFixed(2)}%
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-400">Liquidity:</span>
                            <span className="ml-1 font-mono text-green-400">
                              {garch.liquidityScore.toFixed(2)}
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-400">Market Impact:</span>
                            <span className="ml-1 font-mono text-red-400">
                              {(garch.marketImpact * 100).toFixed(2)}%
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-400">Slippage Est:</span>
                            <span className="ml-1 font-mono text-yellow-400">
                              {(garch.slippageEstimate * 100).toFixed(2)}%
                            </span>
                          </div>
                          {garch.timestamp && (
                            <div className="text-gray-400 text-xs">
                              Updated: {new Date(garch.timestamp).toLocaleTimeString()}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Prediction Details */}
                    <div className="border border-hacker-green/30 rounded p-3 bg-black/30">
                      <div className="text-sm font-bold text-hacker-green mb-2">🔮 ML Prediction Details</div>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                        <div>
                          <span className="text-gray-400">Strategy:</span>
                          <span className="ml-1 font-mono text-hacker-green">{predData.strategy || 'N/A'}</span>
                        </div>
                        <div>
                          <span className="text-gray-400">Model:</span>
                          <span className="ml-1 font-mono text-hacker-green">{predData.modelVersion || 'N/A'}</span>
                        </div>
                        <div>
                          <span className="text-gray-400">Horizon:</span>
                          <span className="ml-1 font-mono text-yellow-400">{predData.predictionHorizon || 60} min</span>
                        </div>
                        <div>
                          <span className="text-gray-400">Expected Return:</span>
                          <span className={`ml-1 font-mono ${
                            (predData.expectedReturn || 0) >= 0 ? 'text-green-400' : 'text-red-400'
                          }`}>
                            {((predData.expectedReturn || 0) * 100).toFixed(2)}%
                          </span>
                        </div>
                        {predData.timestamp && (
                          <div className="text-gray-400 text-xs">
                            Generated: {new Date(predData.timestamp).toLocaleString()}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MLPredictionsDetails;

