import React, { useState, useCallback, useMemo, memo } from 'react';
import { useMarketData, useStorageStats } from '../../hooks/useMarketData.js';
import { useSocketEmit } from '../../hooks/useSocket.js';
import { useQuery } from '@tanstack/react-query';
import { getValueColor } from '../../utils/formatters.js';

const MarketAnalysis = ({ onItemClick }) => {
  const [lastClickedBox, setLastClickedBox] = useState(null);
  const [previousData, setPreviousData] = useState({});
  const [animatingValues, setAnimatingValues] = useState({});
  const [animationDirection, setAnimationDirection] = useState({});
  const [displayValues, setDisplayValues] = useState({});
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [selectedNetwork, setSelectedNetwork] = useState('mainnet');
  const [isSwitching, setIsSwitching] = useState(false);
  
  // Get market data
  const { data: marketData, isLoading } = useMarketData();
  
  // Get storage statistics
  const { data: storageStats } = useStorageStats();
  
  // Get ML status for analyzed data count
  const { data: mlStatus } = useQuery({
    queryKey: ['ml-status'],
    queryFn: async () => {
      const response = await fetch('/api/status');
      if (!response.ok) throw new Error('Failed to fetch ML status');
      const data = await response.json();
      return data.mlStatus;
    },
    staleTime: 10000,
    refetchInterval: 30000,
  });
  
  // Get current network mode from backend
  const { data: networkMode } = useQuery({
    queryKey: ['network-mode'],
    queryFn: async () => {
      const response = await fetch('/api/mode');
      if (!response.ok) throw new Error('Failed to fetch network mode');
      const data = await response.json();
      // Handle both object and string responses
      const mode = data.mode;
      return typeof mode === 'string' ? mode : (mode?.mode || 'mainnet');
    },
    staleTime: 5000,
    refetchInterval: 10000,
  });
  
  // Sync selectedNetwork with backend mode
  React.useEffect(() => {
    if (networkMode && typeof networkMode === 'string') {
      const backendMode = networkMode.toLowerCase();
      if (backendMode === 'testnet' || backendMode === 'mainnet') {
        setSelectedNetwork(backendMode);
      }
    }
  }, [networkMode]);
  
  // Socket emit function
  const emit = useSocketEmit();
  
  // Calculate current data
  const currentData = useMemo(() => {
    const trendAnalysis = marketData?.trends || [];
    const volatility = marketData?.volatility || 0;
    const marketStrength = marketData?.strength || 0;
    
    // Use ML monitored symbols if available, otherwise fall back to real-time data
    const monitoredSymbols = marketData?.mlMonitoredSymbols?.length > 0 ? 
      marketData.mlMonitoredSymbols : (marketData?.monitoredSymbols || []);
    
    // Use ML predictions for top risers/fallers if available
    const mlPredictions = marketData?.mlPredictions || [];
    const topRisers = marketData?.topRisers?.length > 0 ? 
      marketData.topRisers : convertMLPredictionsToRisers(mlPredictions);
    const topFallers = marketData?.topFallers?.length > 0 ? 
      marketData.topFallers : convertMLPredictionsToFallers(mlPredictions);
      
    const volumeSpikes = marketData?.volumeSpikes || [];
    const hotOpportunities = marketData?.hotOpportunities || [];
    const bullishVolumeSpikes = marketData?.bullishVolumeSpikes || [];
    const bearishVolumeSpikes = marketData?.bearishVolumeSpikes || [];

    return {
      trends: trendAnalysis.length,
      volatility: parseFloat(volatility.toFixed(1)),
      strength: parseFloat(marketStrength.toFixed(1)),
      monitoredSymbols: monitoredSymbols.length,
      topRisers: topRisers.length,
      topFallers: topFallers.length,
      volumeSpikes: volumeSpikes.length,
      hotOpportunities: hotOpportunities.length,
      bullishVolumeSpikes: bullishVolumeSpikes.length,
      bearishVolumeSpikes: bearishVolumeSpikes.length
    };
  }, [marketData]);
  
  // Calculate data statistics
  const dataStats = useMemo(() => {
    const dataStored = storageStats?.ingestion?.totalIngested || 0;
    const dataAnalyzed = storageStats?.ingestion?.totalProcessed || 0;
    const mlDataPoints = mlStatus?.dataPoints || 0;
    const totalAnalyzed = dataAnalyzed + mlDataPoints;
    
    // Calculate progress percentage (assuming max is 1M for display)
    const maxDisplay = 1000000;
    const storedProgress = Math.min(100, (dataStored / maxDisplay) * 100);
    const analyzedProgress = Math.min(100, (totalAnalyzed / maxDisplay) * 100);
    
    return {
      dataStored,
      dataAnalyzed: totalAnalyzed,
      storedProgress,
      analyzedProgress
    };
  }, [storageStats, mlStatus]);

  // Helper methods to convert ML predictions to risers/fallers format
  const convertMLPredictionsToRisers = (mlPredictions) => {
    return mlPredictions
      .filter(pred => pred.direction === 'up' || pred.confidence > 0.6)
      .map(pred => ({
        symbol: pred.symbol,
        priceChange: pred.confidence || 0.5,
        price: pred.currentPrice || 0,
        volume: pred.volume || 0
      }))
      .slice(0, 5);
  };

  const convertMLPredictionsToFallers = (mlPredictions) => {
    return mlPredictions
      .filter(pred => pred.direction === 'down' || pred.confidence < -0.6)
      .map(pred => ({
        symbol: pred.symbol,
        priceChange: -(pred.confidence || 0.5),
        price: pred.currentPrice || 0,
        volume: pred.volume || 0
      }))
      .slice(0, 5);
  };

  // Initialize display values
  React.useEffect(() => {
    if (Object.keys(displayValues).length === 0) {
      setDisplayValues(currentData);
    }
  }, [currentData, displayValues]);

  // Stock ticker number transition animation
  React.useEffect(() => {
    const keys = ['trends', 'volatility', 'strength', 'monitoredSymbols', 'topRisers', 'topFallers', 'volumeSpikes', 'hotOpportunities', 'bullishVolumeSpikes', 'bearishVolumeSpikes'];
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
  
  // Handle network switching
  const handleNetworkSwitch = useCallback(async (network) => {
    if (network === selectedNetwork || isSwitching) return;
    
    setIsSwitching(true);
    
    try {
      if (network === 'testnet') {
        await fetch('/api/switch-testnet', { method: 'POST' });
      } else {
        await fetch('/api/switch-mainnet', { method: 'POST' });
      }
      
      setSelectedNetwork(network);
      // Request fresh status after network change
      emit('getStatus');
    } catch (error) {
      console.error('Network switch failed:', error);
    } finally {
      setTimeout(() => setIsSwitching(false), 250);
    }
  }, [selectedNetwork, isSwitching, emit]);

  // Handle market box clicks
  const handleMarketBoxClick = useCallback((boxType, boxData) => {
    setLastClickedBox(boxType);
    if (onItemClick && typeof onItemClick === 'function') {
      onItemClick(`market-${boxType}`, boxData);
    }
  }, [onItemClick]);

  if (isLoading) {
    return (
      <div className="bg-black border-2 border-hacker-green rounded-lg p-3 shadow-glow">
        <div className="text-hacker-green font-hacker text-center">
          Loading Market Data...
        </div>
      </div>
    );
  }

  return (
    <div className="bg-black border-2 border-hacker-green rounded-lg p-3 shadow-glow">
      <div className="flex items-center justify-between mb-3">
        {/* Title */}
        <div className="flex items-center gap-3">
          <h3 className="text-hacker-green text-sm font-bold font-hacker glowing-text">
            📊 MARKET ANALYSIS
          </h3>
          <div className={`w-2 h-2 rounded-full ${
            marketData?.totalSymbols > 0 ? 'bg-green-400 animate-pulse' : 'bg-gray-500'
          }`} />
        </div>
        
        {/* Network Switch */}
        <div className="flex items-center gap-2">
          <div className="flex border border-hacker-green rounded overflow-hidden">
            <button
              onClick={() => handleNetworkSwitch('mainnet')}
              disabled={isSwitching}
              className={`px-2 py-1 text-xs font-hacker transition-all duration-200 ${
                selectedNetwork === 'mainnet'
                  ? 'bg-hacker-green text-black'
                  : 'bg-transparent text-hacker-green hover:bg-hacker-green hover:text-black'
              } ${isSwitching ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              MAINNET
            </button>
            <button
              onClick={() => handleNetworkSwitch('testnet')}
              disabled={isSwitching}
              className={`px-2 py-1 text-xs font-hacker transition-all duration-200 ${
                selectedNetwork === 'testnet'
                  ? 'bg-hacker-green text-black'
                  : 'bg-transparent text-hacker-green hover:bg-hacker-green hover:text-black'
              } ${isSwitching ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              TESTNET
            </button>
          </div>
        </div>
        
        {/* Key Metrics */}
        <div className="flex items-center gap-6">
          <div className="text-center">
            <div className="text-hacker-green text-xs font-hacker">TRENDS</div>
            <div className={`text-hacker-green text-sm font-bold font-hacker ${
              animatingValues.trends ? 'animate-ticker-up' : ''
            }`}>
              {displayValues.trends || currentData.trends}
            </div>
          </div>
          <div className="text-center">
            <div className="text-hacker-green text-xs font-hacker">VOLATILITY</div>
            <div className={`text-hacker-green text-sm font-bold font-hacker ${
              animatingValues.volatility ? 'animate-ticker-up' : ''
            }`}>
              {displayValues.volatility || currentData.volatility}%
            </div>
          </div>
          <div className="text-center">
            <div className="text-hacker-green text-xs font-hacker">STRENGTH</div>
            <div className={`text-hacker-green text-sm font-bold font-hacker ${
              animatingValues.strength ? 'animate-ticker-up' : ''
            }`}>
              {displayValues.strength || currentData.strength}%
            </div>
          </div>
        </div>
      </div>
      
      {/* Data Statistics Progress Box */}
      <div className="mt-3 p-3 border border-hacker-green rounded bg-black/50">
        <h4 className="text-hacker-green text-xs font-bold font-hacker mb-2">📈 DATA STATISTICS</h4>
        <div className="space-y-3">
          {/* Data Stored */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-hacker-green text-xs font-hacker">DATA STORED</span>
              <span className="text-hacker-green text-xs font-bold font-hacker">
                {dataStats.dataStored.toLocaleString()}
              </span>
            </div>
            <div className="w-full bg-gray-800 rounded-full h-2">
              <div 
                className="bg-hacker-green h-2 rounded-full transition-all duration-300"
                style={{ width: `${dataStats.storedProgress}%` }}
              />
            </div>
          </div>
          
          {/* Data Analyzed */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-hacker-green text-xs font-hacker">DATA ANALYZED</span>
              <span className="text-hacker-green text-xs font-bold font-hacker">
                {dataStats.dataAnalyzed.toLocaleString()}
              </span>
            </div>
            <div className="w-full bg-gray-800 rounded-full h-2">
              <div 
                className="bg-green-400 h-2 rounded-full transition-all duration-300"
                style={{ width: `${dataStats.analyzedProgress}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default memo(MarketAnalysis);