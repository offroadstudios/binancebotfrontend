import React, { useState } from 'react';
import MobileIndicators from './MobileIndicators.jsx';
import MobileCoinChecker from './MobileCoinChecker.jsx';

/**
 * Mobile Tools Component
 * Combines Indicators, Coin Checker, and other tools in a unified interface
 */
const MobileTools = () => {
  const [activeTool, setActiveTool] = useState('indicators'); // 'indicators', 'coin-checker', 'redis', 'system'

  return (
    <div className="w-full h-full flex flex-col gap-4 p-4 overflow-y-auto">
      {/* Tool Selector */}
      <div className="flex-shrink-0 bg-black border-2 border-hacker-green rounded-xl p-3 box-glow">
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => {
              if (navigator.vibrate) navigator.vibrate(10);
              setActiveTool('indicators');
            }}
            className={`px-3 py-2 text-xs font-hacker border-2 rounded-lg transition-all active:scale-95 ${
              activeTool === 'indicators'
                ? 'bg-hacker-green text-black border-hacker-green shadow-lg shadow-hacker-green/50'
                : 'bg-hacker-green/10 text-hacker-green border-hacker-green/50 hover:bg-hacker-green/20'
            }`}
          >
            ⚡ Indicators
          </button>
          <button
            onClick={() => {
              if (navigator.vibrate) navigator.vibrate(10);
              setActiveTool('coin-checker');
            }}
            className={`px-3 py-2 text-xs font-hacker border-2 rounded-lg transition-all active:scale-95 ${
              activeTool === 'coin-checker'
                ? 'bg-hacker-green text-black border-hacker-green shadow-lg shadow-hacker-green/50'
                : 'bg-hacker-green/10 text-hacker-green border-hacker-green/50 hover:bg-hacker-green/20'
            }`}
          >
            🔍 Coin Checker
          </button>
          <button
            onClick={() => {
              if (navigator.vibrate) navigator.vibrate(15);
              window.dispatchEvent(new CustomEvent('ui:details', {
                detail: { type: 'redis-inspector', data: {} }
              }));
            }}
            className="px-3 py-2 text-xs font-hacker border-2 border-hacker-green rounded-lg bg-hacker-green/10 text-hacker-green hover:bg-hacker-green/20 transition-all active:scale-95 glow-on-hover"
          >
            🗄️ Redis
          </button>
          <button
            onClick={() => {
              if (navigator.vibrate) navigator.vibrate(15);
              window.dispatchEvent(new CustomEvent('ui:details', {
                detail: { type: 'system-health', data: {} }
              }));
            }}
            className="px-3 py-2 text-xs font-hacker border-2 border-hacker-green rounded-lg bg-hacker-green/10 text-hacker-green hover:bg-hacker-green/20 transition-all active:scale-95 glow-on-hover"
          >
            🔧 System
          </button>
        </div>
      </div>

      {/* Tool Content */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {activeTool === 'indicators' && (
          <div className="h-full overflow-y-auto">
            <MobileIndicators />
          </div>
        )}
        {activeTool === 'coin-checker' && (
          <div className="h-full overflow-y-auto">
            <MobileCoinChecker />
          </div>
        )}
      </div>
    </div>
  );
};

export default MobileTools;

