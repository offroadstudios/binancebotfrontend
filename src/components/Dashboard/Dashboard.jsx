import React, { useEffect, useState, useCallback, useMemo } from 'react';
import AccountOverviewStrip from '../AccountOverview/AccountOverviewStrip.jsx';
import TradesStrip from '../Trades/TradesStrip.jsx';
import MLStatusStrip from '../MLStatus/MLStatusStrip.jsx';
import MarketAnalysisStrip from '../MarketAnalysis/MarketAnalysisStrip.jsx';
import TradingImprovements from '../TradingImprovements/TradingImprovements.jsx';
import RealTimeStatistics from '../RealTimeStatistics/RealTimeStatistics.jsx';
import MLSuggestionInput from '../MLSuggestionInput.jsx';
import DetailsPanel from '../DetailsPanel/DetailsPanel.jsx';
import MobileTabNavigation from '../MobileTabNavigation.jsx';
import MobileDashboard from '../MobileDashboard/MobileDashboard.jsx';
import MobileLightbox from '../Lightbox/MobileLightbox.jsx';
import { useWebSocket } from '../../contexts/WebSocketContext.jsx';
import { useNetwork } from '../../contexts/NetworkContext.jsx';

// Dashboard Component
const Dashboard = () => {
  const { socketService } = useWebSocket();
  const { activeNetwork } = useNetwork();
  // Detect if mobile - default to account view on mobile, logs on desktop
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);
  const [mobileActiveTab, setMobileActiveTab] = useState('account');
  
  // Initialize details based on device type
  const getInitialDetailsType = () => {
    if (window.innerWidth < 768) {
      return 'account'; // Show account on mobile
    }
    return 'dashboard'; // Show dashboard/empty on desktop (logs only when LOG button clicked)
  };
  
  const [details, setDetails] = useState({ type: getInitialDetailsType(), data: {} });
  const [lastRequestType, setLastRequestType] = useState(getInitialDetailsType());

  // Memoized function to update details only if changed
  const updateDetails = useCallback((newDetails) => {
    setDetails(prev => {
      // Only update if type or data actually changed
      if (prev.type !== newDetails.type || 
          JSON.stringify(prev.data) !== JSON.stringify(newDetails.data)) {
        return newDetails;
      }
      return prev; // Return previous to prevent re-render
    });
  }, []);

  // Memoized resize handler
  const handleResize = useCallback(() => {
    const mobile = window.innerWidth < 768;
    setIsMobile(mobile);
    if (mobile && mobileActiveTab === 'dashboard') {
      updateDetails({ type: 'dashboard', data: {} });
    }
  }, [mobileActiveTab, updateDetails]);

  // Handle window resize to detect mobile/desktop
  useEffect(() => {
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [handleResize]);

  useEffect(() => {
    if (!socketService) {
      console.warn('socketService not available');
      return;
    }

    // Listen for UI detail requests via window event (decoupled from socket)
    const handler = (e) => {
      const p = e?.detail || {};
      if (!p?.type) return;
      setLastRequestType(p.type);
      
      // Optimistic details for request types using local snapshot; still ask backend when applicable
      if (p.type === 'active-trades-request') {
        updateDetails({ type: 'active-trades-details', data: p.snapshot || {} });
        if (socketService?.emit) socketService.emit('getActiveTradesDetails');
        return;
      }
      if (p.type === 'trade-balance-request') {
        updateDetails({ type: 'trade-balance-details', data: p.snapshot || {} });
        if (socketService?.emit) socketService.emit('getActiveTradesDetails');
        return;
      }
      if (p.type === 'ml-predictions-request') {
        const snap = p.snapshot || {};
        updateDetails({ type: 'ml-predictions-details', data: { predictions: snap.predictions || [] } });
        if (socketService?.emit) socketService.emit('getMLPredictionsDetails');
        return;
      }
      if (p.type === 'ml-patterns-request') {
        const snap = p.snapshot || {};
        updateDetails({ type: 'ml-patterns-details', data: { patterns: snap.patterns || [] } });
        if (socketService?.emit) socketService.emit('getMLPatternsDetails');
        return;
      }
      if (p.type === 'ml-accuracy-request') {
        const snap = p.snapshot || {};
        updateDetails({ type: 'ml-accuracy-details', data: { accuracy: snap.accuracy || 0 } });
        if (socketService?.emit) socketService.emit('getMLAccuracyDetails');
        return;
      }

      // Handle tab changes on mobile
      if (isMobile && ['account', 'trades', 'ml', 'stats', 'analysis', 'tools'].includes(p.type)) {
        updateDetails({ type: p.type, data: {} });
        setMobileActiveTab(p.type);
        return;
      }
      
      // Handle TA/GARCH analysis requests
      if (p.type === 'ta-analysis' || p.type === 'garch-analysis') {
        const analysisType = p.data?.type || (p.type === 'ta-analysis' ? 'ta' : 'garch');
        updateDetails({ type: analysisType === 'ta' ? 'ta-analysis' : 'garch-analysis', data: { type: analysisType } });
        return;
      }

      // Handle trading improvements requests
      if (p.type?.startsWith('trading-')) {
        updateDetails({ type: p.type, data: p.snapshot || p.data || {} });
        if (isMobile) setMobileActiveTab(p.type);
        return;
      }

      // Handle market analysis requests
      if (p.type?.startsWith('market-')) {
        updateDetails({ type: p.type, data: p.snapshot || p.data || {} });
        if (isMobile) setMobileActiveTab(p.type);
        return;
      }

      // Handle profitable/lossable trades requests
      if (p.type === 'most-profitable-trades' || p.type === 'most-lossable-trades') {
        updateDetails({ type: p.type, data: p.data || p.snapshot || {} });
        if (isMobile) setMobileActiveTab(p.type);
        return;
      }
      
      updateDetails({ type: p.type, data: p.data || p.snapshot || {} });
      if (isMobile) {
        // Map detail type to appropriate tab
        let tabId = p.type;
        if (p.type?.includes('account') || p.type?.includes('balance')) {
          tabId = 'account-balance-request';
        } else if (p.type?.includes('trade') || p.type?.includes('position') || p.type?.includes('pnl')) {
          tabId = 'active-trades-request';
        } else if (p.type === 'show-logs') {
          tabId = 'show-logs';
        } else if (p.type === 'services-status') {
          tabId = 'services-status';
        }
        setMobileActiveTab(tabId);
      }
      
      // Ask backend for formatted details
      if (socketService?.emit) {
        switch (p.type) {
          case 'account-balance-request':
            socketService.emit('getAccountBalanceDetails');
            break;
          case 'active-trades-request':
            socketService.emit('getActiveTradesDetails');
            break;
          case 'trade-balance-request':
            socketService.emit('getActiveTradesDetails');
            break;
          case 'total-trades-request': {
            const snapshot = p.snapshot || p.data || {};
            console.log('🔍 Dashboard received total-trades-request:', {
              isSessionTrades: snapshot.isSessionTrades,
              tradesCount: Array.isArray(snapshot.trades) ? snapshot.trades.length : 0,
              snapshot
            });
            
            // CRITICAL: Show session trades if isSessionTrades flag is set, even if empty
            // This ensures we show the correct "Session Trades" view instead of historical trades
            if (snapshot.isSessionTrades) {
              // Use the provided session trades (even if empty array)
              const detailsData = {
                ...snapshot,
                trades: Array.isArray(snapshot.trades) ? snapshot.trades : [],
                count: Array.isArray(snapshot.trades) ? snapshot.trades.length : 0,
                period: snapshot.period || 'Session Trades (Current Run)',
                isSessionTrades: true
              };
              console.log('🔍 Setting details with session trades:', detailsData);
              updateDetails({ 
                type: 'total-trades-details', 
                data: detailsData
              });
              break;
            }
            // CRITICAL: Fetch ALL closed trades from BOTH networks (no limit)
            // Use Promise.all to fetch both networks simultaneously
            Promise.all([
              fetch('/api/trades?period=month&limit=1000&network=mainnet'),
              fetch('/api/trades?period=month&limit=1000&network=testnet')
            ]).then(async ([mainnetResponse, testnetResponse]) => {
              let allTrades = [];
              
              if (mainnetResponse.ok) {
                const mainnetData = await mainnetResponse.json();
                const mainnetTrades = Array.isArray(mainnetData.trades) ? mainnetData.trades : [];
                const closedMainnetTrades = mainnetTrades
                  .filter(trade => trade.realizedPnl !== undefined && trade.realizedPnl !== null)
                  .map(trade => ({ ...trade, network: 'MAINNET', networkLabel: 'Mainnet' }));
                allTrades = allTrades.concat(closedMainnetTrades);
              }
              
              if (testnetResponse.ok) {
                const testnetData = await testnetResponse.json();
                const testnetTrades = Array.isArray(testnetData.trades) ? testnetData.trades : [];
                const closedTestnetTrades = testnetTrades
                  .filter(trade => trade.realizedPnl !== undefined && trade.realizedPnl !== null)
                  .map(trade => ({ ...trade, network: 'TESTNET', networkLabel: 'Testnet' }));
                allTrades = allTrades.concat(closedTestnetTrades);
              }
              
              // Sort by timestamp descending - show ALL trades, not just 10
              const sortedTrades = allTrades
                .sort((a, b) => {
                  const timeA = new Date(a.timestamp || a.time || 0).getTime();
                  const timeB = new Date(b.timestamp || b.time || 0).getTime();
                  return timeB - timeA;
                });
              
              updateDetails({ 
                type: 'total-trades-details', 
                data: { 
                  trades: sortedTrades, 
                  count: sortedTrades.length,
                  period: `All Trades (Past Month) - ${sortedTrades.length} trades`,
                  showNetworks: true,
                  isSessionTrades: false
                } 
              });
            }).catch(error => {
              console.error('Failed to fetch trades from both networks:', error);
              // Fallback: use socket service for single network
              socketService.emit('getTradeHistoryDetails', { 
                period: 'hour', 
                network: activeNetwork || 'mainnet' 
              });
            });
            break;
          }
          case 'pnl24h-request':
            socketService.emit('getPnL24hDetails');
            break;
          case 'ml-predictions-request':
            socketService.emit('getMLPredictionsDetails');
            break;
          case 'ml-patterns-request':
            socketService.emit('getMLPatternsDetails');
            break;
          case 'ml-accuracy-request':
            socketService.emit('getMLAccuracyDetails');
            break;
          default:
            break;
        }
      }
    };
    
    window.addEventListener('ui:details', handler);
    
    // Listen for backend responses - use updateDetails to prevent unnecessary re-renders
    let u1, u2, u3, u4, u5, u6, u7;
    if (socketService?.subscribe) {
      u1 = socketService.subscribe('accountBalanceDetails', (payload) => {
        updateDetails({ type: 'account-balance-details', data: payload });
      });
      u2 = socketService.subscribe('activeTradesDetails', (payload) => {
        updateDetails({ 
          type: lastRequestType === 'trade-balance-request' ? 'trade-balance-details' : 'active-trades-details', 
          data: payload 
        });
      });
      u3 = socketService.subscribe('pnl24hDetails', (payload) => {
        updateDetails({ type: 'pnl24h-details', data: payload });
      });
      u4 = socketService.subscribe('tradeHistoryDetails', (payload) => {
        updateDetails({ type: 'total-trades-details', data: payload });
      });
      u5 = socketService.subscribe('mlPredictionsDetails', (payload) => {
        updateDetails({ type: 'ml-predictions-details', data: payload });
      });
      u6 = socketService.subscribe('mlPatternsDetails', (payload) => {
        updateDetails({ type: 'ml-patterns-details', data: payload });
      });
      u7 = socketService.subscribe('mlAccuracyDetails', (payload) => {
        updateDetails({ type: 'ml-accuracy-details', data: payload });
      });
    }
    
    return () => {
      window.removeEventListener('ui:details', handler);
      try { 
        if (u1) u1(); 
        if (u2) u2(); 
        if (u3) u3(); 
        if (u4) u4(); 
        if (u5) u5(); 
        if (u6) u6(); 
        if (u7) u7(); 
      } catch {}
    };
  }, [socketService, lastRequestType, isMobile, updateDetails]);

  // Mobile lightbox state
  const [mobileLightbox, setMobileLightbox] = useState({ isOpen: false, type: null, data: null });

  // Listen for detail requests on mobile
  useEffect(() => {
    if (!isMobile) return;

    const handler = (e) => {
      const detail = e?.detail || {};
      
      // #region agent log
      fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'Dashboard.jsx:318',message:'ui:details event received',data:{type:detail.type,hasData:!!detail.data,hasSnapshot:!!detail.snapshot,isMobile},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'G'})}).catch(()=>{});
      // #endregion
      
      if (!detail?.type) return;
      
      // Don't open lightbox for simple tab navigation (account, trades, ml, stats, indicators, coin-checker)
      const tabNames = ['account', 'trades', 'ml', 'stats', 'indicators', 'coin-checker', 'dashboard'];
      if (tabNames.includes(detail.type)) {
        // #region agent log
        fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'Dashboard.jsx:325',message:'Event ignored - tab navigation',data:{type:detail.type},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'G'})}).catch(()=>{});
        // #endregion
        return; // Just tab navigation, don't open lightbox
      }
      
      // Don't open if type is empty or invalid
      if (!detail.type || detail.type.trim() === '') {
        // #region agent log
        fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'Dashboard.jsx:330',message:'Event ignored - empty type',data:{type:detail.type},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'G'})}).catch(()=>{});
        // #endregion
        return;
      }
      
      // Only open lightbox for actual detail requests
      // Convert request types to detail types
      let lightboxType = detail.type;
      if (detail.type.includes('request')) {
        // Convert request to detail type
        lightboxType = detail.type.replace('-request', '-details');
      }
      
      // #region agent log
      fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'Dashboard.jsx:340',message:'Opening lightbox',data:{originalType:detail.type,lightboxType,hasData:!!detail.data,hasSnapshot:!!detail.snapshot,dataKeys:detail.data?Object.keys(detail.data):[]},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'G'})}).catch(()=>{});
      // #endregion
      
      // Haptic feedback
      if (navigator.vibrate) {
        navigator.vibrate(20);
      }
      
      // Close any existing lightbox first to prevent stacking
      setMobileLightbox({ isOpen: false, type: null, data: null });
      
      // Small delay to ensure clean state
      setTimeout(() => {
        const lightboxData = detail.data || detail.snapshot || {};
        
        // #region agent log
        fetch('http://localhost:7243/ingest/bec908fb-6ae0-4b85-9674-c2eeec48df17',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'Dashboard.jsx:355',message:'Setting lightbox data',data:{lightboxType,dataKeys:Object.keys(lightboxData),tradesCount:lightboxData.trades?.length||0},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'G'})}).catch(()=>{});
        // #endregion
        
        setMobileLightbox({
          isOpen: true,
          type: lightboxType,
          data: lightboxData
        });
      }, 50);
    };

    window.addEventListener('ui:details', handler);
    return () => window.removeEventListener('ui:details', handler);
  }, [isMobile]);

  // On mobile, show enhanced dashboard with sliders
  // On desktop, show the split view
  if (isMobile) {
    // Map tab IDs - default to account if not set
    const displayTab = mobileActiveTab || 'account';
    
    return (
      <>
        <main className="flex-1 flex flex-col bg-black h-full overflow-hidden pb-16 md:pb-0">
          <MobileDashboard activeTab={displayTab} />
        </main>
        <MobileTabNavigation 
          activeTab={displayTab} 
          onTabChange={useCallback((tab) => {
            setMobileActiveTab(tab);
            updateDetails({ type: tab, data: {} });
          }, [updateDetails])}
        />
        {/* Mobile Lightbox */}
        <MobileLightbox
          isOpen={mobileLightbox.isOpen}
          onClose={() => setMobileLightbox({ isOpen: false, type: null, data: null })}
          type={mobileLightbox.type}
          data={mobileLightbox.data}
        />
      </>
    );
  }

  // Desktop layout - side by side
  return (
    <main className="flex-1 flex flex-col md:flex-row bg-black h-full overflow-hidden">
      <section className="w-full md:w-3/5 p-1 flex flex-col gap-1 overflow-y-auto md:overflow-hidden h-auto md:h-full">
        <div className="bg-black border-2 border-hacker-green p-1.5 rounded-lg h-[200px] md:h-[19.2%] md:min-h-[95px] box-glow overflow-hidden flex-shrink-0">
          <AccountOverviewStrip />
        </div>
        <div className="bg-black border-2 border-hacker-green p-1.5 rounded-lg h-[200px] md:h-[19.2%] md:min-h-[95px] box-glow overflow-hidden flex-shrink-0">
          <TradesStrip />
        </div>
        <div className="bg-black border-2 border-hacker-green p-1.5 rounded-lg h-[200px] md:h-[19.2%] md:min-h-[95px] box-glow overflow-hidden flex-shrink-0">
          <MLStatusStrip />
        </div>
        <div className="bg-black border-2 border-hacker-green p-1.5 rounded-lg h-[400px] md:h-[38.4%] md:min-h-[190px] box-glow overflow-hidden flex-shrink-0">
          <RealTimeStatistics />
        </div>
      </section>

      <aside className="w-full md:w-2/5 bg-black border-t-2 md:border-t-0 md:border-l-2 border-hacker-green p-2 md:p-4 flex flex-col h-auto md:h-full overflow-y-auto md:overflow-hidden">
        <div className="mb-2 md:mb-4 flex-shrink-0">
          <MLSuggestionInput />
        </div>
        <DetailsPanel details={details} lastRequestType={lastRequestType} />
      </aside>
    </main>
  );
};

export default Dashboard;

