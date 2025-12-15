import React, { useState, useCallback, useMemo, memo } from 'react';
import { useMLStatus } from '../../hooks/useMLStatus.js';
import { useSocketEmit } from '../../hooks/useSocket.js';
import { formatPercentage, formatDuration, getStatusColor, getValueColor } from '../../utils/formatters.js';

const MLStatus = ({ onItemClick }) => {
  const [lastClickedBox, setLastClickedBox] = useState(null);
  const [previousData, setPreviousData] = useState({});
  const [animatingValues, setAnimatingValues] = useState({});
  const [animationDirection, setAnimationDirection] = useState({});
  const [displayValues, setDisplayValues] = useState({});
  const [isTransitioning, setIsTransitioning] = useState(false);
  
  // Get ML status data
  const { data: mlStatus, isLoading } = useMLStatus();
  
  // Socket emit function
  const emit = useSocketEmit();
  
  // Calculate current data
  const currentData = useMemo(() => {
    const predictions = mlStatus?.predictions || [];
    const patterns = mlStatus?.patterns || [];
    const accuracy = ((mlStatus?.accuracy || 0) * 100);
    const learningTime = mlStatus?.learningTime || 0;
    const trainingReadiness =
      mlStatus?.summary?.trainingStats?.trainingReadiness ??
      mlStatus?.summary?.trainingReadiness ??
      0;
    const readinessValue = Number(trainingReadiness) || 0;
    
    return {
      predictions: predictions.length,
      patterns: patterns.length,
      accuracy: parseFloat(accuracy.toFixed(1)),
      learningTime: learningTime,
      trainingReadiness: parseFloat(readinessValue.toFixed(1)),
    };
  }, [mlStatus]);

  // Initialize display values
  React.useEffect(() => {
    if (Object.keys(displayValues).length === 0) {
      setDisplayValues(currentData);
    }
  }, [currentData, displayValues]);

  // Stock ticker number transition animation
  React.useEffect(() => {
    const keys = ['predictions', 'patterns', 'accuracy', 'learningTime', 'trainingReadiness'];
    const newAnimatingValues = {};
    const newAnimationDirection = {};
    
    keys.forEach(key => {
      if (previousData[key] !== undefined && previousData[key] !== currentData[key]) {
        newAnimatingValues[key] = true;
        // Determine direction: up or down
        newAnimationDirection[key] = currentData[key] > previousData[key] ? 'up' : 'down';
        
        // Start transition animation
        setIsTransitioning(true);
        
        // Create ticker effect by showing intermediate values
        const startValue = previousData[key];
        const endValue = currentData[key];
        const steps = 5;
        const stepDelay = 150;
        
        for (let i = 1; i <= steps; i++) {
          setTimeout(() => {
            const intermediateValue = startValue + ((endValue - startValue) * i / steps);
            setDisplayValues(prev => ({ ...prev, [key]: Math.round(intermediateValue * 100) / 100 }));
          }, i * stepDelay);
        }
        
        // Remove animation after animation completes
        setTimeout(() => {
          setAnimatingValues(prev => ({ ...prev, [key]: false }));
          setAnimationDirection(prev => ({ ...prev, [key]: null }));
          setIsTransitioning(false);
        }, steps * stepDelay + 200);
      }
    });
    
    if (Object.keys(newAnimatingValues).length > 0) {
      setAnimatingValues(newAnimatingValues);
      setAnimationDirection(newAnimationDirection);
    }
    
    setPreviousData(currentData);
  }, [currentData, previousData]);

  // Handle ML box clicks
  const handleMLBoxClick = useCallback((boxType, boxData) => {
    setLastClickedBox(boxType);
    if (onItemClick && typeof onItemClick === 'function') {
      onItemClick(`ml-${boxType}`, boxData);
    }
  }, [onItemClick]);

  const topModels = useMemo(() => {
    return Array.isArray(mlStatus?.models) ? mlStatus.models.slice(0, 3) : [];
  }, [mlStatus]);

  const formatTimestamp = (ts) => {
    if (!ts) return 'n/a';
    try {
      const date = new Date(ts);
      return `${date.toLocaleDateString()} ${date.toLocaleTimeString()}`;
    } catch {
      return 'n/a';
    }
  };

  if (isLoading) {
    return (
      <div className="bg-black border-2 border-hacker-green rounded-lg p-3 shadow-glow">
        <div className="text-hacker-green font-hacker text-center">
          Loading ML Status...
        </div>
      </div>
    );
  }

  return (
    <div className="bg-black border-2 border-hacker-green rounded-lg p-3 shadow-glow">
      <div className="flex items-center justify-between">
        {/* Title */}
        <div className="flex items-center gap-3">
          <h3 className="text-hacker-green text-sm font-bold font-hacker glowing-text">
            🧠 ML STATUS
          </h3>
          <div className={`w-2 h-2 rounded-full ${mlStatus?.isAnalyzing ? 'bg-green-400 animate-pulse' : 'bg-gray-500'}`} />
        </div>
        
        {/* Key Metrics */}
        <div className="flex items-center gap-6">
          <div className="text-center">
            <div className="text-hacker-green text-xs font-hacker">PREDICTIONS</div>
            <div className={`text-hacker-green text-sm font-bold font-hacker ${
              animatingValues.predictions ? 'animate-ticker-up' : ''
            }`}>
              {displayValues.predictions || currentData.predictions}
            </div>
          </div>
          <div className="text-center">
            <div className="text-hacker-green text-xs font-hacker">PATTERNS</div>
            <div className={`text-hacker-green text-sm font-bold font-hacker ${
              animatingValues.patterns ? 'animate-ticker-up' : ''
            }`}>
              {displayValues.patterns || currentData.patterns}
            </div>
          </div>
          <div className="text-center">
            <div className="text-hacker-green text-xs font-hacker">ACCURACY</div>
            <div className={`text-hacker-green text-sm font-bold font-hacker ${
              animatingValues.accuracy ? 'animate-ticker-up' : ''
            }`}>
              {displayValues.accuracy || currentData.accuracy}%
            </div>
          </div>
          <div className="text-center">
            <div className="text-hacker-green text-xs font-hacker">LEARNING</div>
            <div className={`text-hacker-green text-sm font-bold font-hacker ${
              animatingValues.learningTime ? 'animate-ticker-up' : ''
            }`}>
              {displayValues.learningTime || currentData.learningTime}h
            </div>
          </div>
          <div className="text-center">
            <div className="text-hacker-green text-xs font-hacker">TRAINING READY</div>
            <div className={`text-hacker-green text-sm font-bold font-hacker ${
              animatingValues.trainingReadiness ? 'animate-ticker-up' : ''
            }`}>
              {currentData.trainingReadiness || '0.0'}%
            </div>
          </div>
        </div>
      </div>
      <div className="mt-4 border-t border-hacker-green/40 pt-3">
        <div className="text-hacker-green text-xs font-hacker mb-2">
          Model Inventory
        </div>
        {topModels.length === 0 ? (
          <div className="text-xs text-hacker-green/70 font-hacker">
            No model metadata available yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {topModels.map((model) => (
              <div
                key={model.symbol}
                className="border border-hacker-green/60 rounded p-2 text-xs text-hacker-green font-hacker box-glow"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold">{model.symbol}</span>
                  <span className="text-hacker-green/70">v{model.version || 'n/a'}</span>
                </div>
                <div>Samples: {model.samples || '—'}</div>
                <div>Loss: {model.loss !== undefined ? Number(model.loss).toFixed(4) : '—'}</div>
                <div>Last Train: {formatTimestamp(model.trained_at)}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default memo(MLStatus);