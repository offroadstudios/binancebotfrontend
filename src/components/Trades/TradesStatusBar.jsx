import React, { useEffect, useState } from 'react';
import { useNetwork } from '../../contexts/NetworkContext.jsx';
import { useWebSocket } from '../../contexts/WebSocketContext.jsx';
import { useQuery } from '@tanstack/react-query';
import TickerNumber from '../TickerNumber.jsx';

const formatCurrency = (v) => new Intl.NumberFormat('en-US', { 
  style: 'currency', 
  currency: 'USD', 
  minimumFractionDigits: 2, 
  maximumFractionDigits: 2 
}).format(Number(v || 0));

const TradesStatusBar = () => {
  const { activeNetwork } = useNetwork();
  const { socketService } = useWebSocket();
  const [stats, setStats] = useState({
    activeTrades: 0,
    totalTrades: 0,
    totalPnL: 0,
    winRate: 0,
    wins: 0,
    losses: 0,
  });

  // Fetch active trades
  const { data: activeTradesData } = useQuery({
    queryKey: ['active-trades', activeNetwork],
    queryFn: async () => {
      const response = await fetch(`/api/trading/active-trades?network=${activeNetwork}`);
      if (!response.ok) throw new Error('Failed to fetch active trades');
      return response.json();
    },
    refetchInterval: 2000,
  });

  // Fetch trade history for stats
  const { data: tradeHistoryData } = useQuery({
    queryKey: ['trade-history', activeNetwork],
    queryFn: async () => {
      const response = await fetch(`/api/trading/total-trades?network=${activeNetwork}`);
      if (!response.ok) throw new Error('Failed to fetch trade history');
      return response.json();
    },
    refetchInterval: 5000,
  });

  // Calculate statistics
  useEffect(() => {
    const activeTrades = activeTradesData?.positions || [];
    const activeCount = activeTrades.length;
    
    // Calculate P&L from active trades
    const activePnL = activeTrades.reduce((sum, trade) => {
      return sum + (parseFloat(trade.pnl) || 0);
    }, 0);

    // Get trade history stats
    const trades = tradeHistoryData?.trades || [];
    const totalTrades = trades.length;
    
    // Calculate wins/losses from closed trades
    const closedTrades = trades.filter(t => t.status === 'CLOSED' || t.closedAt);
    const wins = closedTrades.filter(t => (parseFloat(t.pnl) || 0) >= 0).length;
    const losses = closedTrades.filter(t => (parseFloat(t.pnl) || 0) < 0).length;
    const winRate = closedTrades.length > 0 ? (wins / closedTrades.length) * 100 : 0;
    
    // Total P&L from closed trades
    const closedPnL = closedTrades.reduce((sum, t) => sum + (parseFloat(t.pnl) || 0), 0);
    const totalPnL = activePnL + closedPnL;

    setStats({
      activeTrades: activeCount,
      totalTrades: totalTrades,
      totalPnL: totalPnL,
      winRate: winRate,
      wins: wins,
      losses: losses,
    });
  }, [activeTradesData, tradeHistoryData]);

  return (
    <div className="flex flex-col gap-2 border border-hacker-green rounded p-2 bg-black/50">
      <label className="text-hacker-green font-hacker text-xs font-bold">
        📊 Overall Trade Status
      </label>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
        <div className="flex flex-col">
          <span className="text-gray-400 text-[10px]">Active Trades</span>
          <span className="text-hacker-green font-bold text-sm">
            <TickerNumber value={stats.activeTrades} />
          </span>
        </div>
        <div className="flex flex-col">
          <span className="text-gray-400 text-[10px]">Total Trades</span>
          <span className="text-hacker-green font-bold text-sm">
            <TickerNumber value={stats.totalTrades} />
          </span>
        </div>
        <div className="flex flex-col">
          <span className="text-gray-400 text-[10px]">Total P&L</span>
          <span className={`font-bold text-sm ${
            stats.totalPnL >= 0 ? 'text-green-400' : 'text-red-400'
          }`}>
            <TickerNumber value={stats.totalPnL} formatter={formatCurrency} />
          </span>
        </div>
        <div className="flex flex-col">
          <span className="text-gray-400 text-[10px]">Win Rate</span>
          <span className={`font-bold text-sm ${
            stats.winRate >= 50 ? 'text-green-400' : stats.winRate >= 30 ? 'text-yellow-400' : 'text-red-400'
          }`}>
            {stats.winRate.toFixed(1)}%
          </span>
          <span className="text-[10px] text-gray-500">
            {stats.wins}W / {stats.losses}L
          </span>
        </div>
      </div>
    </div>
  );
};

export default TradesStatusBar;
















