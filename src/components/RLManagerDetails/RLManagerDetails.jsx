import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../ui/dialog';
import { Brain, TrendingUp, TrendingDown, Target, Clock, AlertTriangle } from 'lucide-react';

const RLManagerDetails = ({ symbol }) => {
  const [telemetry, setTelemetry] = useState(null);
  const [actions, setActions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (symbol) {
      fetchRlData();
    }

    // Set up polling every 10 seconds for active positions
    const interval = setInterval(() => {
      if (symbol) {
        fetchRlData();
      }
    }, 10000);

    return () => clearInterval(interval);
  }, [symbol]);

  const fetchRlData = async () => {
    if (!symbol) return;

    try {
      // Fetch telemetry
      const telemetryResponse = await fetch(`/api/rl/telemetry/${encodeURIComponent(symbol)}`);
      let telemetryData = null;
      if (telemetryResponse.ok) {
        const telemetryResult = await telemetryResponse.json();
        if (telemetryResult.success && telemetryResult.data) {
          telemetryData = telemetryResult.data;
        }
      }

      // Fetch recent actions
      const actionsResponse = await fetch(`/api/rl/decisions/${encodeURIComponent(symbol)}`);
      let actionsData = [];
      if (actionsResponse.ok) {
        const actionsResult = await actionsResponse.json();
        if (actionsResult.success && actionsResult.data) {
          actionsData = actionsResult.data;
        }
      }

      setTelemetry(telemetryData);
      setActions(actionsData);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const getActionIcon = (actionType) => {
    switch (actionType) {
      case 'SCALE_IN':
        return <TrendingUp className="w-4 h-4 text-green-600" />;
      case 'TAKE_PARTIAL':
        return <Target className="w-4 h-4 text-blue-600" />;
      case 'TRAIL_SL':
        return <TrendingDown className="w-4 h-4 text-orange-600" />;
      case 'TIGHTEN_TP':
        return <Target className="w-4 h-4 text-purple-600" />;
      case 'KILL_TRADE':
        return <AlertTriangle className="w-4 h-4 text-red-600" />;
      default:
        return <Brain className="w-4 h-4" />;
    }
  };

  const getActionColor = (actionType) => {
    switch (actionType) {
      case 'SCALE_IN':
        return 'text-green-600';
      case 'TAKE_PARTIAL':
        return 'text-blue-600';
      case 'TRAIL_SL':
        return 'text-orange-600';
      case 'TIGHTEN_TP':
        return 'text-purple-600';
      case 'KILL_TRADE':
        return 'text-red-600';
      default:
        return 'text-gray-600';
    }
  };

  if (!symbol) {
    return (
      <Card className="w-full">
        <CardContent className="p-4">
          <div className="text-center text-gray-500">
            Select a position to view RL details
          </div>
        </CardContent>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Brain className="w-4 h-4" />
            RL Manager - {symbol}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-2">
            <div className="h-4 bg-gray-200 rounded w-32"></div>
            <div className="h-4 bg-gray-200 rounded w-24"></div>
            <div className="h-4 bg-gray-200 rounded w-28"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="w-full border-red-200">
        <CardHeader>
          <CardTitle className="text-sm font-medium flex items-center gap-2 text-red-600">
            <Brain className="w-4 h-4" />
            RL Manager - {symbol}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-red-600 text-sm">
            Failed to load RL data: {error}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchRlData}
            className="mt-2"
          >
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const isReadyForRl = telemetry?.ready_for_rl;
  const pnlPct = telemetry?.pnl_pct || 0;
  const timeInTrade = Math.round((telemetry?.time_in_trade_sec || 0) / 60); // minutes

  return (
    <Card className="w-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Brain className="w-4 h-4" />
          RL Manager - {symbol}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Status Overview */}
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <div className="text-xs text-gray-600">RL Status</div>
            <Badge
              className={isReadyForRl ? 'bg-green-500 hover:bg-green-600' : 'bg-yellow-500 hover:bg-yellow-600'}
              variant="secondary"
            >
              {isReadyForRl ? 'Active' : 'Waiting'}
            </Badge>
          </div>

          <div>
            <div className="text-xs text-gray-600">Time in Trade</div>
            <div className="text-sm font-medium">{timeInTrade}m</div>
          </div>
        </div>

        {/* Performance Metrics */}
        <div className="space-y-2 mb-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-600">P&L:</span>
            <span className={`font-medium ${pnlPct >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {pnlPct >= 0 ? '+' : ''}{pnlPct.toFixed(2)}%
            </span>
          </div>

          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-600">Actions Taken:</span>
            <span className="font-medium">{telemetry?.action_count || 0}</span>
          </div>

          {telemetry?.blocked_actions_count > 0 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600">Actions Blocked:</span>
              <span className="font-medium text-orange-600">{telemetry.blocked_actions_count}</span>
            </div>
          )}

          {telemetry?.scaled_in_amount > 0 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600">Scaled In:</span>
              <span className="font-medium text-green-600">${telemetry.scaled_in_amount.toFixed(2)}</span>
            </div>
          )}

          {telemetry?.partial_profits_taken > 0 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600">Partial Profits:</span>
              <span className="font-medium text-blue-600">{telemetry.partial_profits_taken}%</span>
            </div>
          )}
        </div>

        {/* Recent Actions */}
        {actions.length > 0 && (
          <div className="mb-4">
            <div className="text-xs text-gray-600 mb-2">Recent Actions</div>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {actions.slice(0, 5).map((action, index) => (
                <div key={index} className="flex items-center justify-between text-xs bg-gray-50 p-2 rounded">
                  <div className="flex items-center gap-2">
                    {getActionIcon(action.action)}
                    <span className={`font-medium ${getActionColor(action.action)}`}>
                      {action.action.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {action.blocked && (
                      <Badge variant="outline" className="text-xs text-orange-600">
                        Blocked
                      </Badge>
                    )}
                    <span className="text-gray-500">
                      {new Date(action.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Detailed View */}
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline" size="sm" className="w-full">
              View Full Details
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Brain className="w-4 h-4" />
                RL Manager Details - {symbol}
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4">
              {/* Position Info */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-sm text-gray-600">Symbol</div>
                  <div className="font-medium">{symbol}</div>
                </div>
                <div>
                  <div className="text-sm text-gray-600">RL Ready</div>
                  <Badge className={isReadyForRl ? 'bg-green-500' : 'bg-yellow-500'}>
                    {isReadyForRl ? 'Yes' : 'No'}
                  </Badge>
                </div>
              </div>

              {/* Performance */}
              <div>
                <div className="text-sm text-gray-600 mb-2">Performance</div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>Current P&L: <span className={pnlPct >= 0 ? 'text-green-600' : 'text-red-600'}>
                    {pnlPct >= 0 ? '+' : ''}{pnlPct.toFixed(2)}%
                  </span></div>
                  <div>Time in Trade: {timeInTrade} minutes</div>
                  <div>Total Actions: {telemetry?.action_count || 0}</div>
                  <div>Actions Blocked: {telemetry?.blocked_actions_count || 0}</div>
                </div>
              </div>

              {/* Scaling & Profits */}
              {(telemetry?.scaled_in_amount > 0 || telemetry?.partial_profits_taken > 0) && (
                <div>
                  <div className="text-sm text-gray-600 mb-2">Position Management</div>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    {telemetry?.scaled_in_amount > 0 && (
                      <div>Scaled In: ${telemetry.scaled_in_amount.toFixed(2)}</div>
                    )}
                    {telemetry?.partial_profits_taken > 0 && (
                      <div>Partial Profits: {telemetry.partial_profits_taken}%</div>
                    )}
                  </div>
                </div>
              )}

              {/* All Actions History */}
              <div>
                <div className="text-sm text-gray-600 mb-2">Action History (Last 10)</div>
                <div className="max-h-48 overflow-y-auto space-y-2">
                  {actions.length > 0 ? actions.map((action, index) => (
                    <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded text-sm">
                      <div className="flex items-center gap-2">
                        {getActionIcon(action.action)}
                        <span className={getActionColor(action.action)}>
                          {action.action.replace('_', ' ')}
                        </span>
                        {action.confidence && (
                          <span className="text-xs text-gray-500">
                            ({(action.confidence * 100).toFixed(0)}%)
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {action.blocked && (
                          <Badge variant="outline" className="text-xs">Blocked</Badge>
                        )}
                        {action.success === false && !action.blocked && (
                          <Badge variant="destructive" className="text-xs">Failed</Badge>
                        )}
                        {action.success && (
                          <Badge className="bg-green-500 text-xs">Success</Badge>
                        )}
                        <span className="text-xs text-gray-500">
                          {new Date(action.timestamp).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  )) : (
                    <div className="text-center text-gray-500 py-4">
                      No actions recorded yet
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t">
                <div className="flex justify-between items-center">
                  <Button variant="outline" size="sm" onClick={fetchRlData}>
                    Refresh
                  </Button>
                  <div className="text-xs text-gray-500">
                    Last updated: {telemetry ? new Date(telemetry.last_updated).toLocaleString() : 'Never'}
                  </div>
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

export default RLManagerDetails;