import React from 'react';
import MarketRegimeIndicatorBox from '../MarketRegimeIndicatorBox/MarketRegimeIndicatorBox.jsx';
import RLManagerIndicatorBox from '../RLManagerIndicatorBox/RLManagerIndicatorBox.jsx';

const CombinedIndicatorBox = ({ onDetailsClick }) => {
  const handleIndicatorClick = (type, data) => {
    if (onDetailsClick) {
      onDetailsClick(type, data);
    }
  };

  return (
    <div className="w-full h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="text-hacker-green font-hacker text-2xs flex-shrink-0 px-1 pt-1 text-center">
        AI MODELS
      </div>

      {/* Indicators Container */}
      <div className="flex-1 overflow-hidden w-full min-h-0 flex flex-row gap-1 p-1">
        {/* Market Regime Indicator */}
        <div className="flex-1 min-w-0 flex flex-col items-center justify-center">
          <MarketRegimeIndicatorBox onClick={(type, data) => handleIndicatorClick(type, data)} />
        </div>

        {/* RL Manager Indicator */}
        <div className="flex-1 min-w-0 flex flex-col items-center justify-center">
          <RLManagerIndicatorBox onClick={(type, data) => handleIndicatorClick(type, data)} />
        </div>
      </div>
    </div>
  );
};

export default CombinedIndicatorBox;