import React, { useState, useEffect } from 'react';

/**
 * Trade Analysis Modal Component
 * Displays LLM-powered 2-line analysis for a trade
 */
const TradeAnalysisModal = ({ trade, onClose }) => {
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchAnalysis = async () => {
      if (!trade) return;
      
      setLoading(true);
      setError(null);
      
      try {
        // Merge raw trade data if available to ensure all fields are present
        const tradeData = trade.raw ? { ...trade.raw, ...trade } : trade;
        
        const response = await fetch('/api/trade-analysis/analyze', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ trade: tradeData }),
        });

        if (!response.ok) {
          throw new Error('Failed to fetch trade analysis');
        }

        const data = await response.json();
        if (data.success && data.analysis) {
          setAnalysis(data.analysis);
        } else {
          throw new Error(data.error || 'Invalid analysis response');
        }
      } catch (err) {
        console.error('Error fetching trade analysis:', err);
        setError(err.message);
        // Set fallback analysis
        setAnalysis({
          whyOpened: 'Unable to analyze trade. Service may be unavailable.',
          whyClosed: 'Unable to analyze trade. Service may be unavailable.',
          lesson: 'Please try again later or check service status.'
        });
      } finally {
        setLoading(false);
      }
    };

    fetchAnalysis();
  }, [trade]);

  if (!trade) return null;

  const symbol = trade.symbol || 'UNKNOWN';
  const side = (trade.side || 'UNKNOWN').toUpperCase();
  const pnl = Number(trade.realizedPnl || trade.pnl || trade.totalPnL || 0);
  const pnlPercent = Number(trade.pnlPercent || trade.percentagePnL || 0);
  const isProfit = pnl >= 0;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div 
        className="bg-black border-2 border-hacker-green rounded-lg p-4 md:p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-xl md:text-2xl font-bold text-hacker-green font-mono">
              {symbol} {side}
            </h2>
            <div className={`text-lg md:text-xl font-bold font-mono mt-1 ${isProfit ? 'text-green-400' : 'text-red-400'}`}>
              {isProfit ? '+' : ''}${pnl.toFixed(2)} ({isProfit ? '+' : ''}{pnlPercent.toFixed(2)}%)
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-hacker-green hover:text-green-400 text-2xl font-bold"
          >
            ×
          </button>
        </div>

        {/* Analysis Content */}
        <div className="space-y-4">
          {loading ? (
            <div className="text-center py-8">
              <div className="text-hacker-green text-lg">🤖 Analyzing trade with LLM...</div>
              <div className="mt-2 text-hacker-green/60 text-sm">This may take a few seconds</div>
            </div>
          ) : error ? (
            <div className="text-center py-8">
              <div className="text-red-400 text-lg">❌ Error: {error}</div>
            </div>
          ) : analysis ? (
            <>
              {/* Why Opened */}
              <div className="border-2 border-hacker-green/50 rounded p-3 md:p-4 bg-black/50">
                <div className="text-sm md:text-base font-bold text-hacker-green mb-2">
                  📈 Why was this trade opened?
                </div>
                <div className="text-xs md:text-sm text-hacker-green/80 leading-relaxed">
                  {analysis.whyOpened}
                </div>
              </div>

              {/* Why Closed & Lesson */}
              <div className="border-2 border-hacker-green/50 rounded p-3 md:p-4 bg-black/50">
                <div className="text-sm md:text-base font-bold text-hacker-green mb-2">
                  📉 Why did it close and what should be learned?
                </div>
                <div className="text-xs md:text-sm text-hacker-green/80 leading-relaxed">
                  {analysis.whyClosed}
                </div>
                {analysis.lesson && analysis.lesson !== analysis.whyClosed && (
                  <div className="mt-3 pt-3 border-t border-hacker-green/30">
                    <div className="text-xs md:text-sm font-bold text-hacker-green mb-1">
                      💡 Key Takeaway:
                    </div>
                    <div className="text-xs md:text-sm text-hacker-green/80">
                      {analysis.lesson}
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>

        {/* Close Button */}
        <div className="mt-6 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 border-2 border-hacker-green rounded text-hacker-green hover:bg-hacker-green hover:text-black transition-colors font-bold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default TradeAnalysisModal;

