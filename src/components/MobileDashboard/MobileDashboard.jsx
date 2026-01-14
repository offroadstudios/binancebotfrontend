import React, { useState, useCallback } from 'react';
import MobileAccountOverview from './MobileAccountOverview.jsx';
import MobileTrades from './MobileTrades.jsx';
import MobileML from './MobileML.jsx';
import MobileAnalysis from './MobileAnalysis.jsx';
import MobileTools from './MobileTools.jsx';
import MobileMarketAnalysis from './MobileMarketAnalysis.jsx';
import MobileRealTimeStats from './MobileRealTimeStats.jsx';
import MobileTradingOpportunities from './MobileTradingOpportunities.jsx';
import RealTimeStatistics from '../RealTimeStatistics/RealTimeStatistics.jsx';
import MobileQuickAccess from './MobileQuickAccess.jsx';
import MobileErrorBoundary from './MobileErrorBoundary.jsx';

/**
 * Enhanced Mobile Dashboard Component
 * Features:
 * - One box at a time with swipe navigation
 * - Category-based tabs
 * - Larger, more visual boxes
 * - Enhanced lighting effects
 * - Lightbox integration for details
 * - All web features accessible
 */
const MobileDashboard = ({ activeTab = 'account' }) => {
  const [quickAccessOpen, setQuickAccessOpen] = useState(false);

  // Note: Lightbox handling is done by parent Dashboard component to avoid duplicate modals

  const renderContent = () => {
    switch (activeTab) {
      case 'account':
        return (
          <div className="w-full h-full bg-black border-2 border-hacker-green rounded-3xl p-4 md:p-6 box-glow-lg relative overflow-hidden animate-slide-in will-change-transform">
            <div className="absolute top-0 right-0 w-48 h-48 bg-hacker-green/8 rounded-full blur-3xl -mr-24 -mt-24 animate-pulse"></div>
            <div className="absolute bottom-0 left-0 w-32 h-32 bg-hacker-green/5 rounded-full blur-2xl -ml-16 -mb-16"></div>
            <div className="relative z-10 h-full">
              <MobileAccountOverview />
            </div>
            {/* Quick Access Buttons */}
            <div className="absolute bottom-4 left-4 right-4 flex gap-2 z-20">
              <button
                onClick={() => {
                  if (navigator.vibrate) navigator.vibrate(15);
                  window.dispatchEvent(new CustomEvent('ui:details', {
                    detail: { type: 'account-balance-request', data: {} }
                  }));
                }}
                className="flex-1 px-3 py-2 text-xs font-hacker border border-hacker-green rounded-lg bg-hacker-green/10 hover:bg-hacker-green/20 hover:border-hacker-green/60 text-hacker-green transition-all active:scale-90 glow-on-hover"
              >
                📊 Full Details
              </button>
            </div>
          </div>
        );

      case 'trades':
        return (
          <div className="w-full h-full bg-black border-2 border-hacker-green rounded-3xl p-4 md:p-6 box-glow-lg relative overflow-hidden animate-slide-in">
            <div className="absolute top-0 right-0 w-48 h-48 bg-hacker-green/8 rounded-full blur-3xl -mr-24 -mt-24 animate-pulse"></div>
            <div className="absolute bottom-0 left-0 w-32 h-32 bg-hacker-green/5 rounded-full blur-2xl -ml-16 -mb-16"></div>
            <div className="relative z-10 h-full">
              <MobileTrades />
            </div>
            {/* Quick Access Buttons */}
            <div className="absolute bottom-4 left-4 right-4 flex gap-2 z-20">
              <button
                onClick={() => {
                  if (navigator.vibrate) navigator.vibrate(15);
                  window.dispatchEvent(new CustomEvent('ui:details', {
                    detail: { type: 'active-trades-request', data: {} }
                  }));
                }}
                className="flex-1 px-3 py-2 text-xs font-hacker border border-hacker-green rounded-lg bg-hacker-green/10 hover:bg-hacker-green/20 hover:border-hacker-green/60 text-hacker-green transition-all active:scale-90 glow-on-hover"
              >
                📊 Active Trades
              </button>
              <button
                onClick={() => {
                  if (navigator.vibrate) navigator.vibrate(15);
                  window.dispatchEvent(new CustomEvent('ui:details', {
                    detail: { type: 'total-trades-request', data: {} }
                  }));
                }}
                className="flex-1 px-3 py-2 text-xs font-hacker border border-hacker-green rounded-lg bg-hacker-green/10 hover:bg-hacker-green/20 hover:border-hacker-green/60 text-hacker-green transition-all active:scale-90 glow-on-hover"
              >
                📈 Trade History
              </button>
              <button
                onClick={() => {
                  if (navigator.vibrate) navigator.vibrate(15);
                  window.dispatchEvent(new CustomEvent('ui:details', {
                    detail: { type: 'trade-analysis', data: {} }
                  }));
                }}
                className="flex-1 px-3 py-2 text-xs font-hacker border border-hacker-green rounded-lg bg-hacker-green/10 hover:bg-hacker-green/20 hover:border-hacker-green/60 text-hacker-green transition-all active:scale-90 glow-on-hover"
              >
                🤖 AI Analysis
              </button>
            </div>
          </div>
        );

      case 'ml':
        return (
          <div className="w-full h-full bg-black border-2 border-hacker-green rounded-3xl p-4 md:p-6 box-glow-lg relative overflow-hidden animate-slide-in">
            <div className="absolute top-0 right-0 w-48 h-48 bg-hacker-green/8 rounded-full blur-3xl -mr-24 -mt-24 animate-pulse"></div>
            <div className="absolute bottom-0 left-0 w-32 h-32 bg-hacker-green/5 rounded-full blur-2xl -ml-16 -mb-16"></div>
            <div className="relative z-10 h-full">
              <MobileML />
            </div>
            {/* Quick Access Buttons */}
            <div className="absolute bottom-4 left-4 right-4 flex flex-col gap-2 z-20">
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    if (navigator.vibrate) navigator.vibrate(15);
                    window.dispatchEvent(new CustomEvent('ui:details', {
                      detail: { type: 'ml-predictions-request', data: {} }
                    }));
                  }}
                  className="flex-1 px-3 py-2 text-xs font-hacker border border-hacker-green rounded-lg bg-hacker-green/10 hover:bg-hacker-green/20 hover:border-hacker-green/60 text-hacker-green transition-all active:scale-90 glow-on-hover"
                >
                  🧠 Predictions
                </button>
                <button
                  onClick={() => {
                    if (navigator.vibrate) navigator.vibrate(15);
                    window.dispatchEvent(new CustomEvent('ui:details', {
                      detail: { type: 'ml-patterns-request', data: {} }
                    }));
                  }}
                  className="flex-1 px-3 py-2 text-xs font-hacker border border-hacker-green rounded-lg bg-hacker-green/10 hover:bg-hacker-green/20 hover:border-hacker-green/60 text-hacker-green transition-all active:scale-90 glow-on-hover"
                >
                  🔍 Patterns
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    if (navigator.vibrate) navigator.vibrate(15);
                    window.dispatchEvent(new CustomEvent('ui:details', {
                      detail: { type: 'ml-accuracy-request', data: {} }
                    }));
                  }}
                  className="flex-1 px-3 py-2 text-xs font-hacker border border-hacker-green rounded-lg bg-hacker-green/10 hover:bg-hacker-green/20 hover:border-hacker-green/60 text-hacker-green transition-all active:scale-90 glow-on-hover"
                >
                  📊 Accuracy
                </button>
                <button
                  onClick={() => {
                    if (navigator.vibrate) navigator.vibrate(15);
                    window.dispatchEvent(new CustomEvent('ui:details', {
                      detail: { type: 'ml-chat', data: {} }
                    }));
                  }}
                  className="flex-1 px-3 py-2 text-xs font-hacker border border-hacker-green rounded-lg bg-hacker-green/10 hover:bg-hacker-green/20 hover:border-hacker-green/60 text-hacker-green transition-all active:scale-90 glow-on-hover"
                >
                  💬 Ask Jade
                </button>
              </div>
            </div>
          </div>
        );

      case 'stats':
        return (
          <div className="w-full h-full bg-black border-2 border-hacker-green rounded-3xl p-4 md:p-6 box-glow-lg relative overflow-hidden animate-slide-in">
            <div className="absolute top-0 right-0 w-48 h-48 bg-hacker-green/8 rounded-full blur-3xl -mr-24 -mt-24 animate-pulse"></div>
            <div className="absolute bottom-0 left-0 w-32 h-32 bg-hacker-green/5 rounded-full blur-2xl -ml-16 -mb-16"></div>
            <div className="relative z-10 h-full flex flex-col">
              <div className="flex-shrink-0 mb-3 flex items-center justify-between">
                <h3 className="text-hacker-green font-hacker font-bold text-lg md:text-xl flex items-center gap-2">
                  <span>📈</span>
                  <span>Statistics</span>
                </h3>
                <button
                  onClick={() => {
                    if (navigator.vibrate) navigator.vibrate(15);
                    window.dispatchEvent(new CustomEvent('ui:details', {
                      detail: { type: 'statistics-details', data: {} }
                    }));
                  }}
                  className="px-3 py-1 text-xs font-hacker border border-hacker-green rounded-lg bg-hacker-green/10 hover:bg-hacker-green/20 hover:border-hacker-green/60 text-hacker-green transition-all active:scale-90 glow-on-hover"
                >
                  📊 Details
                </button>
              </div>
              <div className="flex-1 min-h-0 overflow-hidden">
                <MobileRealTimeStats />
              </div>
            </div>
          </div>
        );

      case 'market':
        return (
          <div className="w-full h-full bg-black border-2 border-hacker-green rounded-3xl p-4 md:p-6 box-glow-lg relative overflow-hidden animate-slide-in">
            <div className="absolute top-0 right-0 w-48 h-48 bg-hacker-green/8 rounded-full blur-3xl -mr-24 -mt-24 animate-pulse"></div>
            <div className="absolute bottom-0 left-0 w-32 h-32 bg-hacker-green/5 rounded-full blur-2xl -ml-16 -mb-16"></div>
            <div className="relative z-10 h-full">
              <MobileMarketAnalysis />
            </div>
            {/* Quick Access Buttons */}
            <div className="absolute bottom-4 left-4 right-4 flex flex-col gap-2 z-20">
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    if (navigator.vibrate) navigator.vibrate(15);
                    window.dispatchEvent(new CustomEvent('ui:details', {
                      detail: { type: 'market-top-risers', data: {} }
                    }));
                  }}
                  className="flex-1 px-3 py-2 text-xs font-hacker border border-hacker-green rounded-lg bg-hacker-green/10 hover:bg-hacker-green/20 hover:border-hacker-green/60 text-hacker-green transition-all active:scale-90 glow-on-hover"
                >
                  📈 Risers
                </button>
                <button
                  onClick={() => {
                    if (navigator.vibrate) navigator.vibrate(15);
                    window.dispatchEvent(new CustomEvent('ui:details', {
                      detail: { type: 'market-top-fallers', data: {} }
                    }));
                  }}
                  className="flex-1 px-3 py-2 text-xs font-hacker border border-hacker-green rounded-lg bg-hacker-green/10 hover:bg-hacker-green/20 hover:border-hacker-green/60 text-hacker-green transition-all active:scale-90 glow-on-hover"
                >
                  📉 Fallers
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    if (navigator.vibrate) navigator.vibrate(15);
                    window.dispatchEvent(new CustomEvent('ui:details', {
                      detail: { type: 'market-volume-spikes', data: {} }
                    }));
                  }}
                  className="flex-1 px-3 py-2 text-xs font-hacker border border-hacker-green rounded-lg bg-hacker-green/10 hover:bg-hacker-green/20 hover:border-hacker-green/60 text-hacker-green transition-all active:scale-90 glow-on-hover"
                >
                  📊 Volume
                </button>
                <button
                  onClick={() => {
                    if (navigator.vibrate) navigator.vibrate(15);
                    window.dispatchEvent(new CustomEvent('ui:details', {
                      detail: { type: 'market-vwap-opportunities', data: {} }
                    }));
                  }}
                  className="flex-1 px-3 py-2 text-xs font-hacker border border-hacker-green rounded-lg bg-hacker-green/10 hover:bg-hacker-green/20 hover:border-hacker-green/60 text-hacker-green transition-all active:scale-90 glow-on-hover"
                >
                  🎯 VWAP
                </button>
              </div>
            </div>
          </div>
        );

      case 'opportunities':
        return (
          <div className="w-full h-full bg-black border-2 border-hacker-green rounded-3xl p-4 md:p-6 box-glow-lg relative overflow-hidden animate-slide-in">
            <div className="absolute top-0 right-0 w-48 h-48 bg-hacker-green/8 rounded-full blur-3xl -mr-24 -mt-24 animate-pulse"></div>
            <div className="absolute bottom-0 left-0 w-32 h-32 bg-hacker-green/5 rounded-full blur-2xl -ml-16 -mb-16"></div>
            <div className="relative z-10 h-full">
              <MobileTradingOpportunities />
            </div>
            {/* Quick Access Buttons */}
            <div className="absolute bottom-4 left-4 right-4 flex flex-col gap-2 z-20">
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    if (navigator.vibrate) navigator.vibrate(15);
                    window.dispatchEvent(new CustomEvent('ui:details', {
                      detail: { type: 'trading-trailing-stops-request', data: {} }
                    }));
                  }}
                  className="flex-1 px-3 py-2 text-xs font-hacker border border-hacker-green rounded-lg bg-hacker-green/10 hover:bg-hacker-green/20 hover:border-hacker-green/60 text-hacker-green transition-all active:scale-90 glow-on-hover"
                >
                  🔄 Trailing
                </button>
                <button
                  onClick={() => {
                    if (navigator.vibrate) navigator.vibrate(15);
                    window.dispatchEvent(new CustomEvent('ui:details', {
                      detail: { type: 'trading-vwap-opportunities-request', data: {} }
                    }));
                  }}
                  className="flex-1 px-3 py-2 text-xs font-hacker border border-hacker-green rounded-lg bg-hacker-green/10 hover:bg-hacker-green/20 hover:border-hacker-green/60 text-hacker-green transition-all active:scale-90 glow-on-hover"
                >
                  📊 VWAP
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    if (navigator.vibrate) navigator.vibrate(15);
                    window.dispatchEvent(new CustomEvent('ui:details', {
                      detail: { type: 'trading-confluence-aligned-request', data: {} }
                    }));
                  }}
                  className="flex-1 px-3 py-2 text-xs font-hacker border border-hacker-green rounded-lg bg-hacker-green/10 hover:bg-hacker-green/20 hover:border-hacker-green/60 text-hacker-green transition-all active:scale-90 glow-on-hover"
                >
                  ⚡ Confluence
                </button>
                <button
                  onClick={() => {
                    if (navigator.vibrate) navigator.vibrate(15);
                    window.dispatchEvent(new CustomEvent('ui:details', {
                      detail: { type: 'trading-entry-zones-request', data: {} }
                    }));
                  }}
                  className="flex-1 px-3 py-2 text-xs font-hacker border border-hacker-green rounded-lg bg-hacker-green/10 hover:bg-hacker-green/20 hover:border-hacker-green/60 text-hacker-green transition-all active:scale-90 glow-on-hover"
                >
                  🎯 Entry Zones
                </button>
              </div>
            </div>
          </div>
        );

      case 'analysis':
        return (
          <div className="w-full h-full bg-black border-2 border-hacker-green rounded-3xl p-4 md:p-6 box-glow-lg relative overflow-hidden animate-slide-in">
            <div className="absolute top-0 right-0 w-48 h-48 bg-hacker-green/8 rounded-full blur-3xl -mr-24 -mt-24 animate-pulse"></div>
            <div className="absolute bottom-0 left-0 w-32 h-32 bg-hacker-green/5 rounded-full blur-2xl -ml-16 -mb-16"></div>
            <div className="relative z-10 h-full">
              <MobileAnalysis />
            </div>
          </div>
        );

      case 'tools':
        return (
          <div className="w-full h-full bg-black border-2 border-hacker-green rounded-3xl p-4 md:p-6 box-glow-lg relative overflow-hidden animate-slide-in">
            <div className="absolute top-0 right-0 w-48 h-48 bg-hacker-green/8 rounded-full blur-3xl -mr-24 -mt-24 animate-pulse"></div>
            <div className="absolute bottom-0 left-0 w-32 h-32 bg-hacker-green/5 rounded-full blur-2xl -ml-16 -mb-16"></div>
            <div className="relative z-10 h-full">
              <MobileTools />
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  const handleQuickAccess = useCallback(() => {
    if (navigator.vibrate) {
      navigator.vibrate(15);
    }
    setQuickAccessOpen(true);
  }, []);

  return (
    <MobileErrorBoundary>
      <div className="flex flex-col h-full overflow-hidden px-2 md:px-4 pt-2 md:pt-4 pb-20 relative">
        {renderContent()}
        
        {/* Quick Access FAB with enhanced animations */}
        <button
          onClick={handleQuickAccess}
          className="fixed bottom-24 right-4 w-14 h-14 rounded-full bg-hacker-green text-black border-2 border-hacker-green shadow-lg shadow-hacker-green/50 flex items-center justify-center z-40 active:scale-90 transition-all duration-200 hover:scale-110 hover:shadow-xl hover:shadow-hacker-green/70 animate-bounce-subtle"
          title="Quick Access"
          aria-label="Quick Access Menu"
        >
          <span className="text-2xl transition-transform duration-200">⚡</span>
        </button>
      </div>
      
      {/* Quick Access Drawer */}
      <MobileQuickAccess
        isOpen={quickAccessOpen}
        onClose={() => {
          if (navigator.vibrate) navigator.vibrate(10);
          setQuickAccessOpen(false);
        }}
      />
    </MobileErrorBoundary>
  );
};

export default MobileDashboard;

