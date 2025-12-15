import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RefreshCw, TrendingUp, TrendingDown, Activity, Database, Brain, DollarSign } from 'lucide-react';

/**
 * Comprehensive Analytics Component for Logs Viewer
 * Shows:
 * - Trade Analytics (profits, losses, win rate, top performers)
 * - ML Analytics (training status, predictions, accuracy)
 * - Redis Analytics (memory usage, keys, data flow)
 * - System Analytics (account, positions, services)
 */
const LogsAnalytics = () => {
  const [analytics, setAnalytics] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState(null);

  useEffect(() => {
    fetchAnalytics();
    // CRITICAL: Auto-refresh every 5 seconds for real-time data
    const interval = setInterval(fetchAnalytics, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchAnalytics = async () => {
    try {
      setIsLoading(true);
      const response = await fetch('/api/logs/analytics');
      if (!response.ok) throw new Error('Failed to fetch analytics');
      const data = await response.json();
      setAnalytics(data);
      setLastUpdate(Date.now());
    } catch (error) {
      console.error('Error fetching analytics:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value || 0);
  };

  const formatPercent = (value) => {
    return `${parseFloat(value || 0).toFixed(2)}%`;
  };

  const formatBytes = (bytes) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
  };

  if (isLoading && !analytics) {
    return (
      <div className="flex items-center justify-center p-8">
        <RefreshCw className="h-6 w-6 animate-spin text-green-400" />
        <span className="ml-2 text-green-400">Loading analytics...</span>
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="text-center p-8 text-red-400">
        Failed to load analytics. Please try again.
      </div>
    );
  }

  const { trade, ml, redis, system } = analytics;

  return (
    <div className="space-y-6 p-4">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-2xl font-bold text-green-400 flex items-center gap-2">
          <Activity className="h-6 w-6" />
          COMPREHENSIVE ANALYTICS
        </h2>
        <button
          onClick={fetchAnalytics}
          disabled={isLoading}
          className="flex items-center gap-2 px-4 py-2 bg-green-400/20 border border-green-400 rounded-lg text-green-400 hover:bg-green-400/30 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {lastUpdate && (
        <div className="text-xs text-gray-400 mb-4">
          Last updated: {new Date(lastUpdate).toLocaleTimeString()}
        </div>
      )}

      <Tabs defaultValue="trade" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="trade" className="flex items-center gap-2">
            <DollarSign className="h-4 w-4" />
            Trade Analytics
          </TabsTrigger>
          <TabsTrigger value="ml" className="flex items-center gap-2">
            <Brain className="h-4 w-4" />
            ML Analytics
          </TabsTrigger>
          <TabsTrigger value="redis" className="flex items-center gap-2">
            <Database className="h-4 w-4" />
            Redis Analytics
          </TabsTrigger>
          <TabsTrigger value="system" className="flex items-center gap-2">
            <Activity className="h-4 w-4" />
            System Analytics
          </TabsTrigger>
        </TabsList>

        {/* Trade Analytics Tab */}
        <TabsContent value="trade" className="space-y-4">
          {trade?.error ? (
            <Card className="bg-red-900/20 border-red-400">
              <CardContent className="p-4 text-red-400">
                Error: {trade.error}
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Summary Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card className="bg-black border-green-400">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm text-gray-400">Total Trades</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-green-400">
                      {trade?.summary?.totalTrades || 0}
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-black border-green-400">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm text-gray-400">Win Rate</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-green-400">
                      {formatPercent(trade?.summary?.winRate)}
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-black border-green-400">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm text-gray-400">Net P&L</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className={`text-2xl font-bold ${parseFloat(trade?.summary?.netPnL || 0) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {formatCurrency(trade?.summary?.netPnL)}
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-black border-green-400">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm text-gray-400">Profit Factor</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className={`text-2xl font-bold ${parseFloat(trade?.summary?.profitFactor || 0) >= 1 ? 'text-green-400' : 'text-red-400'}`}>
                      {trade?.summary?.profitFactor || '0.00'}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Profit/Loss Breakdown */}
              <Card className="bg-black border-green-400">
                <CardHeader>
                  <CardTitle className="text-green-400">Profit & Loss Breakdown</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-sm text-gray-400 mb-1">Total Profit</div>
                      <div className="text-xl font-bold text-green-400">
                        {formatCurrency(trade?.summary?.totalProfit)}
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        {trade?.summary?.profitableTrades || 0} profitable trades
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-400 mb-1">Total Loss</div>
                      <div className="text-xl font-bold text-red-400">
                        {formatCurrency(trade?.summary?.totalLoss)}
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        {trade?.summary?.losingTrades || 0} losing trades
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-400 mb-1">Average Profit</div>
                      <div className="text-lg font-semibold text-green-400">
                        {formatCurrency(trade?.summary?.avgProfit)}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-400 mb-1">Average Loss</div>
                      <div className="text-lg font-semibold text-red-400">
                        {formatCurrency(trade?.summary?.avgLoss)}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Time-Based Performance */}
              <Card className="bg-black border-green-400">
                <CardHeader>
                  <CardTitle className="text-green-400">Time-Based Performance</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-4">
                    {['last24h', 'last7d', 'last30d'].map((period) => {
                      const data = trade?.timeBased?.[period];
                      return (
                        <div key={period} className="border border-green-400/30 rounded-lg p-3">
                          <div className="text-sm text-gray-400 mb-2">
                            {period === 'last24h' ? 'Last 24 Hours' : period === 'last7d' ? 'Last 7 Days' : 'Last 30 Days'}
                          </div>
                          <div className="text-lg font-bold text-green-400 mb-1">
                            {data?.totalTrades || 0} trades
                          </div>
                          <div className="text-sm text-gray-400">
                            Win Rate: <span className="text-green-400">{formatPercent(data?.winRate)}</span>
                          </div>
                          <div className={`text-sm mt-1 ${parseFloat(data?.netPnL || 0) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                            P&L: {formatCurrency(data?.netPnL)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              {/* Top/Bottom Performers */}
              <div className="grid grid-cols-2 gap-4">
                <Card className="bg-black border-green-400">
                  <CardHeader>
                    <CardTitle className="text-green-400 flex items-center gap-2">
                      <TrendingUp className="h-4 w-4" />
                      Top 10 Performers
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {trade?.bySymbol?.topPerformers?.map((symbol, idx) => (
                        <div key={idx} className="flex justify-between items-center p-2 border-b border-green-400/20">
                          <div>
                            <div className="font-semibold text-green-400">{symbol.symbol}</div>
                            <div className="text-xs text-gray-400">
                              {symbol.totalTrades} trades • {formatPercent(symbol.winRate)} win rate
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-bold text-green-400">
                              {formatCurrency(symbol.totalPnL)}
                            </div>
                            <div className="text-xs text-gray-400">
                              Avg: {formatCurrency(symbol.avgPnL)}
                            </div>
                          </div>
                        </div>
                      )) || <div className="text-gray-400 text-center py-4">No data available</div>}
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-black border-red-400">
                  <CardHeader>
                    <CardTitle className="text-red-400 flex items-center gap-2">
                      <TrendingDown className="h-4 w-4" />
                      Bottom 10 Performers
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {trade?.bySymbol?.bottomPerformers?.map((symbol, idx) => (
                        <div key={idx} className="flex justify-between items-center p-2 border-b border-red-400/20">
                          <div>
                            <div className="font-semibold text-red-400">{symbol.symbol}</div>
                            <div className="text-xs text-gray-400">
                              {symbol.totalTrades} trades • {formatPercent(symbol.winRate)} win rate
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-bold text-red-400">
                              {formatCurrency(symbol.totalPnL)}
                            </div>
                            <div className="text-xs text-gray-400">
                              Avg: {formatCurrency(symbol.avgPnL)}
                            </div>
                          </div>
                        </div>
                      )) || <div className="text-gray-400 text-center py-4">No data available</div>}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </TabsContent>

        {/* ML Analytics Tab */}
        <TabsContent value="ml" className="space-y-4">
          {ml?.error ? (
            <Card className="bg-red-900/20 border-red-400">
              <CardContent className="p-4 text-red-400">
                Error: {ml.error}
              </CardContent>
            </Card>
          ) : (
            <>
              {/* ML Status */}
              <Card className="bg-black border-green-400">
                <CardHeader>
                  <CardTitle className="text-green-400">ML Service Status</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                      <div className="text-sm text-gray-400 mb-1">Training Status</div>
                      <div className="text-lg font-semibold text-green-400">
                        {ml?.status?.training?.state || ml?.status?.training?.status || 'Unknown'}
                      </div>
                      {ml?.status?.training?.active && (
                        <div className="text-xs text-gray-400 mt-1">
                          {ml.status.training.completedSymbols || 0} / {ml.status.training.totalSymbols || 0} symbols
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="text-sm text-gray-400 mb-1">Analysis Status</div>
                      <div className="text-lg font-semibold text-green-400">
                        {ml?.status?.analysis?.state || ml?.status?.analysis?.status || 'Unknown'}
                      </div>
                      {ml?.status?.analysis?.shortlistSize !== undefined && (
                        <div className="text-xs text-gray-400 mt-1">
                          Shortlist: {ml.status.analysis.shortlistSize} symbols
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="text-sm text-gray-400 mb-1">Validated Selector</div>
                      <div className={`text-lg font-semibold ${ml?.status?.validatedSelector?.status === 'running' ? 'text-green-400' : 'text-yellow-400'}`}>
                        {ml?.status?.validatedSelector?.status || ml?.status?.validatedSelector?.state || 'Unknown'}
                      </div>
                      {ml?.status?.validatedSelector?.lastValidatedAt && (
                        <div className="text-xs text-gray-400 mt-1">
                          Last: {new Date(ml.status.validatedSelector.lastValidatedAt).toLocaleTimeString()}
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="text-sm text-gray-400 mb-1">Orchestrator</div>
                      <div className={`text-lg font-semibold ${ml?.status?.orchestrator?.status === 'running' ? 'text-green-400' : 'text-yellow-400'}`}>
                        {ml?.status?.orchestrator?.status || ml?.status?.orchestrator?.state || 'Unknown'}
                      </div>
                      {ml?.status?.orchestrator?.opportunitiesFound !== undefined && (
                        <div className="text-xs text-gray-400 mt-1">
                          Opportunities: {ml.status.orchestrator.opportunitiesFound}
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Model Performance */}
              <Card className="bg-black border-green-400">
                <CardHeader>
                  <CardTitle className="text-green-400">Model Performance</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="mb-4">
                    <div className="text-sm text-gray-400 mb-2">Universal Model</div>
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <div className="text-xs text-gray-500">Status</div>
                        <div className="text-sm font-semibold text-green-400">
                          {ml?.models?.universal?.enabled ? 'Enabled' : 'Disabled'}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-gray-500">Symbols Registered</div>
                        <div className="text-sm font-semibold text-green-400">
                          {ml?.models?.universal?.symbolsRegistered || 0}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-gray-500">Last Training</div>
                        <div className="text-sm font-semibold text-green-400">
                          {ml?.models?.universal?.lastTraining 
                            ? new Date(ml.models.universal.lastTraining).toLocaleString()
                            : 'Never'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Prediction Accuracy */}
                  <div className="mt-4 pt-4 border-t border-green-400/20">
                    <div className="text-sm text-gray-400 mb-2">Prediction Accuracy</div>
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <div className="text-xs text-gray-500">Accuracy</div>
                        <div className="text-lg font-bold text-green-400">
                          {formatPercent(ml?.predictions?.accuracy?.accuracy)}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-gray-500">Correct</div>
                        <div className="text-sm font-semibold text-green-400">
                          {ml?.predictions?.accuracy?.correct || 0}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-gray-500">Total</div>
                        <div className="text-sm font-semibold text-gray-400">
                          {ml?.predictions?.accuracy?.total || 0}
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Recent Predictions */}
              <Card className="bg-black border-green-400">
                <CardHeader>
                  <CardTitle className="text-green-400">Recent Predictions</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {ml?.predictions?.recent?.map((pred, idx) => (
                      <div key={idx} className="flex justify-between items-center p-2 border-b border-green-400/20">
                        <div>
                          <div className="font-semibold text-green-400">{pred.symbol}</div>
                          <div className="text-xs text-gray-400">
                            {pred.direction} • {new Date(pred.timestamp).toLocaleTimeString()}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-green-400">
                            {(pred.confidence * 100).toFixed(1)}%
                          </div>
                          <div className="text-xs text-gray-400">confidence</div>
                        </div>
                      </div>
                    )) || <div className="text-gray-400 text-center py-4">No predictions available</div>}
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        {/* Redis Analytics Tab */}
        <TabsContent value="redis" className="space-y-4">
          {redis?.error ? (
            <Card className="bg-red-900/20 border-red-400">
              <CardContent className="p-4 text-red-400">
                Error: {redis.error}
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Memory Usage */}
              <Card className="bg-black border-green-400">
                <CardHeader>
                  <CardTitle className="text-green-400">Memory Usage</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div>
                      <div className="flex justify-between text-sm mb-2">
                        <span className="text-gray-400">Used</span>
                        <span className="text-green-400">{redis?.memory?.usedHuman || '0B'}</span>
                      </div>
                      <div className="w-full bg-gray-700 rounded-full h-2">
                        <div
                          className="bg-green-400 h-2 rounded-full"
                          style={{ width: `${redis?.memory?.usagePercent || 0}%` }}
                        />
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        {redis?.memory?.usagePercent || 0}% of {redis?.memory?.maxHuman || '0B'}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Keys by Pattern */}
              <Card className="bg-black border-green-400">
                <CardHeader>
                  <CardTitle className="text-green-400">Keys by Pattern</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {Object.entries(redis?.keys?.byPattern || {}).map(([pattern, count]) => (
                      <div key={pattern} className="flex justify-between items-center p-2 border-b border-green-400/20">
                        <div className="text-sm text-gray-400 font-mono">{pattern}</div>
                        <div className="text-sm font-bold text-green-400">{count}</div>
                      </div>
                    ))}
                    <div className="pt-2 border-t border-green-400/20">
                      <div className="flex justify-between items-center">
                        <div className="text-sm font-semibold text-gray-300">Total Keys</div>
                        <div className="text-lg font-bold text-green-400">
                          {redis?.keys?.total || 0}
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Performance Metrics */}
              <Card className="bg-black border-green-400">
                <CardHeader>
                  <CardTitle className="text-green-400">Performance Metrics</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-sm text-gray-400 mb-1">Commands/sec</div>
                      <div className="text-lg font-bold text-green-400">
                        {redis?.dataFlow?.commandsPerSecond?.toFixed(2) || '0.00'}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-400 mb-1">Hit Rate</div>
                      <div className="text-lg font-bold text-green-400">
                        {formatPercent(redis?.performance?.hitRate)}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-400 mb-1">Total Commands</div>
                      <div className="text-sm font-semibold text-gray-300">
                        {redis?.performance?.commandsProcessed?.toLocaleString() || '0'}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-400 mb-1">Connected Clients</div>
                      <div className="text-sm font-semibold text-green-400">
                        {redis?.connections?.connectedClients || 0}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        {/* System Analytics Tab */}
        <TabsContent value="system" className="space-y-4">
          {/* Account Info */}
          <Card className="bg-black border-green-400">
            <CardHeader>
              <CardTitle className="text-green-400">Account Information</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-sm text-gray-400 mb-1">Balance</div>
                  <div className="text-xl font-bold text-green-400">
                    {formatCurrency(system?.account?.balance)}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-gray-400 mb-1">24h Profit</div>
                  <div className={`text-xl font-bold ${parseFloat(system?.account?.profit24h || 0) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {formatCurrency(system?.account?.profit24h)}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-gray-400 mb-1">Total P&L</div>
                  <div className={`text-lg font-semibold ${parseFloat(system?.account?.totalPnL || 0) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {formatCurrency(system?.account?.totalPnL)}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-gray-400 mb-1">Active Positions</div>
                  <div className="text-lg font-semibold text-green-400">
                    {system?.positions?.active || 0}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Active Positions */}
          {system?.positions?.details && system.positions.details.length > 0 && (
            <Card className="bg-black border-green-400">
              <CardHeader>
                <CardTitle className="text-green-400">Active Positions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {system.positions.details.map((pos, idx) => (
                    <div key={idx} className="flex justify-between items-center p-2 border-b border-green-400/20">
                      <div>
                        <div className="font-semibold text-green-400">{pos.symbol}</div>
                        <div className="text-xs text-gray-400">
                          {pos.side} • {pos.leverage}x • Entry: {formatCurrency(pos.entryPrice)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`font-bold ${parseFloat(pos.pnl || 0) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                          {formatCurrency(pos.pnl)}
                        </div>
                        <div className="text-xs text-gray-400">P&L</div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* System Uptime */}
          <Card className="bg-black border-green-400">
            <CardHeader>
              <CardTitle className="text-green-400">System Information</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-sm text-gray-400 mb-1">Uptime</div>
                  <div className="text-lg font-semibold text-green-400">
                    {system?.uptime ? `${Math.floor(system.uptime / 3600)}h ${Math.floor((system.uptime % 3600) / 60)}m` : 'N/A'}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-gray-400 mb-1">Last Update</div>
                  <div className="text-sm font-semibold text-gray-300">
                    {new Date(system?.timestamp || Date.now()).toLocaleString()}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default LogsAnalytics;






