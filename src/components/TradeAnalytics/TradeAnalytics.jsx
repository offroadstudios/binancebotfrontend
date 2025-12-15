import React, { useState, useEffect } from 'react';
import { useWebSocket } from '../../contexts/WebSocketContext.jsx';

/**
 * Trade Analytics Component
 * Shows comprehensive trade analytics with graphs:
 * - Coins identified vs trades executed
 * - Profit margins over time
 * - Win rate and profit factor
 */
const TradeAnalytics = () => {
  const { socketService } = useWebSocket();
  const [analytics, setAnalytics] = useState({
    coinsIdentified: 0,
    tradesExecuted: 0,
    tradesSuccessful: 0,
    tradesRejected: 0,
    totalPnl: 0,
    winRate: 0,
    profitFactor: 0,
    averageProfit: 0,
    timeSeries: [] // { timestamp, coinsIdentified, tradesExecuted, pnl }
  });

  useEffect(() => {
    // Fetch initial analytics
    fetchAnalytics();

    // Subscribe to real-time updates
    if (socketService) {
      const unsub = socketService.subscribe('tradeAnalyticsUpdate', (data) => {
        setAnalytics(prev => ({
          ...prev,
          ...data
        }));
      });

      return () => {
        if (unsub) unsub();
      };
    }
  }, [socketService]);

  const fetchAnalytics = async () => {
    try {
      const response = await fetch('/api/trading/analytics');
      if (response.ok) {
        const data = await response.json();
        setAnalytics(data);
      }
    } catch (error) {
      console.error('Error fetching trade analytics:', error);
    }
  };

  // Calculate chart data
  const chartData = {
    coinsVsTrades: {
      labels: ['Coins Identified', 'Trades Executed', 'Trades Successful', 'Trades Rejected'],
      values: [
        analytics.coinsIdentified,
        analytics.tradesExecuted,
        analytics.tradesSuccessful,
        analytics.tradesRejected
      ],
      colors: ['#00ff00', '#00ffff', '#00ff00', '#ff0000']
    },
    profitMargin: analytics.timeSeries.map(ts => ({
      time: new Date(ts.timestamp).toLocaleTimeString(),
      pnl: ts.pnl
    })),
    winRate: analytics.winRate,
    profitFactor: analytics.profitFactor
  };

  return (
    <div className="w-full h-full bg-black border-2 border-hacker-green rounded-lg p-4 space-y-4">
      <div className="text-hacker-green font-hacker text-lg font-bold mb-4">
        📊 TRADE ANALYTICS
      </div>

      {/* Key Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard
          label="Coins Identified"
          value={analytics.coinsIdentified}
          color="text-cyan-400"
          icon="🔍"
        />
        <MetricCard
          label="Trades Executed"
          value={analytics.tradesExecuted}
          color="text-blue-400"
          icon="⚡"
        />
        <MetricCard
          label="Win Rate"
          value={`${(analytics.winRate * 100).toFixed(1)}%`}
          color="text-green-400"
          icon="✅"
        />
        <MetricCard
          label="Profit Factor"
          value={analytics.profitFactor.toFixed(2)}
          color={analytics.profitFactor >= 1 ? "text-green-400" : "text-red-400"}
          icon="💰"
        />
      </div>

      {/* Coins vs Trades Bar Chart */}
      <div className="bg-gray-900 border border-hacker-green/30 rounded p-4">
        <div className="text-hacker-green text-sm font-bold mb-3">Coins Identified vs Trades Executed</div>
        <div className="flex items-end justify-between h-32 gap-2">
          {chartData.coinsVsTrades.labels.map((label, index) => (
            <div key={index} className="flex-1 flex flex-col items-center">
              <div
                className="w-full rounded-t transition-all duration-500"
                style={{
                  height: `${(chartData.coinsVsTrades.values[index] / Math.max(...chartData.coinsVsTrades.values, 1)) * 100}%`,
                  backgroundColor: chartData.coinsVsTrades.colors[index],
                  minHeight: chartData.coinsVsTrades.values[index] > 0 ? '4px' : '0'
                }}
              />
              <div className="text-xs text-hacker-green mt-2 text-center">
                <div className="font-bold">{chartData.coinsVsTrades.values[index]}</div>
                <div className="text-xs opacity-75 truncate w-full">{label}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Profit Margin Line Chart */}
      <div className="bg-gray-900 border border-hacker-green/30 rounded p-4">
        <div className="text-hacker-green text-sm font-bold mb-3">Profit Margin Over Time</div>
        <div className="h-32 relative">
          {chartData.profitMargin.length > 0 ? (
            <SimpleLineChart data={chartData.profitMargin} />
          ) : (
            <div className="h-full flex items-center justify-center text-hacker-green/50 text-sm">
              No profit data yet
            </div>
          )}
        </div>
      </div>

      {/* Win Rate and Profit Factor */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-gray-900 border border-hacker-green/30 rounded p-4">
          <div className="text-hacker-green text-sm font-bold mb-2">Win Rate</div>
          <div className="flex items-center justify-center h-24">
            <div className="relative w-20 h-20">
              <svg className="transform -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke="rgba(0, 255, 0, 0.1)"
                  strokeWidth="8"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke="#00ff00"
                  strokeWidth="8"
                  strokeDasharray={`${analytics.winRate * 251.2} 251.2`}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-hacker-green text-lg font-bold">
                  {(analytics.winRate * 100).toFixed(0)}%
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-gray-900 border border-hacker-green/30 rounded p-4">
          <div className="text-hacker-green text-sm font-bold mb-2">Profit Factor</div>
          <div className="flex items-center justify-center h-24">
            <div className={`text-4xl font-bold ${
              analytics.profitFactor >= 1 ? 'text-green-400' : 'text-red-400'
            }`}>
              {analytics.profitFactor.toFixed(2)}x
            </div>
          </div>
          <div className="text-xs text-hacker-green/60 text-center mt-2">
            {analytics.profitFactor >= 1 ? 'Profitable' : 'Unprofitable'}
          </div>
        </div>
      </div>

      {/* Additional Stats */}
      <div className="grid grid-cols-3 gap-4 text-sm">
        <div className="text-center">
          <div className="text-hacker-green/60">Total P&L</div>
          <div className={`text-lg font-bold ${
            analytics.totalPnl >= 0 ? 'text-green-400' : 'text-red-400'
          }`}>
            ${analytics.totalPnl.toFixed(2)}
          </div>
        </div>
        <div className="text-center">
          <div className="text-hacker-green/60">Avg Profit</div>
          <div className={`text-lg font-bold ${
            analytics.averageProfit >= 0 ? 'text-green-400' : 'text-red-400'
          }`}>
            ${analytics.averageProfit.toFixed(2)}
          </div>
        </div>
        <div className="text-center">
          <div className="text-hacker-green/60">Success Rate</div>
          <div className="text-lg font-bold text-hacker-green">
            {analytics.tradesExecuted > 0
              ? `${((analytics.tradesSuccessful / analytics.tradesExecuted) * 100).toFixed(1)}%`
              : '0%'}
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Metric Card Component
 */
const MetricCard = ({ label, value, color, icon }) => (
  <div className="bg-gray-900 border border-hacker-green/30 rounded p-3">
    <div className="text-hacker-green/60 text-xs mb-1">{label}</div>
    <div className={`text-2xl font-bold ${color} flex items-center gap-2`}>
      <span>{icon}</span>
      <span>{value}</span>
    </div>
  </div>
);

/**
 * Simple Line Chart Component
 */
const SimpleLineChart = ({ data }) => {
  if (data.length === 0) return null;

  const maxPnl = Math.max(...data.map(d => Math.abs(d.pnl)), 1);
  const minPnl = Math.min(...data.map(d => d.pnl), 0);

  return (
    <svg className="w-full h-full" viewBox="0 0 400 100" preserveAspectRatio="none">
      <polyline
        fill="none"
        stroke="#00ff00"
        strokeWidth="2"
        points={data.map((d, i) => {
          const x = (i / (data.length - 1)) * 400;
          const y = 100 - ((d.pnl - minPnl) / (maxPnl - minPnl || 1)) * 100;
          return `${x},${y}`;
        }).join(' ')}
      />
      {/* Zero line */}
      <line
        x1="0"
        y1="100"
        x2="400"
        y2="100"
        stroke="rgba(0, 255, 0, 0.3)"
        strokeWidth="1"
        strokeDasharray="4,4"
      />
    </svg>
  );
};

export default TradeAnalytics;

