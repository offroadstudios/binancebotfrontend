import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';

const HistoricalDataAnalysisDetails = () => {
  const [selectedSymbol, setSelectedSymbol] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch all available symbols - use a more efficient endpoint
  const { data: symbolsData } = useQuery({
    queryKey: ['historical-symbols'],
    queryFn: async () => {
      const pattern = 'coin:historical:*';
      // Try keys endpoint first (more efficient)
      let response = await fetch(`/api/redis/keys?pattern=${encodeURIComponent(pattern)}&limit=5000`);
      if (response.ok) {
        const data = await response.json();
        // Extract symbols from keys
        const symbols = (data.keys || [])
          .map(keyInfo => {
            const key = keyInfo.key || keyInfo;
            const parts = typeof key === 'string' ? key.split(':') : [];
            return parts[parts.length - 1];
          })
          .filter(Boolean)
          .sort();
        if (symbols.length > 0) {
          return [...new Set(symbols)]; // Remove duplicates
        }
      }
      
      // Fallback to inspect endpoint with higher limit
      response = await fetch(`/api/redis/inspect?pattern=${encodeURIComponent(pattern)}&limit=5000`);
      if (!response.ok) throw new Error('Failed to fetch symbols');
      const data = await response.json();
      const symbols = (data.keys || [])
        .map(key => {
          const parts = (key.key || key).split(':') || [];
          return parts[parts.length - 1];
        })
        .filter(Boolean)
        .sort();
      return [...new Set(symbols)]; // Remove duplicates
    },
    refetchInterval: 10000, // Refresh every 10 seconds
  });

  const symbols = symbolsData || [];

  // Fetch data for selected symbol
  const { data: symbolData, isLoading } = useQuery({
    queryKey: ['historical-data', selectedSymbol],
    queryFn: async () => {
      if (!selectedSymbol) return null;
      const key = `coin:historical:${selectedSymbol}`;
      
      // Directly fetch the hash data - more efficient
      // Safely encode Redis key to prevent URI malformed errors
      let encodedKey;
      try {
        encodedKey = encodeURIComponent(key || '');
        // Validate it can be decoded (catches malformed URIs)
        decodeURIComponent(encodedKey);
      } catch (e) {
        console.error(`[HistoricalDataAnalysisDetails] Invalid Redis key for URL encoding: ${key}`, e);
        // Return null if key is invalid
        return null;
      }
      
      const hashResponse = await fetch(`/api/redis/key/${encodedKey}`);
      if (!hashResponse.ok) {
        // Key doesn't exist or error
        return null;
      }
      const hashData = await hashResponse.json();
      
      if (hashData.value && Object.keys(hashData.value).length > 0) {
        // Calculate age from timestamp
        // Timestamp can be string or number, and is in milliseconds
        let timestamp = hashData.value.timestamp || hashData.value.timestamp_ms;
        if (typeof timestamp === 'string') {
          timestamp = parseInt(timestamp);
        }
        // If timestamp is in seconds (less than 1e12), convert to milliseconds
        if (timestamp && timestamp < 1e12) {
          timestamp = timestamp * 1000;
        }
        const age = timestamp ? (Date.now() - timestamp) / 1000 : null;
        
        return {
          symbol: selectedSymbol,
          timestamp: timestamp,
          age: age,
          data: hashData.value || {},
        };
      }
      return null;
    },
    enabled: !!selectedSymbol,
    refetchInterval: 5000, // Refresh every 5 seconds
    staleTime: 1000, // Consider stale after 1 second
  });

  // Filter symbols based on search
  const filteredSymbols = symbols.filter(symbol =>
    symbol.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Format timestamp
  const formatTimestamp = (timestamp) => {
    if (!timestamp) return 'Unknown';
    const ts = typeof timestamp === 'string' ? parseInt(timestamp) : timestamp;
    const date = new Date(ts);
    return date.toLocaleString();
  };

  // Format age
  const formatAge = (age) => {
    if (typeof age !== 'number' || !Number.isFinite(age)) return 'Unknown';
    if (age < 60) return `${Math.round(age)}s ago`;
    if (age < 3600) return `${Math.round(age / 60)}m ago`;
    return `${Math.round(age / 3600)}h ago`;
  };

  // Generate human-readable analysis
  const generateHumanReadableAnalysis = (data, symbol) => {
    if (!data || Object.keys(data).length === 0) {
      return 'No historical data analysis available for this symbol.';
    }

    let analysis = `# Historical Data Analysis Report\n\n`;
    analysis += `**Symbol:** ${symbol}\n\n`;

    const intervals = ['1min', '5min', '1h', '24h'];
    
    intervals.forEach(interval => {
      const volume = parseFloat(data[`${interval}_volume`] || 0);
      const high = parseFloat(data[`${interval}_high`] || 0);
      const low = parseFloat(data[`${interval}_low`] || 0);
      const priceChange = parseFloat(data[`${interval}_price_change_pct`] || 0);
      const avgPrice = parseFloat(data[`${interval}_avg_price`] || 0);
      const volatility = parseFloat(data[`${interval}_volatility`] || 0);
      const entriesCount = parseFloat(data[`${interval}_entries_count`] || 0);
      const sentiment = parseFloat(data[`${interval}_sentiment`] || 0);

      if (entriesCount > 0) {
        analysis += `## ${interval.toUpperCase()} Interval Analysis\n\n`;
        
        analysis += `**Volume:** ${formatNumber(volume)}\n`;
        analysis += `**High:** ${formatNumber(high)}\n`;
        analysis += `**Low:** ${formatNumber(low)}\n`;
        analysis += `**Average Price:** ${formatNumber(avgPrice)}\n`;
        analysis += `**Price Change:** ${formatPercent(priceChange)}\n`;
        analysis += `**Volatility:** ${formatPercent(volatility * 100)}\n`;
        if (sentiment !== 0) {
          analysis += `**Sentiment:** ${formatPercent(sentiment * 100)}\n`;
          if (sentiment > 0.5) {
            analysis += `- ✅ **Very Bullish**: Strong positive sentiment (${formatPercent(sentiment * 100)})\n`;
          } else if (sentiment > 0.2) {
            analysis += `- 📈 **Bullish**: Positive sentiment (${formatPercent(sentiment * 100)})\n`;
          } else if (sentiment < -0.5) {
            analysis += `- ⚠️ **Very Bearish**: Strong negative sentiment (${formatPercent(sentiment * 100)})\n`;
          } else if (sentiment < -0.2) {
            analysis += `- 📉 **Bearish**: Negative sentiment (${formatPercent(sentiment * 100)})\n`;
          } else {
            analysis += `- 📊 **Neutral**: Balanced sentiment (${formatPercent(sentiment * 100)})\n`;
          }
        }
        analysis += `**Data Points:** ${entriesCount}\n\n`;
        
        // Analysis insights
        if (priceChange > 0) {
          analysis += `- 📈 **Bullish Trend**: Price increased by ${formatPercent(priceChange)} over this period.\n`;
        } else if (priceChange < 0) {
          analysis += `- 📉 **Bearish Trend**: Price decreased by ${formatPercent(Math.abs(priceChange))} over this period.\n`;
        }
        
        if (volatility > 0.05) {
          analysis += `- ⚠️ **High Volatility**: Volatility of ${formatPercent(volatility * 100)} indicates significant price swings.\n`;
        } else if (volatility < 0.01) {
          analysis += `- ✅ **Low Volatility**: Stable price movement with ${formatPercent(volatility * 100)} volatility.\n`;
        }
        
        analysis += `\n`;
      }
    });

    // Add Trade History Analysis Section
    const totalTrades = parseFloat(data['trade_total_trades'] || 0);
    if (totalTrades > 0) {
      analysis += `## Trade History Analysis (For Machine Learning)\n\n`;
      
      const winRate = parseFloat(data['trade_win_rate'] || 0);
      const profitFactor = parseFloat(data['trade_profit_factor'] || 0);
      const avgPnl = parseFloat(data['trade_avg_pnl'] || 0);
      const totalPnl = parseFloat(data['trade_total_pnl'] || 0);
      const winningTrades = parseFloat(data['trade_winning_trades'] || 0);
      const losingTrades = parseFloat(data['trade_losing_trades'] || 0);
      const avgWin = parseFloat(data['trade_avg_win'] || 0);
      const avgLoss = parseFloat(data['trade_avg_loss'] || 0);
      const largestWin = parseFloat(data['trade_largest_win'] || 0);
      const largestLoss = parseFloat(data['trade_largest_loss'] || 0);
      const recentTrades = parseFloat(data['trade_recent_trades_count'] || 0);
      
      analysis += `**Total Trades:** ${Math.round(totalTrades)}\n`;
      analysis += `**Win Rate:** ${formatPercent(winRate * 100)}\n`;
      analysis += `**Profit Factor:** ${profitFactor.toFixed(2)}\n`;
      analysis += `**Total P&L:** ${formatNumber(totalPnl)}\n`;
      analysis += `**Average P&L:** ${formatNumber(avgPnl)}\n`;
      analysis += `**Winning Trades:** ${Math.round(winningTrades)}\n`;
      analysis += `**Losing Trades:** ${Math.round(losingTrades)}\n`;
      analysis += `**Average Win:** ${formatNumber(avgWin)}\n`;
      analysis += `**Average Loss:** ${formatNumber(avgLoss)}\n`;
      analysis += `**Largest Win:** ${formatNumber(largestWin)}\n`;
      analysis += `**Largest Loss:** ${formatNumber(largestLoss)}\n`;
      analysis += `**Recent Trades (24h):** ${Math.round(recentTrades)}\n\n`;
      
      // Trade insights
      if (winRate >= 0.6) {
        analysis += `- ✅ **Excellent Win Rate**: ${formatPercent(winRate * 100)} win rate indicates strong performance.\n`;
      } else if (winRate >= 0.5) {
        analysis += `- 📊 **Positive Win Rate**: ${formatPercent(winRate * 100)} win rate is above break-even.\n`;
      } else {
        analysis += `- ⚠️ **Low Win Rate**: ${formatPercent(winRate * 100)} win rate needs improvement.\n`;
      }
      
      if (profitFactor >= 2.0) {
        analysis += `- ✅ **Strong Profit Factor**: ${profitFactor.toFixed(2)} indicates profitable trading strategy.\n`;
      } else if (profitFactor >= 1.0) {
        analysis += `- 📊 **Positive Profit Factor**: ${profitFactor.toFixed(2)} shows profitable but could be improved.\n`;
      } else {
        analysis += `- ⚠️ **Negative Profit Factor**: ${profitFactor.toFixed(2)} indicates losses exceed wins.\n`;
      }
      
      if (avgWin > 0 && avgLoss > 0) {
        const riskReward = avgWin / avgLoss;
        if (riskReward >= 2.0) {
          analysis += `- ✅ **Excellent Risk/Reward**: ${riskReward.toFixed(2)}:1 ratio shows good trade management.\n`;
        } else if (riskReward >= 1.0) {
          analysis += `- 📊 **Positive Risk/Reward**: ${riskReward.toFixed(2)}:1 ratio is acceptable.\n`;
        } else {
          analysis += `- ⚠️ **Poor Risk/Reward**: ${riskReward.toFixed(2)}:1 ratio needs improvement.\n`;
        }
      }
      
      analysis += `\n`;
    }

    return analysis;
  };

  // Format number
  const formatNumber = (value) => {
    if (value === null || value === undefined || value === '') return '—';
    const num = typeof value === 'string' ? parseFloat(value) : value;
    if (isNaN(num)) return '—';
    if (Math.abs(num) >= 1e9) return `${(num / 1e9).toFixed(2)}B`;
    if (Math.abs(num) >= 1e6) return `${(num / 1e6).toFixed(2)}M`;
    if (Math.abs(num) >= 1e3) return `${(num / 1e3).toFixed(2)}K`;
    return num.toFixed(4);
  };

  // Format percent
  const formatPercent = (value) => {
    if (value === null || value === undefined || value === '') return '—';
    const num = typeof value === 'string' ? parseFloat(value) : value;
    if (isNaN(num)) return '—';
    return `${num >= 0 ? '+' : ''}${num.toFixed(2)}%`;
  };

  return (
    <div className="h-full flex flex-col bg-black text-hacker-green font-mono">
      <h3 className="text-lg font-bold text-hacker-green mb-4 p-4 border-b border-hacker-green/30">
        📊 Historical Data Analysis
      </h3>

      <div className="flex-grow overflow-y-auto p-4 space-y-4">
        {/* Symbol Search and Selector */}
        <div className="space-y-2">
          <label htmlFor="symbol-search" className="block text-sm font-bold">
            Search Symbol ({symbols.length} available):
          </label>
          <input
            id="symbol-search"
            type="text"
            placeholder={`Type to search ${symbols.length} symbols...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full p-2 bg-gray-800 border border-hacker-green rounded text-white"
          />
          {symbols.length === 0 && (
            <div className="text-yellow-400 text-sm">
              ⚠️ No symbols found. Make sure analysis has been run.
            </div>
          )}
          {symbols.length > 0 && filteredSymbols.length === 0 && (
            <div className="text-yellow-400 text-sm">
              ⚠️ No symbols match your search "{searchQuery}"
            </div>
          )}
          {filteredSymbols.length > 0 && (
            <select
              className="w-full p-2 bg-gray-800 border border-hacker-green rounded text-white"
              value={selectedSymbol}
              onChange={(e) => setSelectedSymbol(e.target.value)}
              size={Math.min(10, filteredSymbols.length)}
            >
              <option value="">-- Select a Symbol ({filteredSymbols.length} matches) --</option>
              {filteredSymbols.map(symbol => (
                <option key={symbol} value={symbol}>{symbol}</option>
              ))}
            </select>
          )}
        </div>

        {selectedSymbol && (
          <div className="space-y-4">
            {/* Last Updated Info */}
            {symbolData && (
              <div className="border-2 border-hacker-green rounded-lg p-4 bg-black/50">
                <h4 className="text-hacker-green font-bold text-base mb-2">📅 Last Updated</h4>
                <div className="text-sm space-y-1">
                  <div>
                    <span className="text-gray-400">Timestamp:</span>{' '}
                    <span className="font-bold">{formatTimestamp(symbolData.timestamp)}</span>
                  </div>
                  <div>
                    <span className="text-gray-400">Age:</span>{' '}
                    <span className={`font-bold ${
                      symbolData.age < 60 ? 'text-green-400' :
                      symbolData.age < 300 ? 'text-yellow-400' : 'text-red-400'
                    }`}>
                      {formatAge(symbolData.age)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Interval Analysis Sections */}
            {symbolData && symbolData.data && ['1min', '5min', '1h', '24h'].map(interval => {
              const volume = parseFloat(symbolData.data[`${interval}_volume`] || 0);
              const high = parseFloat(symbolData.data[`${interval}_high`] || 0);
              const low = parseFloat(symbolData.data[`${interval}_low`] || 0);
              const priceChange = parseFloat(symbolData.data[`${interval}_price_change_pct`] || 0);
              const avgPrice = parseFloat(symbolData.data[`${interval}_avg_price`] || 0);
              const volatility = parseFloat(symbolData.data[`${interval}_volatility`] || 0);
              const entriesCount = parseFloat(symbolData.data[`${interval}_entries_count`] || 0);
              const sentiment = parseFloat(symbolData.data[`${interval}_sentiment`] || 0);

              if (entriesCount === 0) return null;
              
              return (
                <div key={interval} className="border-2 border-hacker-green rounded-lg p-4 bg-black/50">
                  <h4 className="text-hacker-green font-bold text-base mb-3">{interval.toUpperCase()} Interval</h4>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-gray-400">Volume:</span>
                      <span className="ml-2 font-bold text-white">{formatNumber(volume)}</span>
                    </div>
                    <div>
                      <span className="text-gray-400">High:</span>
                      <span className="ml-2 font-bold text-green-400">{formatNumber(high)}</span>
                    </div>
                    <div>
                      <span className="text-gray-400">Low:</span>
                      <span className="ml-2 font-bold text-red-400">{formatNumber(low)}</span>
                    </div>
                    <div>
                      <span className="text-gray-400">Price Change %:</span>
                      <span className={`ml-2 font-bold ${priceChange >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {formatPercent(priceChange)}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-400">Avg Price:</span>
                      <span className="ml-2 font-bold text-white">{formatNumber(avgPrice)}</span>
                    </div>
                    <div>
                      <span className="text-gray-400">Volatility:</span>
                      <span className="ml-2 font-bold text-yellow-400">{formatPercent(volatility * 100)}</span>
                    </div>
                    {sentiment !== 0 && (
                      <div>
                        <span className="text-gray-400">Sentiment:</span>
                        <span className={`ml-2 font-bold ${
                          sentiment > 0.2 ? 'text-green-400' :
                          sentiment < -0.2 ? 'text-red-400' : 'text-yellow-400'
                        }`}>
                          {formatPercent(sentiment * 100)}
                        </span>
                      </div>
                    )}
                    <div>
                      <span className="text-gray-400">Entries Count:</span>
                      <span className="ml-2 font-bold text-white">{entriesCount}</span>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Trade History Analysis Section */}
            {symbolData && symbolData.data && parseFloat(symbolData.data['trade_total_trades'] || 0) > 0 && (
              <div className="border-2 border-hacker-green rounded-lg p-4 bg-black/50">
                <h4 className="text-hacker-green font-bold text-base mb-3">📊 Trade History Analysis (For ML Learning)</h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-400">Total Trades:</span>
                    <span className="ml-2 font-bold text-white">{Math.round(parseFloat(symbolData.data['trade_total_trades'] || 0))}</span>
                  </div>
                  <div>
                    <span className="text-gray-400">Win Rate:</span>
                    <span className={`ml-2 font-bold ${
                      parseFloat(symbolData.data['trade_win_rate'] || 0) >= 0.5 ? 'text-green-400' : 'text-red-400'
                    }`}>
                      {formatPercent(parseFloat(symbolData.data['trade_win_rate'] || 0) * 100)}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400">Profit Factor:</span>
                    <span className={`ml-2 font-bold ${
                      parseFloat(symbolData.data['trade_profit_factor'] || 0) >= 1.0 ? 'text-green-400' : 'text-red-400'
                    }`}>
                      {parseFloat(symbolData.data['trade_profit_factor'] || 0).toFixed(2)}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400">Total P&L:</span>
                    <span className={`ml-2 font-bold ${
                      parseFloat(symbolData.data['trade_total_pnl'] || 0) >= 0 ? 'text-green-400' : 'text-red-400'
                    }`}>
                      {formatNumber(parseFloat(symbolData.data['trade_total_pnl'] || 0))}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400">Avg P&L:</span>
                    <span className={`ml-2 font-bold ${
                      parseFloat(symbolData.data['trade_avg_pnl'] || 0) >= 0 ? 'text-green-400' : 'text-red-400'
                    }`}>
                      {formatNumber(parseFloat(symbolData.data['trade_avg_pnl'] || 0))}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400">Winning Trades:</span>
                    <span className="ml-2 font-bold text-green-400">{Math.round(parseFloat(symbolData.data['trade_winning_trades'] || 0))}</span>
                  </div>
                  <div>
                    <span className="text-gray-400">Losing Trades:</span>
                    <span className="ml-2 font-bold text-red-400">{Math.round(parseFloat(symbolData.data['trade_losing_trades'] || 0))}</span>
                  </div>
                  <div>
                    <span className="text-gray-400">Avg Win:</span>
                    <span className="ml-2 font-bold text-green-400">{formatNumber(parseFloat(symbolData.data['trade_avg_win'] || 0))}</span>
                  </div>
                  <div>
                    <span className="text-gray-400">Avg Loss:</span>
                    <span className="ml-2 font-bold text-red-400">{formatNumber(parseFloat(symbolData.data['trade_avg_loss'] || 0))}</span>
                  </div>
                  <div>
                    <span className="text-gray-400">Largest Win:</span>
                    <span className="ml-2 font-bold text-green-400">{formatNumber(parseFloat(symbolData.data['trade_largest_win'] || 0))}</span>
                  </div>
                  <div>
                    <span className="text-gray-400">Largest Loss:</span>
                    <span className="ml-2 font-bold text-red-400">{formatNumber(parseFloat(symbolData.data['trade_largest_loss'] || 0))}</span>
                  </div>
                  <div>
                    <span className="text-gray-400">Recent Trades (24h):</span>
                    <span className="ml-2 font-bold text-white">{Math.round(parseFloat(symbolData.data['trade_recent_trades_count'] || 0))}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Human-Readable Analysis */}
            {symbolData && symbolData.data && (
              <div className="border-2 border-hacker-green rounded-lg p-4 bg-black/50">
                <h4 className="text-hacker-green font-bold text-base mb-3">
                  📊 Analysis Report
                </h4>
                {isLoading ? (
                  <div className="text-gray-400">Loading analysis...</div>
                ) : (
                  <div className="text-sm text-gray-300 whitespace-pre-wrap prose prose-invert max-w-none">
                    {generateHumanReadableAnalysis(symbolData.data, selectedSymbol)}
                  </div>
                )}
              </div>
            )}

            {/* Raw Data (for debugging) */}
            {symbolData && symbolData.data && (
              <div className="border-2 border-hacker-green rounded-lg p-4 bg-black/50">
                <h4 className="text-hacker-green font-bold text-base mb-3">⚙️ Raw Data</h4>
                <pre className="text-xs text-gray-500 overflow-x-auto">
                  {JSON.stringify(symbolData.data, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}

        {!selectedSymbol && (
          <div className="text-center text-gray-400 p-8">
            Select a symbol from the dropdown above to view historical data analysis.
          </div>
        )}
      </div>
    </div>
  );
};

export default HistoricalDataAnalysisDetails;
