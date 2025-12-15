import React from 'react';
import MLIndicators from '../MLIndicators/MLIndicators.jsx';
import RedisFreshnessIndicators from '../RedisFreshnessIndicators/RedisFreshnessIndicators.jsx';
import PipelineStatusIndicators from '../PipelineStatusIndicators/PipelineStatusIndicators.jsx';

/**
 * Mobile Indicators Component
 * Shows ML, Redis, and Service indicators in a mobile-friendly layout
 */
const MobileIndicators = () => {
  return (
    <div className="w-full h-full flex flex-col gap-4 p-4 overflow-y-auto">
      {/* ML Indicators Section */}
      <div className="bg-black border-2 border-hacker-green rounded-xl p-4 box-glow">
        <h3 className="text-hacker-green font-hacker font-bold text-sm mb-3 flex items-center gap-2">
          <span>🧠</span>
          <span>ML Indicators</span>
        </h3>
        <div className="min-h-[80px] flex items-center justify-center">
          <MLIndicators />
        </div>
      </div>

      {/* Redis Indicators Section */}
      <div className="bg-black border-2 border-hacker-green rounded-xl p-4 box-glow">
        <h3 className="text-hacker-green font-hacker font-bold text-sm mb-3 flex items-center gap-2">
          <span>🗄️</span>
          <span>Redis Freshness</span>
        </h3>
        <div className="min-h-[80px] flex items-center justify-center">
          <RedisFreshnessIndicators />
        </div>
      </div>

      {/* Service Indicators Section */}
      <div className="bg-black border-2 border-hacker-green rounded-xl p-4 box-glow">
        <h3 className="text-hacker-green font-hacker font-bold text-sm mb-3 flex items-center gap-2">
          <span>⚙️</span>
          <span>ML Services</span>
        </h3>
        <div className="min-h-[80px] flex items-center justify-center">
          <PipelineStatusIndicators />
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 gap-3 mt-2">
        <button
          onClick={() => {
            if (navigator.vibrate) navigator.vibrate(15);
            window.dispatchEvent(new CustomEvent('ui:details', {
              detail: { type: 'services-status', data: {} }
            }));
          }}
          className="px-4 py-3 bg-hacker-green/10 border-2 border-hacker-green rounded-xl text-hacker-green font-hacker text-xs font-bold hover:bg-hacker-green/20 transition-all active:scale-95 glow-on-hover"
        >
          🔧 Services
        </button>
        <button
          onClick={() => {
            if (navigator.vibrate) navigator.vibrate(15);
            window.dispatchEvent(new CustomEvent('ui:details', {
              detail: { type: 'redis-inspector', data: {} }
            }));
          }}
          className="px-4 py-3 bg-hacker-green/10 border-2 border-hacker-green rounded-xl text-hacker-green font-hacker text-xs font-bold hover:bg-hacker-green/20 transition-all active:scale-95 glow-on-hover"
        >
          🗄️ Redis Inspector
        </button>
      </div>
    </div>
  );
};

export default MobileIndicators;

