import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import MobileSkeleton from './MobileSkeleton.jsx';
import MobileErrorBoundary from './MobileErrorBoundary.jsx';

/**
 * Mobile Coin Checker Component
 * Allows user to input a symbol and get all data, predictions, and technical analysis
 */
const MobileCoinChecker = () => {
  const [symbol, setSymbol] = useState('');
  const [searchSymbol, setSearchSymbol] = useState(null);
  const [error, setError] = useState(null);

  // Fetch comprehensive coin data
  const { data: coinData, isLoading, error: fetchError } = useQuery({
    queryKey: ['coin-checker', searchSymbol],
    queryFn: async () => {
      if (!searchSymbol) return null;
      
      const upperSymbol = searchSymbol.toUpperCase();
      
      try {
        console.log(`[CoinChecker] Fetching data for ${upperSymbol}...`);
        
        // Fetch all data in parallel with better error handling
        const [predictionResult, technicalAnalysis, garchAnalysis, latestPrice, statusData] = await Promise.allSettled([
          // Get predictions from ML predictions endpoint
          fetch(`/api/ml/predictions`).then(async r => {
            if (!r.ok) {
              console.warn(`[CoinChecker] ML predictions endpoint returned ${r.status}`);
              return null;
            }
            const data = await r.json();
            const predictions = data?.predictions || [];
            console.log(`[CoinChecker] Found ${predictions.length} predictions total`);
            if (Array.isArray(predictions)) {
              const found = predictions.find(p => {
                const pSymbol = (p.symbol || '').toUpperCase();
                return pSymbol === upperSymbol;
              });
              if (found) {
                console.log(`[CoinChecker] Found prediction for ${upperSymbol}:`, found);
                return found;
              }
            }
            return null;
          }).catch(err => {
            console.warn('[CoinChecker] Error fetching ML predictions:', err);
            return null;
          }),
          // Technical analysis
          fetch(`/api/market-data/technical-analysis/${upperSymbol}`).then(async r => {
            if (!r.ok) {
              const errorText = await r.text().catch(() => '');
              console.warn(`[CoinChecker] Technical analysis returned ${r.status}:`, errorText);
              return null;
            }
            const data = await r.json();
            if (data.error) {
              console.warn(`[CoinChecker] Technical analysis error:`, data.error);
              return null;
            }
            console.log(`[CoinChecker] Got technical analysis for ${upperSymbol}`);
            return data;
          }).catch(err => {
            console.warn('[CoinChecker] Error fetching technical analysis:', err);
            return null;
          }),
          // GARCH analysis
          fetch(`/api/market-data/garch-analysis/${upperSymbol}`).then(async r => {
            if (!r.ok) {
              const errorText = await r.text().catch(() => '');
              console.warn(`[CoinChecker] GARCH analysis returned ${r.status}:`, errorText);
              return null;
            }
            const data = await r.json();
            if (data.error) {
              console.warn(`[CoinChecker] GARCH analysis error:`, data.error);
              return null;
            }
            console.log(`[CoinChecker] Got GARCH analysis for ${upperSymbol}`);
            return data;
          }).catch(err => {
            console.warn('[CoinChecker] Error fetching GARCH analysis:', err);
            return null;
          }),
          // Latest price
          fetch(`/api/market-data/data/latest/${upperSymbol}`).then(async r => {
            if (!r.ok) {
              console.warn(`[CoinChecker] Latest price returned ${r.status}`);
              return null;
            }
            const data = await r.json();
            console.log(`[CoinChecker] Got latest price for ${upperSymbol}:`, data);
            return data;
          }).catch(err => {
            console.warn('[CoinChecker] Error fetching latest price:', err);
            return null;
          }),
          // Also get from status endpoint as fallback for predictions
          fetch(`/api/status`).then(async r => {
            if (!r.ok) return null;
            return await r.json();
          }).catch(() => null),
        ]);

        // Try to get prediction from multiple sources
        let prediction = predictionResult.status === 'fulfilled' ? predictionResult.value : null;
        
        // Fallback: Check status endpoint
        if (!prediction && statusData.status === 'fulfilled' && statusData.value) {
          const mlStatus = statusData.value.mlStatus || {};
          const predictions = mlStatus.predictions || [];
          if (Array.isArray(predictions)) {
            prediction = predictions.find(p => {
              const pSymbol = (p.symbol || '').toUpperCase();
              return pSymbol === upperSymbol;
            }) || null;
          } else if (predictions && typeof predictions === 'object' && !Array.isArray(predictions)) {
            // Check if it's an object with symbol keys
            prediction = predictions[upperSymbol] || null;
            // Also check all values if it's an array-like object
            if (!prediction) {
              const values = Object.values(predictions);
              prediction = values.find(p => {
                const pSymbol = (p?.symbol || '').toUpperCase();
                return pSymbol === upperSymbol;
              }) || null;
            }
          }
        }
        
        console.log(`[CoinChecker] Final prediction for ${upperSymbol}:`, prediction);

        const result = {
          symbol: upperSymbol,
          timestamp: Date.now(),
          prediction: prediction,
          technicalAnalysis: technicalAnalysis.status === 'fulfilled' ? technicalAnalysis.value : null,
          garchAnalysis: garchAnalysis.status === 'fulfilled' ? garchAnalysis.value : null,
          latestPrice: latestPrice.status === 'fulfilled' ? latestPrice.value : null,
        };

        // Log what we found
        console.log(`[CoinChecker] Results for ${upperSymbol}:`, {
          hasPrediction: !!result.prediction,
          hasTechnicalAnalysis: !!result.technicalAnalysis,
          hasGarchAnalysis: !!result.garchAnalysis,
          hasLatestPrice: !!result.latestPrice,
        });

        // Always return result, even if empty - let the UI handle showing "no data" message
        return result;
      } catch (error) {
        console.error('Error fetching coin data:', error);
        throw error;
      }
    },
    enabled: !!searchSymbol,
    staleTime: 30000, // Cache for 30 seconds
    retry: 1,
  });

  const handleSearch = (e) => {
    e.preventDefault();
    if (!symbol.trim()) {
      setError('Please enter a symbol');
      return;
    }
    setError(null);
    setSearchSymbol(symbol.trim().toUpperCase());
  };

  const handleOpenDetails = () => {
    if (!coinData) return;
    
    if (navigator.vibrate) navigator.vibrate(20);
    
    window.dispatchEvent(new CustomEvent('ui:details', {
      detail: {
        type: 'coin-checker-details',
        data: coinData
      }
    }));
  };

  return (
    <MobileErrorBoundary>
      <div className="w-full h-full flex flex-col p-4 gap-4 overflow-y-auto">
        {/* Search Form */}
        <div className="bg-black border-2 border-hacker-green rounded-xl p-4 box-glow">
          <h3 className="text-hacker-green font-hacker font-bold text-lg mb-4 flex items-center gap-2">
            <span>🔍</span>
            <span>Coin Checker</span>
          </h3>
          
          <form onSubmit={handleSearch} className="flex flex-col gap-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={symbol}
                onChange={(e) => {
                  setSymbol(e.target.value.toUpperCase());
                  setError(null);
                }}
                placeholder="Enter symbol (e.g., BTCUSDT)"
                className="flex-1 bg-black border-2 border-hacker-green text-hacker-green px-4 py-3 rounded-lg text-sm font-hacker focus:outline-none focus:ring-2 focus:ring-hacker-green focus:ring-offset-2 focus:ring-offset-black"
                maxLength={20}
              />
              <button
                type="submit"
                disabled={isLoading || !symbol.trim()}
                className="px-6 py-3 bg-hacker-green text-black border-2 border-hacker-green rounded-lg font-hacker font-bold text-sm hover:bg-hacker-green/80 disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-95"
              >
                {isLoading ? '⏳' : '🔍'}
              </button>
            </div>
            
            {error && (
              <div className="text-red-400 font-hacker text-xs">{error}</div>
            )}
            
            {fetchError && (
              <div className="text-red-400 font-hacker text-xs">
                {fetchError.message || 'Failed to fetch coin data'}
              </div>
            )}
          </form>
        </div>

        {/* Results */}
        {isLoading && searchSymbol && (
          <MobileSkeleton type="card" />
        )}

        {coinData && (
          <div className="bg-black border-2 border-hacker-green rounded-xl p-4 box-glow space-y-4">
            {/* Symbol Header */}
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-hacker-green font-hacker font-bold text-xl">
                  {coinData.symbol}
                </h4>
                {coinData.latestPrice && (coinData.latestPrice.price || coinData.latestPrice.lastPrice) && (
                  <div className="text-hacker-green/70 font-hacker text-sm mt-1">
                    ${Number(coinData.latestPrice.price || coinData.latestPrice.lastPrice || 0).toFixed(2)}
                  </div>
                )}
              </div>
              {(coinData.prediction || coinData.technicalAnalysis || coinData.garchAnalysis) && (
                <button
                  onClick={handleOpenDetails}
                  className="px-4 py-2 bg-hacker-green/10 border-2 border-hacker-green rounded-lg text-hacker-green font-hacker text-xs font-bold hover:bg-hacker-green/20 transition-all active:scale-95"
                >
                  📊 Full Analysis
                </button>
              )}
            </div>

            {/* Prediction */}
            {coinData.prediction && (
              <div className="border border-hacker-green/30 rounded-lg p-3 bg-black/50">
                <div className="text-hacker-green font-hacker font-bold text-sm mb-2">🧠 ML Prediction</div>
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Direction:</span>
                    <span className={`font-bold ${coinData.prediction.direction === 'BUY' ? 'text-green-400' : 'text-red-400'}`}>
                      {coinData.prediction.direction || 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Confidence:</span>
                    <span className="text-hacker-green font-bold">
                      {coinData.prediction.confidence ? `${(coinData.prediction.confidence * 100).toFixed(1)}%` : 'N/A'}
                    </span>
                  </div>
                  {coinData.prediction.priceTarget && (
                    <div className="flex justify-between">
                      <span className="text-gray-400">Price Target:</span>
                      <span className="text-hacker-green">
                        {coinData.prediction.priceTarget > 0 ? '+' : ''}{(coinData.prediction.priceTarget * 100).toFixed(2)}%
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Technical Analysis Summary */}
            {coinData.technicalAnalysis && coinData.technicalAnalysis.indicators && (
              <div className="border border-hacker-green/30 rounded-lg p-3 bg-black/50">
                <div className="text-hacker-green font-hacker font-bold text-sm mb-2">📊 Technical Analysis</div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {coinData.technicalAnalysis.indicators.rsi_14 !== undefined && (
                    <div className="flex justify-between">
                      <span className="text-gray-400">RSI:</span>
                      <span className="text-hacker-green font-bold">
                        {coinData.technicalAnalysis.indicators.rsi_14.toFixed(2)}
                      </span>
                    </div>
                  )}
                  {coinData.technicalAnalysis.indicators.macd !== undefined && (
                    <div className="flex justify-between">
                      <span className="text-gray-400">MACD:</span>
                      <span className="text-hacker-green font-bold">
                        {coinData.technicalAnalysis.indicators.macd.toFixed(4)}
                      </span>
                    </div>
                  )}
                  {coinData.technicalAnalysis.indicators.sma_20 !== undefined && (
                    <div className="flex justify-between">
                      <span className="text-gray-400">SMA 20:</span>
                      <span className="text-hacker-green">
                        {coinData.technicalAnalysis.indicators.sma_20.toFixed(2)}
                      </span>
                    </div>
                  )}
                  {coinData.technicalAnalysis.indicators.sma_50 !== undefined && (
                    <div className="flex justify-between">
                      <span className="text-gray-400">SMA 50:</span>
                      <span className="text-hacker-green">
                        {coinData.technicalAnalysis.indicators.sma_50.toFixed(2)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* GARCH Analysis */}
            {coinData.garchAnalysis && (
              <div className="border border-hacker-green/30 rounded-lg p-3 bg-black/50">
                <div className="text-hacker-green font-hacker font-bold text-sm mb-2">📈 Volatility (GARCH)</div>
                <div className="space-y-1 text-xs">
                  {coinData.garchAnalysis.volatility !== undefined && (
                    <div className="flex justify-between">
                      <span className="text-gray-400">Volatility:</span>
                      <span className="text-hacker-green font-bold">
                        {(coinData.garchAnalysis.volatility * 100).toFixed(2)}%
                      </span>
                    </div>
                  )}
                  {coinData.garchAnalysis.forecast !== undefined && (
                    <div className="flex justify-between">
                      <span className="text-gray-400">Forecast:</span>
                      <span className="text-hacker-green">
                        {(coinData.garchAnalysis.forecast * 100).toFixed(2)}%
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* No Data Message */}
            {!coinData.prediction && !coinData.technicalAnalysis && !coinData.garchAnalysis && !coinData.latestPrice && (
              <div className="border-2 border-yellow-500/50 rounded-lg p-4 bg-yellow-500/10 text-center">
                <div className="text-yellow-400 font-hacker text-sm mb-2">
                  ⚠️ No data available for {coinData.symbol}
                </div>
                <div className="text-yellow-400/70 font-hacker text-xs">
                  The symbol may not be monitored yet, or data is still being collected. Try a popular symbol like BTCUSDT or ETHUSDT.
                </div>
              </div>
            )}
          </div>
        )}

        {/* Instructions */}
        {!searchSymbol && (
          <div className="bg-black/50 border border-hacker-green/30 rounded-xl p-4 text-center">
            <p className="text-hacker-green/70 font-hacker text-xs">
              Enter a trading symbol (e.g., BTCUSDT, ETHUSDT) to get comprehensive analysis including ML predictions, technical indicators, and volatility forecasts.
            </p>
          </div>
        )}
      </div>
    </MobileErrorBoundary>
  );
};

export default MobileCoinChecker;

