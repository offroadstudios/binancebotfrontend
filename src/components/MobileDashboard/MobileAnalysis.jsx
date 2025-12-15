import React, { useState } from 'react';
import TAGARCHDetails from '../TAGARCHDetails/TAGARCHDetails.jsx';

/**
 * Mobile Analysis Component
 * Provides Technical Analysis and GARCH Analysis views optimized for mobile
 */
const MobileAnalysis = () => {
  const [analysisType, setAnalysisType] = useState('ta'); // 'ta' or 'garch'

  return (
    <div className="w-full h-full flex flex-col gap-4 p-4 overflow-y-auto">
      {/* Header with Type Selector */}
      <div className="flex-shrink-0 bg-black border-2 border-hacker-green rounded-xl p-4 box-glow">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-hacker-green font-hacker font-bold text-lg flex items-center gap-2">
            <span>📊</span>
            <span>Market Analysis</span>
          </h3>
        </div>
        
        {/* Type Selector */}
        <div className="flex gap-2">
          <button
            onClick={() => {
              if (navigator.vibrate) navigator.vibrate(10);
              setAnalysisType('ta');
            }}
            className={`flex-1 px-4 py-2 text-sm font-hacker border-2 rounded-lg transition-all active:scale-95 ${
              analysisType === 'ta'
                ? 'bg-hacker-green text-black border-hacker-green shadow-lg shadow-hacker-green/50'
                : 'bg-hacker-green/10 text-hacker-green border-hacker-green/50 hover:bg-hacker-green/20'
            }`}
          >
            📈 Technical
          </button>
          <button
            onClick={() => {
              if (navigator.vibrate) navigator.vibrate(10);
              setAnalysisType('garch');
            }}
            className={`flex-1 px-4 py-2 text-sm font-hacker border-2 rounded-lg transition-all active:scale-95 ${
              analysisType === 'garch'
                ? 'bg-hacker-green text-black border-hacker-green shadow-lg shadow-hacker-green/50'
                : 'bg-hacker-green/10 text-hacker-green border-hacker-green/50 hover:bg-hacker-green/20'
            }`}
          >
            📉 GARCH
          </button>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="flex-shrink-0 grid grid-cols-2 gap-2">
        <button
          onClick={() => {
            if (navigator.vibrate) navigator.vibrate(15);
            window.dispatchEvent(new CustomEvent('ui:details', {
              detail: { type: 'ta-analysis', data: { type: 'ta' } }
            }));
          }}
          className="px-4 py-3 bg-hacker-green/10 border-2 border-hacker-green rounded-xl text-hacker-green font-hacker text-xs font-bold hover:bg-hacker-green/20 transition-all active:scale-95 glow-on-hover"
        >
          📈 Full TA View
        </button>
        <button
          onClick={() => {
            if (navigator.vibrate) navigator.vibrate(15);
            window.dispatchEvent(new CustomEvent('ui:details', {
              detail: { type: 'garch-analysis', data: { type: 'garch' } }
            }));
          }}
          className="px-4 py-3 bg-hacker-green/10 border-2 border-hacker-green rounded-xl text-hacker-green font-hacker text-xs font-bold hover:bg-hacker-green/20 transition-all active:scale-95 glow-on-hover"
        >
          📉 Full GARCH View
        </button>
        <button
          onClick={() => {
            if (navigator.vibrate) navigator.vibrate(15);
            window.dispatchEvent(new CustomEvent('ui:details', {
              detail: { type: 'historical-data-analysis', data: {} }
            }));
          }}
          className="px-4 py-3 bg-hacker-green/10 border-2 border-hacker-green rounded-xl text-hacker-green font-hacker text-xs font-bold hover:bg-hacker-green/20 transition-all active:scale-95 glow-on-hover"
        >
          📊 Historical Data
        </button>
        <button
          onClick={() => {
            if (navigator.vibrate) navigator.vibrate(15);
            window.dispatchEvent(new CustomEvent('ui:details', {
              detail: { type: 'market-analysis', data: {} }
            }));
          }}
          className="px-4 py-3 bg-hacker-green/10 border-2 border-hacker-green rounded-xl text-hacker-green font-hacker text-xs font-bold hover:bg-hacker-green/20 transition-all active:scale-95 glow-on-hover"
        >
          📈 Market Analysis
        </button>
      </div>

      {/* Analysis Content - Scrollable */}
      <div className="flex-1 min-h-0 overflow-hidden bg-black border-2 border-hacker-green rounded-xl box-glow">
        <div className="h-full overflow-y-auto p-4">
          <TAGARCHDetails type={analysisType} />
        </div>
      </div>
    </div>
  );
};

export default MobileAnalysis;

