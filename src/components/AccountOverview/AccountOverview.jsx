import React, { useCallback, useMemo, memo } from 'react';
import { useAccountData, useTradingStatus } from '../../hooks/useAccountData.js';
import { useNetwork } from '../../contexts/NetworkContext.jsx';
import { useSocketEmit } from '../../hooks/useSocket.js';
import { formatCurrency, getValueColor } from '../../utils/formatters.js';

const AccountOverview = ({ onBoxClick }) => {
  // Get network from context (single source of truth)
  const { activeNetwork, isSwitching, switchNetwork } = useNetwork();
  
  // Get account data (network-aware, automatically refetches when network changes)
  const { data: accountData, isLoading, refetch } = useAccountData();
  const { isTrading, isInitialized } = useTradingStatus();
  
  // Socket emit function
  const emit = useSocketEmit();
  
  // Calculate current data from account data (no hardcoded values)
  // Account data is already network-specific from the hook
  const currentData = useMemo(() => {
    return {
      balance: accountData?.accountBalance || 0,
      tradeBalance: accountData?.tradeBalance || 0, // available balance (outside trade)
      amountInTrade: accountData?.amountInTrade || 0,
      profit24h: accountData?.profit24h || 0,
      pnl: accountData?.totalPnL || 0
    };
  }, [accountData]);

  // Handle network switching - use context function
  const handleNetworkSwitch = useCallback(async (network) => {
    if (network === activeNetwork || isSwitching) return;
    
    try {
      // Switch network using context function (handles backend switch and state update)
      await switchNetwork(network);
      
      // Refetch account data for the new network
      await refetch();
    } catch (error) {
      console.error('Network switch failed:', error);
    }
  }, [activeNetwork, isSwitching, switchNetwork, refetch]);

  // Handle trading toggle
  const handleTradingToggle = useCallback(() => {
    if (isTrading) {
      emit('stopTrading');
    } else {
      emit('startTrading');
    }
  }, [isTrading, emit]);

  if (isLoading) {
    return (
      <div className="bg-black border-2 border-hacker-green rounded-lg p-3 shadow-glow">
        <div className="text-hacker-green font-hacker text-center">
          Loading Account Data...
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
            💰 ACCOUNT OVERVIEW
          </h3>
          <div className={`w-2 h-2 rounded-full ${isTrading ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
        </div>
        
        {/* Network Switch */}
        <div className="flex items-center gap-2">
          <div className="flex border border-hacker-green rounded overflow-hidden">
            <button
              onClick={() => handleNetworkSwitch('mainnet')}
              disabled={isSwitching}
              className={`px-2 py-1 text-xs font-hacker transition-all duration-200 ${
                activeNetwork === 'mainnet'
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
                activeNetwork === 'testnet'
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
            <div className="text-hacker-green text-xs font-hacker">BALANCE</div>
            <div className="text-hacker-green text-sm font-bold font-hacker">{formatCurrency(currentData.balance)}</div>
          </div>
          <div className="text-center">
            <div className="text-hacker-green text-xs font-hacker">AVAILABLE</div>
            <div className="text-hacker-green text-sm font-bold font-hacker">{formatCurrency(currentData.tradeBalance)}</div>
          </div>
          <div className="text-center">
            <div className="text-hacker-green text-xs font-hacker">IN TRADE</div>
            <div className="text-hacker-green text-sm font-bold font-hacker">{formatCurrency(currentData.amountInTrade)}</div>
          </div>
          <div className="text-center">
            <div className="text-hacker-green text-xs font-hacker">24H P&L</div>
            <div className={`text-sm font-bold font-hacker ${getValueColor(currentData.profit24h)}`}>{formatCurrency(currentData.profit24h)}</div>
          </div>
          <div className="text-center">
            <div className="text-hacker-green text-xs font-hacker">POSITIONS</div>
            <div className="text-hacker-green text-sm font-bold font-hacker">{accountData?.positions?.length || 0}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default memo(AccountOverview);