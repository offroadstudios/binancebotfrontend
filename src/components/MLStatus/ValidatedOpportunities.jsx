import React, { useState, useEffect } from 'react';
import mlDataStore from '../../services/mlDataStore.js';
import { formatPercentage } from '../../utils/formatters.js';

/**
 * Component to display the top 3 validated opportunities
 * Shows precision score, uncertainty, calibrated confidence, and model agreement
 * Uses mlDataStore (single source of truth) instead of direct API calls
 */
const ValidatedOpportunities = () => {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Get initial data from store
    const storeData = mlDataStore.getData();
    if (storeData.validatedOpportunities) {
      setData({
        opportunities: storeData.validatedOpportunities,
        count: storeData.validatedOpportunitiesCount || storeData.validatedOpportunities.length,
      });
      setIsLoading(false);
    }
    
    // Subscribe to store updates
    const handleUpdate = (updates) => {
      const currentData = mlDataStore.getData();
      setData({
        opportunities: currentData.validatedOpportunities || [],
        count: currentData.validatedOpportunitiesCount || currentData.validatedOpportunities?.length || 0,
      });
      setIsLoading(false);
    };
    
    mlDataStore.addEventListener('validatedOpportunities', handleUpdate);
    
    return () => {
      mlDataStore.removeEventListener('validatedOpportunities', handleUpdate);
    };
  }, []);

  if (isLoading) {
    return (
      <div className="bg-black border-2 border-hacker-green rounded-lg p-3 shadow-glow">
        <div className="text-hacker-green font-hacker text-center text-sm">
          Loading validated opportunities...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-black border-2 border-red-500 rounded-lg p-3">
        <div className="text-red-500 font-hacker text-center text-sm">
          Error loading validated opportunities
        </div>
      </div>
    );
  }

  const opportunities = data?.opportunities || [];
  const count = data?.count || 0;

  if (count === 0) {
    return (
      <div className="bg-black border-2 border-hacker-green rounded-lg p-3 shadow-glow">
        <div className="text-hacker-green font-hacker text-center text-sm">
          No validated opportunities available. ML service is analyzing markets...
        </div>
      </div>
    );
  }

  const getUncertaintyColor = (uncertainty) => {
    if (!uncertainty) return 'text-gray-400';
    if (uncertainty <= 0.3) return 'text-green-400';
    if (uncertainty <= 0.4) return 'text-yellow-400';
    return 'text-red-400';
  };

  const getPrecisionColor = (precision) => {
    if (!precision) return 'text-gray-400';
    if (precision >= 0.8) return 'text-green-400';
    if (precision >= 0.7) return 'text-yellow-400';
    return 'text-red-400';
  };

  const getConfidenceColor = (confidence) => {
    if (!confidence) return 'text-gray-400';
    if (confidence >= 0.7) return 'text-green-400';
    if (confidence >= 0.6) return 'text-yellow-400';
    return 'text-red-400';
  };

  return (
    <div className="bg-black border-2 border-hacker-green rounded-lg p-3 shadow-glow">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-hacker-green text-sm font-bold font-hacker glowing-text">
          ✅ VALIDATED OPPORTUNITIES ({count})
        </h3>
        <div className="text-xs text-hacker-green/70 font-hacker">
          Stage 2 Precision Validated
        </div>
      </div>

      <div className="space-y-2">
        {opportunities.map((opp, index) => (
          <div
            key={opp.symbol || index}
            className="border border-hacker-green/60 rounded p-2 bg-black/50 hover:bg-hacker-green/10 transition-colors"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="text-hacker-green font-bold text-sm">#{opp.rank || index + 1}</span>
                <span className="text-hacker-green font-bold text-sm">{opp.symbol}</span>
                <span className={`text-xs px-1.5 py-0.5 rounded ${
                  opp.direction === 'UP' ? 'bg-green-500/20 text-green-400' :
                  opp.direction === 'DOWN' ? 'bg-red-500/20 text-red-400' :
                  'bg-gray-500/20 text-gray-400'
                }`}>
                  {opp.direction || 'NEUTRAL'}
                </span>
              </div>
              <div className="text-xs text-hacker-green/70 font-hacker">
                {opp.strategy_name || opp.strategy || 'unknown'}
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
              <div>
                <div className="text-hacker-green/70 font-hacker">Precision</div>
                <div className={`font-bold ${getPrecisionColor(opp.precision_score)}`}>
                  {opp.precision_score ? (opp.precision_score * 100).toFixed(1) : 'N/A'}%
                </div>
              </div>
              <div>
                <div className="text-hacker-green/70 font-hacker">Confidence</div>
                <div className={`font-bold ${getConfidenceColor(opp.calibrated_confidence || opp.confidence)}`}>
                  {formatPercentage(opp.calibrated_confidence || opp.confidence || 0)}
                </div>
              </div>
              <div>
                <div className="text-hacker-green/70 font-hacker">Uncertainty</div>
                <div className={`font-bold ${getUncertaintyColor(opp.uncertainty)}`}>
                  {opp.uncertainty ? (opp.uncertainty * 100).toFixed(1) : 'N/A'}%
                </div>
              </div>
              <div>
                <div className="text-hacker-green/70 font-hacker">Agreement</div>
                <div className="text-hacker-green font-bold">
                  {opp.model_agreement ? (opp.model_agreement * 100).toFixed(0) : 'N/A'}%
                </div>
              </div>
            </div>

            {/* Additional metrics */}
            <div className="mt-2 pt-2 border-t border-hacker-green/30 grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-hacker-green/70 font-hacker">Expected Return: </span>
                <span className="text-hacker-green font-bold">
                  {formatPercentage(opp.expectedReturn || opp.expected_return || 0)}
                </span>
              </div>
              <div>
                <span className="text-hacker-green/70 font-hacker">Ensemble: </span>
                <span className={opp.ensemble_used ? 'text-green-400' : 'text-gray-400'}>
                  {opp.ensemble_used ? '✅' : '❌'}
                </span>
              </div>
              {opp.direction_consistency && (
                <div>
                  <span className="text-hacker-green/70 font-hacker">Dir. Consistency: </span>
                  <span className="text-hacker-green font-bold">
                    {(opp.direction_consistency * 100).toFixed(0)}%
                  </span>
                </div>
              )}
              {opp.num_models && (
                <div>
                  <span className="text-hacker-green/70 font-hacker">Models: </span>
                  <span className="text-hacker-green font-bold">{opp.num_models}</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 pt-2 border-t border-hacker-green/30 text-xs text-hacker-green/70 font-hacker">
        <div>📊 These opportunities passed Stage 2 Precision Validation</div>
        <div>✅ Direction consistency ≥67% | Precision score ≥0.7 | Confidence calibrated</div>
      </div>
    </div>
  );
};

export default ValidatedOpportunities;


