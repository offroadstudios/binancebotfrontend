import React, { useState, useEffect } from 'react';
import TickerNumber from '../TickerNumber.jsx';
import dataStream from '../../services/dataStream.js';
import { useQuery } from '@tanstack/react-query';

/**
 * Mobile ML Status with Slider
 * Shows one metric at a time: Predictions, Patterns, Accuracy, or Learning Hours
 * Swipe left/right to navigate
 */
const MobileML = () => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [ml, setMl] = useState({ predictions: [], patterns: [], accuracy: 0, learningTime: 0 });

  const metrics = [
    { id: 'predictions', label: '🧠 PREDICTIONS', key: 'predictions', formatFn: (v) => v, color: 'text-hacker-green' },
    { id: 'patterns', label: '🔍 PATTERNS', key: 'patterns', formatFn: (v) => v, color: 'text-hacker-green' },
    { id: 'accuracy', label: '📊 ACCURACY', key: 'accuracy', formatFn: (v) => `${v.toFixed(1)}%`, color: 'text-yellow-400' },
    { id: 'learning', label: '⏱️ LEARNING HRS', key: 'learningTime', formatFn: (v) => `${Math.floor(v)}h`, color: 'text-hacker-green' },
    { id: 'readiness', label: '🎯 TRAINING READY', key: 'trainingReadiness', formatFn: (v) => `${v.toFixed(1)}%`, color: 'text-hacker-green' },
  ];

  // Fetch ML status
  const { data: mlStatusFromApi } = useQuery({
    queryKey: ['ml-status-api'],
    queryFn: async () => {
      const response = await fetch('/api/status');
      if (!response.ok) throw new Error('Failed to fetch ML status');
      const data = await response.json();
      return data.mlStatus || {};
    },
    staleTime: 5000,
    refetchInterval: 10000,
  });

  useEffect(() => {
    const unsubMl = dataStream.subscribe('ml', (ms) => {
      const accuracy = typeof ms?.accuracy === 'number' 
        ? (ms.accuracy <= 1 ? ms.accuracy * 100 : ms.accuracy) 
        : 0;
      
      setMl({
        predictions: Array.isArray(ms?.predictions) ? ms.predictions : [],
        patterns: Array.isArray(ms?.patterns) ? ms.patterns : [],
        accuracy: accuracy,
        learningTime: ms?.learningTime || ms?.learningHours || 0,
      });
    });
    
    const latest = dataStream.getLatest('ml');
    if (latest) {
      const accuracy = typeof latest?.accuracy === 'number' ? (latest.accuracy <= 1 ? latest.accuracy * 100 : latest.accuracy) : 0;
      setMl({
        predictions: Array.isArray(latest?.predictions) ? latest.predictions : [],
        patterns: Array.isArray(latest?.patterns) ? latest.patterns : [],
        accuracy: accuracy,
        learningTime: latest?.learningTime || latest?.learningHours || 0,
      });
    }
    
    return () => { try { unsubMl(); } catch {} };
  }, []);

  // Merge API data
  const mergedML = React.useMemo(() => {
    const apiPredictions = mlStatusFromApi?.predictions || [];
    const apiPatterns = mlStatusFromApi?.patterns || [];
    const apiAccuracy = mlStatusFromApi?.accuracy || 0;
    const apiLearningTime = mlStatusFromApi?.learningTime || mlStatusFromApi?.learningHours || 0;
    const readiness =
      mlStatusFromApi?.summary?.trainingStats?.trainingReadiness ??
      mlStatusFromApi?.summary?.trainingReadiness ??
      0;

    const fallbackPredictions = Array.isArray(ml.predictions)
      ? ml.predictions
      : ml.predictions && typeof ml.predictions === 'object'
        ? Object.values(ml.predictions)
        : [];
    const fallbackPatterns = Array.isArray(ml.patterns)
      ? ml.patterns
      : ml.patterns && typeof ml.patterns === 'object'
        ? Object.values(ml.patterns)
        : [];
    return {
      predictions: apiPredictions.length > 0 ? apiPredictions : fallbackPredictions,
      patterns: apiPatterns.length > 0 ? apiPatterns : fallbackPatterns,
      accuracy: apiAccuracy > 0 ? (apiAccuracy <= 1 ? apiAccuracy * 100 : apiAccuracy) : ml.accuracy,
      learningTime: apiLearningTime > 0 ? apiLearningTime : ml.learningTime,
      trainingReadiness: Number(readiness || 0).toFixed(1),
    };
  }, [ml, mlStatusFromApi]);

  const currentMetric = metrics[currentIndex];
  const currentValue = (() => {
    switch (currentMetric.key) {
      case 'predictions':
        return mergedML.predictions.length;
      case 'patterns':
        return mergedML.patterns.length;
      case 'accuracy':
        return mergedML.accuracy;
      case 'trainingReadiness':
        return Number(mergedML.trainingReadiness || 0);
      default:
        return mergedML.learningTime;
    }
  })();
  const displayColor = currentMetric.color;

  // Swipe handlers - Enhanced
  const [touchStart, setTouchStart] = useState(null);
  const [touchEnd, setTouchEnd] = useState(null);
  const [swiping, setSwiping] = useState(false);
  const minSwipeDistance = 30;

  const onTouchStart = (e) => {
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientX);
    setSwiping(true);
  };

  const onTouchMove = (e) => {
    if (touchStart !== null) {
      setTouchEnd(e.targetTouches[0].clientX);
    }
  };

  const onTouchEnd = () => {
    if (!touchStart || !touchEnd) {
      setSwiping(false);
      return;
    }
    const distance = touchStart - touchEnd;
    if (distance > minSwipeDistance) {
      setCurrentIndex((prev) => (prev + 1) % metrics.length);
    } else if (distance < -minSwipeDistance) {
      setCurrentIndex((prev) => (prev - 1 + metrics.length) % metrics.length);
    }
    setSwiping(false);
    setTouchStart(null);
    setTouchEnd(null);
  };

  const goToMetric = (index) => {
    setCurrentIndex(index);
  };

  const handleMetricClick = () => {
    const detailType = currentMetric.id === 'predictions' ? 'ml-predictions-request' :
                      currentMetric.id === 'patterns' ? 'ml-patterns-request' :
                      currentMetric.id === 'accuracy' ? 'ml-accuracy-request' :
                      'ml-learning-details';
    
    window.dispatchEvent(new CustomEvent('ui:details', {
      detail: {
        type: detailType,
        data: { snapshot: mergedML }
      }
    }));
  };

  return (
    <div className="w-full h-full flex flex-col overflow-hidden">
      <div 
        className={`flex-1 flex items-center justify-center relative overflow-hidden select-none cursor-grab active:cursor-grabbing transition-transform duration-150 ${swiping ? 'scale-98 opacity-90' : ''}`}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onClick={handleMetricClick}
        style={{ touchAction: 'pan-x pan-y' }}
      >
        <div className="w-full text-center px-2">
          <div className={`${displayColor} font-hacker text-base md:text-lg mb-4 md:mb-6 font-bold tracking-wider`}>
            {currentMetric.label}
          </div>
          <div className="w-full flex items-center justify-center overflow-visible px-2">
            <div className="w-full max-w-full overflow-visible">
              <TickerNumber 
              value={currentValue} 
              formatFn={currentMetric.formatFn}
              className={`font-hacker font-bold edgy-numbers ${displayColor} glowing-text w-full text-center`}
              color={displayColor}
              style={{ fontSize: 'clamp(2.5rem, 12vw, 6rem)' }}
            />
            </div>
          </div>
          {/* Tap hint */}
          <div className="mt-4 text-hacker-green/50 font-hacker text-xs">
            Tap for details →
          </div>
        </div>
      </div>
      <div className="flex-shrink-0 flex justify-center items-center gap-3 py-4">
        {metrics.map((metric, index) => (
          <button
            key={metric.id}
            onClick={() => goToMetric(index)}
            className={`
              transition-all duration-300 flex items-center gap-2
              ${currentIndex === index
                ? 'w-8 h-2 bg-hacker-green rounded-full shadow-lg shadow-hacker-green/60'
                : 'w-2 h-2 bg-hacker-green/40 rounded-full hover:bg-hacker-green/60 hover:scale-110'
              }
            `}
            title={metric.label}
          />
        ))}
      </div>
      
      <div className="flex-shrink-0 text-center pb-2">
        <p className="text-hacker-green/50 font-hacker text-xs">
          ← Swipe to navigate →
        </p>
      </div>
    </div>
  );
};

export default MobileML;

