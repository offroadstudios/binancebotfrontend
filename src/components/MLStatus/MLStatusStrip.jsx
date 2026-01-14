import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import dataStream from '../../services/dataStream.js';
import TickerNumber from '../TickerNumber.jsx';
import RedisFreshnessIndicators from '../RedisFreshnessIndicators/RedisFreshnessIndicators.jsx';
import PipelineStatusIndicators from '../PipelineStatusIndicators/PipelineStatusIndicators.jsx';
import WebSocketStatus from '../WebSocketStatus/WebSocketStatus.jsx';
import SystemResources from '../SystemResources/SystemResources.jsx';
import { TradingStrategyBox } from '../RealTimeStatistics/RealTimeStatistics.jsx';
import CombinedIndicatorBox from '../CombinedIndicatorBox/CombinedIndicatorBox.jsx';

const MLStatusStrip = () => {
  const [ml, setMl] = useState({ predictions: [], patterns: [], accuracy: 0, learningTime: 0, trainingProgress: 0, isTraining: false });

  // Fetch ML status periodically from API
  // Note: ML status is typically not network-specific, but we include network for consistency
  const { data: mlStatusFromApi } = useQuery({
    queryKey: ['ml-status-api'],
    queryFn: async () => {
      const response = await fetch('/api/status');
      if (!response.ok) throw new Error('Failed to fetch ML status');
      const data = await response.json();
      return data.mlStatus || {};
    },
    staleTime: 5000,
    refetchInterval: 10000, // Update every 10 seconds
  });

  // Fetch training progress from statistics API
  const { data: trainingData } = useQuery({
    queryKey: ['ml-training-progress'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/statistics');
        if (!response.ok) throw new Error('Failed to fetch training data');
        const data = await response.json();
        return {
          trainingReadiness: data.training?.trainingReadiness || 0,
          isTraining: data.training?.isTraining || false,
          dataPointsProgress: data.training?.dataPointsProgress || 0,
          symbolsProgress: data.training?.symbolsProgress || 0,
          learningTimeProgress: data.training?.learningTimeProgress || 0,
          predictionsProgress: data.training?.predictionsProgress || 0
        };
      } catch (error) {
        return { trainingReadiness: 0, isTraining: false };
      }
    },
    staleTime: 5000,
    refetchInterval: 10000, // Update every 10 seconds
  });

  // Fetch validated opportunity (the one that should be bought) - reduced polling frequency
  const { data: validatedOpportunity } = useQuery({
    queryKey: ['ml-validated-opportunity'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/ml/opportunity/validated');
        if (!response.ok) throw new Error('Failed to fetch validated opportunity');
        const data = await response.json();
        console.log('[MLStatusStrip] Validated opportunity loaded:', data.opportunity?.symbol, 'Score:', data.opportunity?.score);
        return data.opportunity || null;
      } catch (error) {
        console.error('Error fetching validated opportunity:', error);
        return null;
      }
    },
    staleTime: 2500,
    refetchInterval: 5000, // Reduced from 2s to 5s for better performance
  });

  useEffect(() => {
    let prevState = { predictions: [], patterns: [], accuracy: 0, learningTime: 0, trainingProgress: 0, isTraining: false };
    
    const unsubMl = dataStream.subscribe('ml', (ms) => {
      // Accuracy should already be 0-100, but handle both formats
      const accuracy = typeof ms?.accuracy === 'number' 
        ? (ms.accuracy <= 1 ? ms.accuracy * 100 : ms.accuracy) 
        : (prevState?.accuracy || 0);
      
      // Always update with incoming data if it has values, otherwise keep previous
      const newState = {
        predictions: Array.isArray(ms?.predictions) && ms.predictions.length > 0 
          ? ms.predictions 
          : (Array.isArray(prevState?.predictions) && prevState.predictions.length > 0 ? prevState.predictions : []),
        patterns: Array.isArray(ms?.patterns) && ms.patterns.length > 0 
          ? ms.patterns 
          : (Array.isArray(prevState?.patterns) && prevState.patterns.length > 0 ? prevState.patterns : []),
        accuracy: accuracy || prevState?.accuracy || 0,
        learningTime: ms?.learningTime || ms?.learningHours || prevState?.learningTime || 0,
        trainingProgress: ms?.trainingProgress || ms?.trainingReadiness || prevState?.trainingProgress || 0,
        isTraining: ms?.isTraining || ms?.modelTrainer?.isTraining || prevState?.isTraining || false
      };
      prevState = newState;
      setMl(newState);
    });
    // Get latest ML data on mount
    const latest = dataStream.getLatest('ml');
    if (latest) {
      const accuracy = typeof latest?.accuracy === 'number' ? (latest.accuracy <= 1 ? latest.accuracy * 100 : latest.accuracy) : 0;
      setMl({
        predictions: Array.isArray(latest?.predictions) ? latest.predictions : [],
        patterns: Array.isArray(latest?.patterns) ? latest.patterns : [],
        accuracy: accuracy,
        learningTime: latest?.learningTime || latest?.learningHours || 0,
        trainingProgress: latest?.trainingProgress || latest?.trainingReadiness || 0,
        isTraining: latest?.isTraining || latest?.modelTrainer?.isTraining || false
      });
    }
    return () => { try { unsubMl(); } catch {} };
  }, []);

  // Merge API data with stream data (prioritize API for accuracy)
  const mergedML = useMemo(() => {
    const apiPredictions = Array.isArray(mlStatusFromApi?.predictions)
      ? mlStatusFromApi.predictions
      : mlStatusFromApi?.predictions && typeof mlStatusFromApi.predictions === 'object'
        ? Object.values(mlStatusFromApi.predictions)
        : [];
    const apiPatterns = Array.isArray(mlStatusFromApi?.patterns)
      ? mlStatusFromApi.patterns
      : mlStatusFromApi?.patterns && typeof mlStatusFromApi.patterns === 'object'
        ? Object.values(mlStatusFromApi.patterns)
        : [];
    const apiAccuracy = mlStatusFromApi?.accuracy || 0;
    const apiLearningTime = mlStatusFromApi?.learningTime || mlStatusFromApi?.learningHours || 0;
    const apiIsTraining = mlStatusFromApi?.modelTrainer?.isTraining || mlStatusFromApi?.isTraining || false;

    // Get training progress from statistics API or ML status
    const trainingProgress = trainingData?.trainingReadiness || 
                            mlStatusFromApi?.trainingReadiness || 
                            ml.trainingProgress || 0;
    const isTraining = trainingData?.isTraining || apiIsTraining || ml.isTraining || false;

    const readiness =
      mlStatusFromApi?.summary?.trainingStats?.trainingReadiness ??
      mlStatusFromApi?.summary?.trainingReadiness ??
      0;
    return {
      predictions: apiPredictions.length > 0 ? apiPredictions : ml.predictions,
      patterns: apiPatterns.length > 0 ? apiPatterns : ml.patterns,
      accuracy: apiAccuracy > 0 ? (apiAccuracy <= 1 ? apiAccuracy * 100 : apiAccuracy) : ml.accuracy,
      learningTime: apiLearningTime > 0 ? apiLearningTime : ml.learningTime,
      trainingProgress: trainingProgress,
      isTraining: isTraining,
      trainingReadiness: Number(readiness).toFixed(1),
      topPredictions: apiPredictions.slice(0, 5), // Top 5 for details
      actionableSignals: apiPredictions.filter(p => p.confidence > 0.6).slice(0, 5) // High confidence signals
    };
  }, [ml, mlStatusFromApi, trainingData]);

  const counts = useMemo(() => ({
    predictions: Array.isArray(mergedML.predictions) ? mergedML.predictions.length : 0,
    patterns: Array.isArray(mergedML.patterns) ? mergedML.patterns.length : 0,
    accuracy: Number(mergedML.accuracy || 0).toFixed(1),
    learningTime: Number(mergedML.learningTime || 0).toFixed(0),
    trainingProgress: Number(mergedML.trainingProgress || 0),
    isTraining: mergedML.isTraining || false,
    trainingReadiness: mergedML.trainingReadiness || '0.0'
  }), [mergedML]);

  const emitDetails = useCallback((type) => {
    window.dispatchEvent(new CustomEvent('ui:details', { detail: { type, snapshot: mergedML } }));
  }, [mergedML]);
  
  const emitStrategyDetails = useCallback((type, data) => {
    window.dispatchEvent(new CustomEvent('ui:details', { detail: { type, data } }));
  }, []);

  return (
    <div className="w-full h-full flex flex-col overflow-hidden">
      <div className="flex items-center justify-between mb-0.5 flex-shrink-0">
        <h3 className="text-hacker-green font-hacker font-bold text-2xs">🧠 ML OVERVIEW</h3>
      </div>
      <div className="flex-1 min-h-0 flex flex-row gap-2 overflow-hidden">
        {/* Trading Strategy controls moved into ML overview strip */}
        <div className="border border-hacker-green rounded bg-black flex flex-col box-glow cursor-pointer select-none overflow-hidden flex-1 min-w-0">
          <TradingStrategyBox onDetailsClick={emitStrategyDetails} />
        </div>
        <div className="border border-hacker-green rounded bg-black flex flex-col box-glow cursor-pointer select-none overflow-hidden flex-1 min-w-0">
          <div className="text-hacker-green font-hacker text-2xs flex-shrink-0 px-1 pt-1 text-center">SYSTEM</div>
          <div className="flex-1 overflow-hidden w-full min-h-0">
            <SystemResources />
          </div>
        </div>
        <div className="border border-hacker-green rounded bg-black flex flex-col box-glow cursor-pointer select-none overflow-hidden flex-1 min-w-0">
          <div className="text-hacker-green font-hacker text-2xs flex-shrink-0 px-1 pt-1 text-center">WEBSOCKETS</div>
          <div className="flex-1 overflow-hidden w-full min-h-0">
            <WebSocketStatus />
          </div>
        </div>
        <div className="border border-hacker-green rounded bg-black flex flex-col box-glow cursor-pointer select-none overflow-hidden flex-1 min-w-0">
          <div className="text-hacker-green font-hacker text-2xs flex-shrink-0 px-1 pt-1 text-center">REDIS</div>
          <div className="flex-1 overflow-hidden w-full min-h-0">
            <RedisFreshnessIndicators />
          </div>
        </div>
        <div className="border border-hacker-green rounded bg-black flex flex-col box-glow cursor-pointer select-none overflow-hidden flex-1 min-w-0">
          <div className="text-hacker-green font-hacker text-2xs flex-shrink-0 px-1 pt-1 text-center">ML SERVICES</div>
          <div className="flex-1 overflow-hidden w-full min-h-0">
            <PipelineStatusIndicators />
          </div>
        </div>
        <div className="border border-hacker-green rounded bg-black flex flex-col box-glow cursor-pointer select-none overflow-hidden flex-1 min-w-0">
          <CombinedIndicatorBox onDetailsClick={emitDetails} />
        </div>
      </div>
    </div>
  );
};

// Wrap component with React.memo to prevent unnecessary re-renders
export default React.memo(MLStatusStrip);


