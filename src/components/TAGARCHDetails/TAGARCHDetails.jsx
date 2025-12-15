import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';

const TAGARCHDetails = ({ type = 'ta' }) => {
  const [selectedSymbol, setSelectedSymbol] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch all available symbols - use a more efficient endpoint
  const { data: symbolsData } = useQuery({
    queryKey: ['ta-garch-symbols', type],
    queryFn: async () => {
      const pattern = type === 'ta' ? 'coin:indicators:*' : 'coin:garch:*';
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
    queryKey: ['ta-garch-data', type, selectedSymbol],
    queryFn: async () => {
      if (!selectedSymbol) return null;
      const key = type === 'ta' 
        ? `coin:indicators:${selectedSymbol}`
        : `coin:garch:${selectedSymbol}`;
      
      // Directly fetch the hash data - more efficient
      const hashResponse = await fetch(`/api/redis/key/${encodeURIComponent(key)}`);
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
  const generateHumanReadableAnalysis = (data, symbol, type) => {
    if (!data || Object.keys(data).length === 0) {
      return 'No analysis data available for this symbol.';
    }

    let analysis = `# ${type === 'ta' ? 'Technical Analysis' : 'GARCH Volatility Analysis'} Report\n\n`;
    analysis += `**Symbol:** ${symbol}\n\n`;

    if (type === 'ta') {
      // Technical Analysis Report
      const rsi = parseFloat(data.rsi_14 || 0);
      const macd = parseFloat(data.macd || 0);
      const macdSignal = parseFloat(data.macd_signal || 0);
      const macdHist = parseFloat(data.macd_histogram || 0);
      const sma20 = parseFloat(data.sma_20 || 0);
      const sma50 = parseFloat(data.sma_50 || 0);
      const sma200 = parseFloat(data.sma_200 || 0);
      const bbUpper = parseFloat(data.bb_upper || 0);
      const bbMiddle = parseFloat(data.bb_middle || 0);
      const bbLower = parseFloat(data.bb_lower || 0);
      const stochK = parseFloat(data.stoch_k || 0);
      const stochD = parseFloat(data.stoch_d || 0);
      const atr = parseFloat(data.atr_14 || 0);
      const volumeRatio = parseFloat(data.volume_ratio || 0);
      const volatility1h = parseFloat(data.volatility_1h || 0);
      const volatility24h = parseFloat(data.volatility_24h || 0);

      analysis += `## 📊 Momentum Indicators\n\n`;
      
      // RSI Analysis
      if (rsi > 0) {
        analysis += `**RSI (14):** ${rsi.toFixed(2)}\n`;
        if (rsi > 70) {
          analysis += `- ⚠️ **Overbought**: RSI above 70 indicates potential reversal. Consider taking profits or reducing position.\n`;
        } else if (rsi < 30) {
          analysis += `- ✅ **Oversold**: RSI below 30 indicates potential bounce. May be a good entry point.\n`;
        } else if (rsi > 50) {
          analysis += `- 📈 **Bullish Momentum**: RSI above 50 suggests upward momentum.\n`;
        } else {
          analysis += `- 📉 **Bearish Momentum**: RSI below 50 suggests downward pressure.\n`;
        }
        analysis += `\n`;
      }

      // MACD Analysis
      if (macd !== 0 || macdSignal !== 0) {
        analysis += `**MACD:** ${macd.toFixed(4)} | **Signal:** ${macdSignal.toFixed(4)} | **Histogram:** ${macdHist.toFixed(4)}\n`;
        if (macdHist > 0) {
          analysis += `- ✅ **Bullish Signal**: MACD histogram is positive, indicating bullish momentum.\n`;
        } else if (macdHist < 0) {
          analysis += `- ⚠️ **Bearish Signal**: MACD histogram is negative, indicating bearish momentum.\n`;
        }
        if (macd > macdSignal) {
          analysis += `- 📈 MACD is above signal line - bullish crossover potential.\n`;
        } else {
          analysis += `- 📉 MACD is below signal line - bearish crossover potential.\n`;
        }
        analysis += `\n`;
      }

      // Stochastic
      if (stochK > 0 || stochD > 0) {
        analysis += `**Stochastic:** K=${stochK.toFixed(2)}, D=${stochD.toFixed(2)}\n`;
        if (stochK > 80) {
          analysis += `- ⚠️ **Overbought**: Stochastic above 80 - potential reversal.\n`;
        } else if (stochK < 20) {
          analysis += `- ✅ **Oversold**: Stochastic below 20 - potential bounce.\n`;
        }
        analysis += `\n`;
      }

      analysis += `## 📈 Trend Indicators\n\n`;
      
      // Moving Averages
      if (sma20 > 0 && sma50 > 0 && sma200 > 0) {
        analysis += `**Moving Averages:**\n`;
        analysis += `- SMA 20: ${sma20.toFixed(4)}\n`;
        analysis += `- SMA 50: ${sma50.toFixed(4)}\n`;
        analysis += `- SMA 200: ${sma200.toFixed(4)}\n\n`;
        
        if (sma20 > sma50 && sma50 > sma200) {
          analysis += `- ✅ **Strong Uptrend**: All MAs are aligned upward (Golden Cross pattern).\n`;
        } else if (sma20 < sma50 && sma50 < sma200) {
          analysis += `- ⚠️ **Strong Downtrend**: All MAs are aligned downward (Death Cross pattern).\n`;
        } else if (sma20 > sma50) {
          analysis += `- 📈 **Short-term Uptrend**: SMA 20 above SMA 50.\n`;
        } else {
          analysis += `- 📉 **Short-term Downtrend**: SMA 20 below SMA 50.\n`;
        }
        analysis += `\n`;
      }

      // Bollinger Bands
      if (bbUpper > 0 && bbLower > 0 && bbMiddle > 0) {
        analysis += `**Bollinger Bands:**\n`;
        analysis += `- Upper: ${bbUpper.toFixed(4)}\n`;
        analysis += `- Middle: ${bbMiddle.toFixed(4)}\n`;
        analysis += `- Lower: ${bbLower.toFixed(4)}\n\n`;
        const bbWidth = ((bbUpper - bbLower) / bbMiddle) * 100;
        analysis += `- **Band Width:** ${bbWidth.toFixed(2)}% - `;
        if (bbWidth > 4) {
          analysis += `High volatility (expanded bands).\n`;
        } else if (bbWidth < 2) {
          analysis += `Low volatility (squeeze - potential breakout).\n`;
        } else {
          analysis += `Normal volatility.\n`;
        }
        analysis += `\n`;
      }

      analysis += `## 📊 Volume & Volatility\n\n`;
      
      if (volumeRatio > 0) {
        analysis += `**Volume Ratio:** ${volumeRatio.toFixed(2)}x\n`;
        if (volumeRatio > 1.5) {
          analysis += `- ✅ **High Volume**: Above average volume suggests strong interest.\n`;
        } else if (volumeRatio < 0.5) {
          analysis += `- ⚠️ **Low Volume**: Below average volume - weak interest.\n`;
        }
        analysis += `\n`;
      }

      if (volatility1h > 0 || volatility24h > 0) {
        analysis += `**Volatility:**\n`;
        if (volatility1h > 0) {
          analysis += `- 1h: ${(volatility1h * 100).toFixed(2)}%\n`;
        }
        if (volatility24h > 0) {
          analysis += `- 24h: ${(volatility24h * 100).toFixed(2)}%\n`;
        }
        analysis += `\n`;
      }

      if (atr > 0) {
        analysis += `**ATR (14):** ${atr.toFixed(4)} - Average True Range indicates price volatility.\n\n`;
      }

    } else {
      // GARCH Analysis Report
      const garchVol = parseFloat(data.garch_volatility || 0);
      const garchVol1h = parseFloat(data.garch_volatility_1h || 0);
      const garchVol24h = parseFloat(data.garch_volatility_24h || 0);
      const omega = parseFloat(data.garch_omega || 0);
      const alpha = parseFloat(data.garch_alpha || 0);
      const beta = parseFloat(data.garch_beta || 0);
      const liquidity = parseFloat(data.liquidity_score || 0);
      const spread = parseFloat(data.bid_ask_spread || 0);
      const spreadPercent = parseFloat(data.spread_percent || 0);
      const depth = parseFloat(data.order_book_depth || 0);
      const impact = parseFloat(data.market_impact || 0);
      const slippage = parseFloat(data.slippage_estimate || 0);

      analysis += `## 📉 Volatility Analysis (GARCH Model)\n\n`;

      if (garchVol > 0 || garchVol1h > 0 || garchVol24h > 0) {
        analysis += `**Predicted Volatility:**\n`;
        if (garchVol > 0) {
          analysis += `- Current: ${(garchVol * 100).toFixed(2)}%\n`;
        }
        if (garchVol1h > 0) {
          analysis += `- 1 Hour: ${(garchVol1h * 100).toFixed(2)}%\n`;
        }
        if (garchVol24h > 0) {
          analysis += `- 24 Hour: ${(garchVol24h * 100).toFixed(2)}%\n`;
        }
        analysis += `\n`;
        
        if (garchVol > 0.05) {
          analysis += `- ⚠️ **High Volatility**: Volatility above 5% indicates significant price swings. Use tight stop-losses.\n`;
        } else if (garchVol < 0.01) {
          analysis += `- ✅ **Low Volatility**: Volatility below 1% indicates stable price action.\n`;
        } else {
          analysis += `- 📊 **Moderate Volatility**: Normal trading conditions.\n`;
        }
        analysis += `\n`;
      }

      if (omega > 0 || alpha > 0 || beta > 0) {
        analysis += `**GARCH Model Parameters:**\n`;
        if (omega > 0) analysis += `- Omega (ω): ${omega.toFixed(6)} - Long-term volatility baseline\n`;
        if (alpha > 0) analysis += `- Alpha (α): ${alpha.toFixed(6)} - Short-term volatility impact\n`;
        if (beta > 0) analysis += `- Beta (β): ${beta.toFixed(6)} - Volatility persistence\n`;
        analysis += `\n`;
      }

      analysis += `## 💧 Liquidity Analysis\n\n`;

      if (liquidity > 0) {
        analysis += `**Liquidity Score:** ${liquidity.toFixed(2)}\n`;
        if (liquidity > 0.7) {
          analysis += `- ✅ **High Liquidity**: Easy to enter/exit positions with minimal slippage.\n`;
        } else if (liquidity < 0.3) {
          analysis += `- ⚠️ **Low Liquidity**: Difficult to trade - high slippage risk.\n`;
        } else {
          analysis += `- 📊 **Moderate Liquidity**: Normal trading conditions.\n`;
        }
        analysis += `\n`;
      }

      if (spread > 0 || spreadPercent > 0) {
        analysis += `**Bid-Ask Spread:**\n`;
        if (spread > 0) {
          analysis += `- Absolute: ${spread.toFixed(4)}\n`;
        }
        if (spreadPercent > 0) {
          analysis += `- Percentage: ${(spreadPercent * 100).toFixed(4)}%\n`;
        }
        if (spreadPercent > 0.001) {
          analysis += `- ⚠️ **Wide Spread**: High spread indicates low liquidity or high volatility.\n`;
        } else {
          analysis += `- ✅ **Tight Spread**: Good liquidity.\n`;
        }
        analysis += `\n`;
      }

      if (depth > 0) {
        analysis += `**Order Book Depth:** ${depth.toFixed(2)}\n`;
        if (depth > 1000) {
          analysis += `- ✅ **Deep Order Book**: Strong support/resistance levels.\n`;
        } else if (depth < 100) {
          analysis += `- ⚠️ **Shallow Order Book**: Thin order book - price can move quickly.\n`;
        }
        analysis += `\n`;
      }

      if (impact > 0) {
        analysis += `**Market Impact:** ${(impact * 100).toFixed(4)}%\n`;
        if (impact > 0.01) {
          analysis += `- ⚠️ **High Impact**: Large orders will significantly move price.\n`;
        } else {
          analysis += `- ✅ **Low Impact**: Large orders have minimal price impact.\n`;
        }
        analysis += `\n`;
      }

      if (slippage > 0) {
        analysis += `**Estimated Slippage:** ${(slippage * 100).toFixed(4)}%\n`;
        if (slippage > 0.005) {
          analysis += `- ⚠️ **High Slippage Risk**: Expect price deviation on market orders.\n`;
        } else {
          analysis += `- ✅ **Low Slippage**: Minimal price deviation expected.\n`;
        }
        analysis += `\n`;
      }
    }

    return analysis;
  };

  return (
    <div className="h-full flex flex-col bg-black text-hacker-green font-mono">
      <h3 className="text-lg font-bold text-hacker-green mb-4 p-4 border-b border-hacker-green/30">
        {type === 'ta' ? '📈 Technical Analysis' : '📉 GARCH Volatility Analysis'}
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

            {/* Human-Readable Analysis */}
            {symbolData && symbolData.data && (
              <div className="border-2 border-hacker-green rounded-lg p-4 bg-black/50">
                <h4 className="text-hacker-green font-bold text-base mb-3">
                  {type === 'ta' ? '📊 Analysis Report' : '📉 Volatility Report'}
                </h4>
                {isLoading ? (
                  <div className="text-gray-400">Loading analysis...</div>
                ) : (
                  <div className="text-sm text-gray-300 whitespace-pre-wrap prose prose-invert max-w-none">
                    {generateHumanReadableAnalysis(symbolData.data, selectedSymbol, type)}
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
            Select a symbol from the dropdown above to view {type === 'ta' ? 'technical analysis' : 'GARCH volatility analysis'}.
          </div>
        )}
      </div>
    </div>
  );
};

export default TAGARCHDetails;

