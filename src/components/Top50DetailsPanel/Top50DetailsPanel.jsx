import React from 'react';
import { useQuery } from '@tanstack/react-query';

const Top50DetailsPanel = ({ pattern, label }) => {
  const { data, isLoading, error } = useQuery({
    queryKey: ['top50-details', pattern],
    queryFn: async () => {
      // Fetch the actual Redis key value
      const response = await fetch(`/api/redis/key/${encodeURIComponent(pattern)}`);
      if (!response.ok) {
        throw new Error(`Failed to fetch: ${response.status}`);
      }
      const result = await response.json();
      
      // Parse the JSON value if it's a string
      let opportunities = [];
      if (result.value) {
        try {
          if (typeof result.value === 'string') {
            opportunities = JSON.parse(result.value);
          } else if (Array.isArray(result.value)) {
            opportunities = result.value;
          }
        } catch (e) {
          console.error('Error parsing opportunities:', e);
        }
      }
      
      // Also fetch ML status to see if ranking is running
      let rankingStatus = null;
      try {
        const statusResponse = await fetch('/api/redis/key/ml:status:ranking');
        if (statusResponse.ok) {
          const statusResult = await statusResponse.json();
          if (statusResult.value) {
            try {
              rankingStatus = typeof statusResult.value === 'string' 
                ? JSON.parse(statusResult.value) 
                : statusResult.value;
            } catch (e) {
              // Ignore parse errors
            }
          }
        }
      } catch (e) {
        // Ignore status fetch errors
      }
      
      return {
        opportunities: Array.isArray(opportunities) ? opportunities : [],
        keyType: result.type,
        timestamp: result.timestamp,
        rankingStatus,
      };
    },
    refetchInterval: 3000, // Refresh every 3 seconds
    staleTime: 1000,
  });

  if (isLoading) {
    return (
      <div className="h-full overflow-auto p-4">
        <div className="text-hacker-green">Loading {label} details...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full overflow-auto p-4">
        <div className="border-2 border-red-500 rounded-lg p-4 bg-red-500/10">
          <div className="text-red-400 font-bold mb-2">Error Loading {label}</div>
          <div className="text-red-300 text-sm">{error.message}</div>
        </div>
      </div>
    );
  }

  const opportunities = data?.opportunities || [];
  const rankingStatus = data?.rankingStatus || {};
  const method = pattern.includes('method_a') ? 'A' : 'B';

  return (
    <div className="h-full overflow-auto p-4 space-y-4">
      <h3 className="text-lg font-bold text-hacker-green mb-4">
        {label} - Detailed View
      </h3>

      {/* Status Section */}
      <div className="border border-hacker-green rounded p-3 space-y-2">
        <div className="text-sm font-bold text-hacker-green">Status</div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <span className="text-gray-400">Opportunities Count:</span>
            <span className="ml-2 text-hacker-green font-bold">{opportunities.length} / 50</span>
          </div>
          <div>
            <span className="text-gray-400">Key Type:</span>
            <span className="ml-2 text-hacker-green font-mono">{data?.keyType || 'N/A'}</span>
          </div>
          <div>
            <span className="text-gray-400">Last Updated:</span>
            <span className="ml-2 text-hacker-green">
              {data?.timestamp ? new Date(data.timestamp).toLocaleTimeString() : 'N/A'}
            </span>
          </div>
          <div>
            <span className="text-gray-400">Ranking Status:</span>
            <span className={`ml-2 font-bold ${
              rankingStatus.status === 'running' ? 'text-green-400' : 'text-yellow-400'
            }`}>
              {rankingStatus.status || 'unknown'}
            </span>
          </div>
        </div>
        {rankingStatus.stage && (
          <div className="text-xs">
            <span className="text-gray-400">Ranking Stage:</span>
            <span className="ml-2 text-hacker-green">{rankingStatus.stage}</span>
          </div>
        )}
        {rankingStatus.predictionsProcessed !== undefined && (
          <div className="text-xs">
            <span className="text-gray-400">Predictions Processed:</span>
            <span className="ml-2 text-hacker-green">{rankingStatus.predictionsProcessed}</span>
          </div>
        )}
      </div>

      {/* Debug Information */}
      <div className="border border-yellow-500 rounded p-3 bg-yellow-500/10">
        <div className="text-sm font-bold text-yellow-400 mb-2">Debug Information</div>
        <div className="text-xs space-y-1 font-mono">
          <div>
            <span className="text-gray-400">Pattern:</span>
            <span className="ml-2 text-hacker-green break-all">{pattern}</span>
          </div>
          <div>
            <span className="text-gray-400">Method:</span>
            <span className="ml-2 text-hacker-green">
              Method {method} ({method === 'A' ? 'Pure ML confidence' : 'Percentage changes: 1min, 5min, 1h, 12h'})
            </span>
          </div>
          {opportunities.length === 0 && (
            <div className="text-yellow-400 mt-2">
              ⚠️ No opportunities found. Possible reasons:
              <ul className="list-disc list-inside mt-1 ml-2 space-y-1">
                <li>ML ranking not running or failed</li>
                <li>No predictions available to rank</li>
                <li>All opportunities filtered out (check ML scores)</li>
                <li>Redis key expired or not written</li>
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Opportunities List */}
      {opportunities.length > 0 ? (
        <div className="border border-hacker-green rounded p-3">
          <div className="text-sm font-bold text-hacker-green mb-2">
            Top {opportunities.length} Opportunities
          </div>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {opportunities.map((opp, idx) => (
              <div
                key={idx}
                className="border border-gray-700 rounded p-2 hover:border-hacker-green hover:bg-hacker-green/10 transition-all"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-hacker-green font-bold text-sm">
                    #{idx + 1} {opp.symbol || 'UNKNOWN'}
                  </span>
                  <span className={`text-xs font-bold ${
                    opp.direction === 'UP' ? 'text-green-400' :
                    opp.direction === 'DOWN' ? 'text-red-400' :
                    'text-gray-400'
                  }`}>
                    {opp.direction || 'NEUTRAL'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {method === 'B' && opp.percentage_change_score !== undefined ? (
                    <>
                      {/* Method B: Percentage Change Score */}
                      <div>
                        <span className="text-gray-400">Change Score:</span>
                        <span className="ml-1 text-hacker-green font-bold">
                          {opp.percentage_change_score.toFixed(4)}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-400">Confidence:</span>
                        {(() => {
                          const baseConfidence = opp.confidence_original !== undefined
                            ? opp.confidence_original
                            : opp.confidence !== undefined
                              ? opp.confidence
                              : null;
                          const boostedConfidence = opp.confidence_boosted;
                          const boostPercent = opp.confidence_boost_percent;
                          
                          if (baseConfidence === null) {
                            return <span className="ml-1 text-hacker-green font-bold">N/A</span>;
                          }
                          
                          if (boostedConfidence) {
                            return (
                              <span className="ml-1">
                                <span className="text-gray-500 text-[10px]">{((baseConfidence) * 100).toFixed(1)}%</span>
                                {' → '}
                                <span className="text-hacker-green font-bold">{(boostedConfidence * 100).toFixed(1)}%</span>
                                {boostPercent && (
                                  <span className="text-yellow-400 text-[9px] ml-1">(+{boostPercent.toFixed(1)}%)</span>
                                )}
                              </span>
                            );
                          }
                          
                          return (
                            <span className="ml-1 text-hacker-green font-bold">
                              {(baseConfidence * 100).toFixed(1)}%
                            </span>
                          );
                        })()}
                      </div>
                      {/* Percentage Changes for Method B */}
                      {opp.percentage_changes && (
                        <>
                          <div>
                            <span className="text-gray-400">1min:</span>
                            <span className={`ml-1 font-bold ${
                              opp.percentage_changes['1min'] >= 0 ? 'text-green-400' : 'text-red-400'
                            }`}>
                              {opp.percentage_changes['1min'].toFixed(3)}%
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-400">5min:</span>
                            <span className={`ml-1 font-bold ${
                              opp.percentage_changes['5min'] >= 0 ? 'text-green-400' : 'text-red-400'
                            }`}>
                              {opp.percentage_changes['5min'].toFixed(3)}%
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-400">1h:</span>
                            <span className={`ml-1 font-bold ${
                              opp.percentage_changes['1h'] >= 0 ? 'text-green-400' : 'text-red-400'
                            }`}>
                              {opp.percentage_changes['1h'].toFixed(3)}%
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-400">12h:</span>
                            <span className={`ml-1 font-bold ${
                              opp.percentage_changes['12h'] >= 0 ? 'text-green-400' : 'text-red-400'
                            }`}>
                              {opp.percentage_changes['12h'].toFixed(3)}%
                            </span>
                          </div>
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      {/* Method A: ML Score and Confidence */}
                      <div>
                        <span className="text-gray-400">ML Score:</span>
                        <span className="ml-1 text-hacker-green font-bold">
                          {opp.ml_score !== undefined 
                            ? opp.ml_score.toFixed(6) 
                            : opp.shortlist_score !== undefined 
                              ? (opp.shortlist_score / 1000).toFixed(6)
                              : 'N/A'}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-400">Confidence:</span>
                        {(() => {
                          const baseConfidence = opp.ml_confidence !== undefined 
                            ? opp.ml_confidence 
                            : opp.confidence_original !== undefined
                              ? opp.confidence_original
                              : opp.confidence !== undefined
                                ? opp.confidence
                                : null;
                          const boostedConfidence = opp.confidence_boosted;
                          const boostPercent = opp.confidence_boost_percent;
                          
                          if (baseConfidence === null) {
                            return <span className="ml-1 text-hacker-green font-bold">N/A</span>;
                          }
                          
                          if (boostedConfidence) {
                            return (
                              <span className="ml-1">
                                <span className="text-gray-500 text-[10px]">{((baseConfidence) * 100).toFixed(1)}%</span>
                                {' → '}
                                <span className="text-hacker-green font-bold">{(boostedConfidence * 100).toFixed(1)}%</span>
                                {boostPercent && (
                                  <span className="text-yellow-400 text-[9px] ml-1">(+{boostPercent.toFixed(1)}%)</span>
                                )}
                              </span>
                            );
                          }
                          
                          return (
                            <span className="ml-1 text-hacker-green font-bold">
                              {(baseConfidence * 100).toFixed(1)}%
                            </span>
                          );
                        })()}
                      </div>
                      <div>
                        <span className="text-gray-400">Expected Return:</span>
                        <span className="ml-1 text-hacker-green font-bold">
                          {opp.ml_expected_return !== undefined
                            ? `${(opp.ml_expected_return * 100).toFixed(2)}%`
                            : opp.expectedReturn !== undefined
                              ? `${(opp.expectedReturn * 100).toFixed(2)}%`
                              : 'N/A'}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-400">Risk Score:</span>
                        <span className="ml-1 text-hacker-green font-bold">
                          {opp.ml_risk_score !== undefined
                            ? opp.ml_risk_score.toFixed(4)
                            : 'N/A'}
                        </span>
                      </div>
                    </>
                  )}
                  {opp.scoring_method && (
                    <div className="col-span-2">
                      <span className="text-gray-400">Scoring Method:</span>
                      <span className="ml-1 text-hacker-green font-mono text-[10px]">
                        {opp.scoring_method}
                      </span>
                    </div>
                  )}
                  {opp.entryPrice && (
                    <div>
                      <span className="text-gray-400">Entry Price:</span>
                      <span className="ml-1 text-hacker-green font-bold">
                        ${opp.entryPrice.toFixed(2)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="border-2 border-yellow-500 rounded-lg p-4 bg-yellow-500/10 text-center">
          <div className="text-yellow-400 font-bold mb-2">No Opportunities Available</div>
          <div className="text-yellow-400/70 text-xs">
            The {label} list is empty. Check ML service logs for ranking errors.
          </div>
        </div>
      )}

      {/* Score Statistics */}
      {opportunities.length > 0 && (
        <div className="border border-hacker-green rounded p-3">
          <div className="text-sm font-bold text-hacker-green mb-2">Score Statistics</div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {(() => {
              const scores = opportunities
                .map(opp => opp.ml_score !== undefined ? opp.ml_score : (opp.shortlist_score || 0) / 1000)
                .filter(s => typeof s === 'number' && !isNaN(s));
              const confidences = opportunities
                .map(opp => opp.ml_confidence !== undefined ? opp.ml_confidence : opp.confidence || 0)
                .filter(c => typeof c === 'number' && !isNaN(c));
              
              return (
                <>
                  <div>
                    <span className="text-gray-400">Score Min:</span>
                    <span className="ml-1 text-hacker-green font-bold">
                      {scores.length > 0 ? Math.min(...scores).toFixed(6) : 'N/A'}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400">Score Max:</span>
                    <span className="ml-1 text-hacker-green font-bold">
                      {scores.length > 0 ? Math.max(...scores).toFixed(6) : 'N/A'}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400">Score Avg:</span>
                    <span className="ml-1 text-hacker-green font-bold">
                      {scores.length > 0 ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(6) : 'N/A'}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400">Confidence Avg:</span>
                    <span className="ml-1 text-hacker-green font-bold">
                      {confidences.length > 0 ? `${(confidences.reduce((a, b) => a + b, 0) / confidences.length * 100).toFixed(1)}%` : 'N/A'}
                    </span>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};

export default Top50DetailsPanel;









