import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../ui/dialog';
import { Clock, TrendingUp, TrendingDown, Minus, AlertTriangle, CheckCircle } from 'lucide-react';

const MarketRegimeIndicator = () => {
  const [regimeData, setRegimeData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isStale, setIsStale] = useState(false);

  useEffect(() => {
    // Initial fetch
    fetchRegimeData();

    // Set up polling every 60 seconds
    const interval = setInterval(fetchRegimeData, 60000);

    // Listen for WebSocket updates
    const handleRegimeUpdate = (data) => {
      setRegimeData(data);
      setIsStale(false);
      setError(null);
    };

    if (window.socket) {
      window.socket.on('marketRegimeUpdate', handleRegimeUpdate);
    }

    return () => {
      clearInterval(interval);
      if (window.socket) {
        window.socket.off('marketRegimeUpdate', handleRegimeUpdate);
      }
    };
  }, []);

  const fetchRegimeData = async () => {
    try {
      const response = await fetch('/api/market-regime/state');
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      const data = await response.json();

      if (data.success) {
        setRegimeData(data.data);
        setIsStale(data.freshness && !data.freshness.isFresh);
        setError(null);
      } else {
        throw new Error(data.message || 'Failed to fetch regime data');
      }
    } catch (err) {
      setError(err.message);
      setIsStale(true);
    } finally {
      setIsLoading(false);
    }
  };

  const getRegimeIcon = (regime) => {
    switch (regime?.toUpperCase()) {
      case 'TREND':
        return <TrendingUp className="w-4 h-4" />;
      case 'RANGE':
        return <Minus className="w-4 h-4" />;
      case 'CHOP':
        return <AlertTriangle className="w-4 h-4" />;
      case 'VOLATILITY_EXPLOSION':
        return <TrendingUp className="w-4 h-4 text-red-500" />;
      case 'RISK_OFF':
        return <TrendingDown className="w-4 h-4 text-red-600" />;
      default:
        return <Minus className="w-4 h-4" />;
    }
  };

  const getRegimeColor = (regime) => {
    switch (regime?.toUpperCase()) {
      case 'TREND':
        return 'bg-green-500 hover:bg-green-600';
      case 'RANGE':
        return 'bg-blue-500 hover:bg-blue-600';
      case 'CHOP':
        return 'bg-yellow-500 hover:bg-yellow-600';
      case 'VOLATILITY_EXPLOSION':
        return 'bg-red-500 hover:bg-red-600';
      case 'RISK_OFF':
        return 'bg-red-600 hover:bg-red-700';
      default:
        return 'bg-gray-500 hover:bg-gray-600';
    }
  };

  const getRegimeTextColor = (regime) => {
    switch (regime?.toUpperCase()) {
      case 'TREND':
        return 'text-green-600';
      case 'RANGE':
        return 'text-blue-600';
      case 'CHOP':
        return 'text-yellow-600';
      case 'VOLATILITY_EXPLOSION':
        return 'text-red-600';
      case 'RISK_OFF':
        return 'text-red-700';
      default:
        return 'text-gray-600';
    }
  };

  if (isLoading) {
    return (
      <Card className="w-full">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Clock className="w-4 h-4" />
            Market Regime
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse">
            <div className="h-6 bg-gray-200 rounded w-24 mb-2"></div>
            <div className="h-4 bg-gray-200 rounded w-16"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error && !regimeData) {
    return (
      <Card className="w-full border-red-200">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2 text-red-600">
            <AlertTriangle className="w-4 h-4" />
            Market Regime
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-red-600 text-sm">
            Failed to load regime data
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchRegimeData}
            className="mt-2"
          >
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const regime = regimeData?.regime || 'UNKNOWN';
  const confidence = regimeData?.confidence || 0;
  const ageMinutes = regimeData ? Math.round((Date.now() - regimeData.computed_at) / 60000) : 0;

  return (
    <Card className="w-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          {getRegimeIcon(regime)}
          Market Regime
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between mb-2">
          <Badge
            className={`${getRegimeColor(regime)} text-white`}
            variant="secondary"
          >
            {regime.replace('_', ' ')}
          </Badge>
          <div className="flex items-center gap-1 text-xs text-gray-500">
            <Clock className="w-3 h-3" />
            {ageMinutes}m ago
          </div>
        </div>

        <div className="text-sm">
          <div className="flex items-center justify-between">
            <span className="text-gray-600">Confidence:</span>
            <span className={`font-medium ${getRegimeTextColor(regime)}`}>
              {(confidence * 100).toFixed(0)}%
            </span>
          </div>

          {isStale && (
            <div className="flex items-center gap-1 mt-1 text-xs text-orange-600">
              <AlertTriangle className="w-3 h-3" />
              Data may be stale
            </div>
          )}
        </div>

        {/* Detailed View Dialog */}
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline" size="sm" className="w-full mt-3">
              View Details
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {getRegimeIcon(regime)}
                Market Regime Details
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-sm text-gray-600">Current Regime</div>
                  <div className={`text-lg font-bold ${getRegimeTextColor(regime)}`}>
                    {regime.replace('_', ' ')}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-gray-600">Confidence</div>
                  <div className={`text-lg font-bold ${getRegimeTextColor(regime)}`}>
                    {(confidence * 100).toFixed(1)}%
                  </div>
                </div>
              </div>

              <div>
                <div className="text-sm text-gray-600 mb-2">Regime Features</div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>Volatility (1h): {(regimeData?.features?.vol_1h_normalized * 100 || 0).toFixed(1)}%</div>
                  <div>Trend Strength: {(regimeData?.features?.trend_strength * 100 || 0).toFixed(1)}%</div>
                  <div>Market Breadth: {(regimeData?.features?.market_breadth * 100 || 0).toFixed(1)}%</div>
                  <div>Funding Bias: {(regimeData?.features?.funding_bias * 100 || 0).toFixed(1)}%</div>
                </div>
              </div>

              <div className="pt-2 border-t">
                <div className="flex items-center justify-between text-xs text-gray-500">
                  <span>Last updated: {new Date(regimeData?.computed_at).toLocaleString()}</span>
                  <span className="flex items-center gap-1">
                    {isStale ? <AlertTriangle className="w-3 h-3 text-orange-500" /> : <CheckCircle className="w-3 h-3 text-green-500" />}
                    {ageMinutes}m ago
                  </span>
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

export default MarketRegimeIndicator;