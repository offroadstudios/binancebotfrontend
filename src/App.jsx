import React, { useState, useEffect } from 'react';
import Dashboard from './components/Dashboard/Dashboard.jsx';
import LoginScreen from './components/LoginScreen/LoginScreen.jsx';
import MobileTrade from './components/MobileTrade/MobileTrade.jsx';
import PKRTrade from './components/PKRTrade/PKRTrade.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import Lightbox from './components/Lightbox/Lightbox.jsx';
import DevModeIndicator from './components/DevModeIndicator.jsx';
import ServiceNotifications from './components/ServiceNotifications/ServiceNotifications.jsx';
import JadeFloatingChat from './components/JadeFloatingChat/JadeFloatingChat.jsx';
import { useAuth } from './contexts/AuthContext.jsx';
import { useWebSocket } from './contexts/WebSocketContext.jsx';
import { useNetwork } from './contexts/NetworkContext.jsx';

// Logout Button Component
const LogoutButton = () => {
  const { logout, userRole } = useAuth();

  const handleLogout = () => {
    if (confirm('Are you sure you want to logout? You will need to login again to access the dashboard.')) {
      logout();
    }
  };

  return (
    <button
      onClick={handleLogout}
      className="px-2 py-1 text-[10px] md:text-xs font-hacker border border-red-500 rounded hover:bg-red-500 hover:text-white transition-colors flex-shrink-0"
      title={`Logout (Current: ${userRole?.toUpperCase() || 'UNKNOWN'})`}
    >
      🚪 LOGOUT
    </button>
  );
};

// Mobile Trade View Component
const MobileTradeView = () => {
  React.useEffect(() => {
    // Prevent body scrolling when mobile trade is active
    document.body.style.overflow = 'hidden';
    document.body.style.height = '100vh';
    document.documentElement.style.overflow = 'hidden';
    document.documentElement.style.height = '100vh';

    return () => {
      // Restore body scrolling when leaving mobile trade
      document.body.style.overflow = '';
      document.body.style.height = '';
      document.documentElement.style.overflow = '';
      document.documentElement.style.height = '';
    };
  }, []);

  return (
    <ErrorBoundary>
      <div className="mobile-trade-container" style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100vw',
        height: '100vh',
        background: '#000',
        zIndex: 100000,
        overflow: 'hidden',
        paddingBottom: 'max(4rem, env(safe-area-inset-bottom) + 2rem)'
      }}>
        <MobileTrade />
        <JadeFloatingChat />
      </div>
    </ErrorBoundary>
  );
};

// PKR Trade View Component
const PKRTradeView = () => {
  React.useEffect(() => {
    // Prevent body scrolling when PKR trade is active
    document.body.style.overflow = 'hidden';
    document.body.style.height = '100vh';
    document.documentElement.style.overflow = 'hidden';
    document.documentElement.style.height = '100vh';

    return () => {
      // Restore body scrolling when leaving PKR trade
      document.body.style.overflow = '';
      document.body.style.height = '';
      document.documentElement.style.overflow = '';
      document.documentElement.style.height = '';
    };
  }, []);

  return (
    <ErrorBoundary>
      <div className="pkr-trade-container" style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100vw',
        height: '100vh',
        background: '#000',
        zIndex: 100000,
        overflow: 'hidden',
        paddingBottom: 'max(4rem, env(safe-area-inset-bottom) + 2rem)'
      }}>
        <PKRTrade />
        <JadeFloatingChat />
      </div>
    </ErrorBoundary>
  );
};

const App = () => {
  const { isAuthenticated, isLoading, userRole, isAdmin, canAccessMainnet, logout } = useAuth();
  const { isConnected } = useWebSocket();
  const { activeNetwork, isSwitching, switchNetwork } = useNetwork();
  const [lightbox, setLightbox] = useState({ isOpen: false, type: null, data: null });
  const [currentPath, setCurrentPath] = useState(window.location.pathname);

  // DEBUG: Force mobile trade mode for testing
  const FORCE_MOBILE_TRADE = window.location.href.includes('mobiletrade') || window.location.pathname.includes('mobiletrade');
  // DEBUG: Force PKR trade mode for testing
  const FORCE_PKR_TRADE = window.location.href.includes('pkrtrade') || window.location.pathname.includes('pkrtrade');

  // Listen for pathname changes
  useEffect(() => {
    const handleLocationChange = () => {
      const pathname = window.location.pathname;
      const href = window.location.href;
      console.log('🔍 PATH CHANGE DETECTED - pathname:', pathname, 'href:', href);
      setCurrentPath(pathname);
    };
    
    // Check pathname on mount and when it changes
    handleLocationChange();
    
    // Listen for popstate (back/forward buttons)
    window.addEventListener('popstate', handleLocationChange);
    
    // Custom event for programmatic navigation
    const handleNavigation = () => handleLocationChange();
    window.addEventListener('pushstate', handleNavigation);
    window.addEventListener('replacestate', handleNavigation);
    
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('pushstate', handleNavigation);
      window.removeEventListener('replacestate', handleNavigation);
    };
  }, []);

  // Debug: Log user role on mount
  useEffect(() => {
    if (isAuthenticated && !isLoading) {
      console.log('👤 Current user role:', userRole);
      console.log('👑 Is Admin:', isAdmin());
      console.log('🌐 Can access mainnet:', canAccessMainnet());
    }
  }, [isAuthenticated, isLoading, userRole, isAdmin, canAccessMainnet]);

  // Auto-switch guest users to testnet if on mainnet
  useEffect(() => {
    if (isAuthenticated && !isLoading && !canAccessMainnet() && activeNetwork === 'mainnet' && !isSwitching) {
      console.log('🔄 Guest user detected on mainnet, switching to testnet...');
      switchNetwork('testnet').catch(err => {
        console.error('Failed to switch guest user to testnet:', err);
      });
    }
  }, [isAuthenticated, isLoading, canAccessMainnet, activeNetwork, isSwitching, switchNetwork]);

  // Show loading state while checking authentication
  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-black">
        <div className="text-hacker-green font-hacker text-sm">
          <span className="cursor-blink">LOADING...</span>
        </div>
      </div>
    );
  }

  // Show login screen if not authenticated
  if (!isAuthenticated) {
    return (
      <ErrorBoundary>
        <LoginScreen />
      </ErrorBoundary>
    );
  }

  // Show PKR trade view if on /pkrtrade route - COMPLETELY CLEAN INTERFACE
  if (FORCE_PKR_TRADE) {
    console.log('🔥 PKR TRADE ROUTE ACTIVATED - ISOLATED VIEW - PATH:', currentPath, 'FULL URL:', window.location.href);
    return <PKRTradeView />;
  }

  // Show mobile trade view if on /mobiletrade route - COMPLETELY CLEAN INTERFACE
  if (FORCE_MOBILE_TRADE) {
    console.log('🔥 MOBILE TRADE ROUTE ACTIVATED - ISOLATED VIEW - PATH:', currentPath, 'FULL URL:', window.location.href);
    return <MobileTradeView />;
  }

  // Show main dashboard if authenticated
  console.log('🏠 MAIN DASHBOARD ROUTE - PATH:', currentPath);
  return (
    <ErrorBoundary>
      <div className="h-screen flex flex-col bg-black">
      {/* Service Notifications - Display at top */}
      <ServiceNotifications />
      {/* Readonly Mode Notice */}
      {!isAdmin() && userRole === 'readonly' && (
        <div className="bg-yellow-500/20 border-b-2 border-yellow-500 p-2 text-center">
          <div className="text-yellow-400 text-xs md:text-sm font-hacker flex items-center justify-center gap-2 flex-wrap">
            <span>⚠️</span>
            <span>VIEW-ONLY MODE: You are logged in as READONLY. Numbers are masked (showing ****) and controls are disabled.</span>
            <span>→</span>
            <button
              onClick={() => {
                if (confirm('Logout and login as ADMIN with password "SOLANA" to see REAL data (unmasked) and enable controls?')) {
                  logout();
                }
              }}
              className="px-2 py-1 text-xs font-hacker border border-yellow-500 rounded hover:bg-yellow-500 hover:text-black transition-colors"
            >
              LOGIN AS ADMIN (SOLANA)
            </button>
          </div>
        </div>
      )}
      <header className="bg-black border-b-2 border-hacker-green p-2 md:p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-2 md:gap-0 h-auto md:h-16">
          <div className="flex flex-col md:flex-row items-start md:items-center gap-2 md:gap-0">
          <h1 className="text-hacker-green text-sm md:text-xl font-bold font-hacker">⚡ JD's World of Crypto</h1>
          <div className="text-hacker-green font-hacker text-xs">
              <div className="flex items-center gap-2">
                <span>&gt;</span>
                <span className="cursor-blink">SYSTEM_ONLINE</span>
              </div>
            </div>
          </div>
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Admin Badge - Always visible, shows role */}
          <button
            className={`px-2 md:px-3 py-1 text-xs font-hacker border rounded transition-all duration-200 active:scale-95 flex items-center gap-1 ${
              isAdmin() 
                ? 'border-yellow-500 bg-yellow-500/20 text-yellow-400 hover:bg-yellow-500 hover:text-black' 
                : 'border-gray-600 bg-gray-800/20 text-gray-500 cursor-default'
            }`}
            title={isAdmin() ? "Admin Access - Full Control" : `Current Role: ${userRole.toUpperCase()}`}
            disabled={!isAdmin()}
          >
            <span className="text-sm">👑</span>
            <span className="hidden md:inline">{isAdmin() ? 'ADMIN' : userRole.toUpperCase()}</span>
          </button>
          
          {/* Network Switch - Testnet/Mainnet */}
          <div className="flex items-center gap-1 border border-hacker-green rounded px-2 py-1">
            <button
              onClick={async () => {
                if (activeNetwork === 'mainnet' || isSwitching) return;
                // Check if user can access mainnet
                if (!canAccessMainnet()) {
                  alert('⚠️ Guest users can only access TESTNET. Please login as admin to access MAINNET.');
                  return;
                }
                try {
                  await switchNetwork('mainnet');
                } catch (error) {
                  console.error('Failed to switch to mainnet:', error);
                }
              }}
              disabled={isSwitching || activeNetwork === 'mainnet' || !canAccessMainnet()}
              className={`px-2 py-0.5 text-[10px] md:text-xs font-hacker transition-all duration-200 active:scale-95 font-bold ${
                activeNetwork === 'mainnet'
                  ? 'bg-hacker-green text-black border border-hacker-green'
                  : canAccessMainnet()
                  ? 'text-hacker-green hover:bg-hacker-green/20 border border-transparent'
                  : 'text-gray-500 cursor-not-allowed opacity-50 border border-transparent'
              } ${isSwitching ? 'opacity-50 cursor-not-allowed' : ''}`}
              title={
                !canAccessMainnet() 
                  ? 'Guest users cannot access MAINNET' 
                  : activeNetwork === 'mainnet' 
                  ? 'Currently on MAINNET' 
                  : 'Switch to MAINNET'
              }
            >
              {isSwitching && activeNetwork !== 'mainnet' ? '...' : 'MAIN'}
            </button>
            <span className="text-hacker-green/50">|</span>
            <button
              onClick={async () => {
                if (activeNetwork === 'testnet' || isSwitching) return;
                try {
                  await switchNetwork('testnet');
                } catch (error) {
                  console.error('Failed to switch to testnet:', error);
                }
              }}
              disabled={isSwitching || activeNetwork === 'testnet'}
              className={`px-2 py-0.5 text-[10px] md:text-xs font-hacker transition-all duration-200 active:scale-95 font-bold ${
                activeNetwork === 'testnet'
                  ? 'bg-yellow-500 text-black border border-yellow-500'
                  : 'text-yellow-400 hover:bg-yellow-500/20 border border-transparent'
              } ${isSwitching ? 'opacity-50 cursor-not-allowed' : ''}`}
              title={activeNetwork === 'testnet' ? 'Currently on TESTNET' : 'Switch to TESTNET'}
            >
              {isSwitching && activeNetwork !== 'testnet' ? '...' : 'TEST'}
            </button>
          </div>
          
          {/* Status Indicator */}
          <div 
            className={`font-hacker text-xs md:text-sm ${isConnected ? 'text-hacker-green' : 'text-red-400'} flex-shrink-0 flex items-center gap-1 cursor-pointer`}
            onClick={() => {
              // Force connection check on click
              const dataStream = require('./services/dataStream.js').default;
              if (dataStream.socket) {
                if (!dataStream.socket.connected) {
                  console.log('🔌 Manual reconnection attempt...');
                  dataStream.socket.connect();
                } else {
                  console.log('🔌 Socket is connected, status:', dataStream.socket.connected);
                }
              }
            }}
            title={isConnected ? 'Connected - Click to check status' : 'Disconnected - Click to reconnect'}
          >
            <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-hacker-green animate-pulse' : 'bg-red-400'}`}></span>
            <span>{isConnected ? 'ONLINE' : 'OFFLINE'}</span>
          </div>
          
          {/* Action Buttons - Logs, Services */}
          <button
            id="log-viewer-button"
            type="button"
            className="px-2 md:px-3 py-1 text-xs font-hacker border border-hacker-green rounded hover:bg-hacker-green hover:text-black transition-all duration-200 active:scale-95 flex items-center gap-1 cursor-pointer"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              
              console.log('LOG button clicked! Opening log viewer in new window...');
              
              try {
                // Always use the nginx origin (port 80) - remove any port from origin
                const hostname = window.location.hostname;
                const protocol = window.location.protocol;
                // Use port 80 for nginx, or no port if default HTTP/HTTPS
                const origin = `${protocol}//${hostname}`;
                const logViewerUrl = `${origin}/logs`;
                
                console.log('LOG button clicked - Opening log viewer at:', logViewerUrl);
                console.log('Original origin was:', window.location.origin);
                
                // Try to open in new tab/window (simpler, less likely to be blocked)
                const newWindow = window.open(logViewerUrl, '_blank');
                
                // Check if popup was blocked
                if (!newWindow || newWindow.closed) {
                  console.warn('Popup may be blocked, opening in current window');
                  // Open in current window as fallback
                  window.location.href = logViewerUrl;
                } else {
                  // Window opened successfully
                  console.log('Log viewer opened in new window');
                  newWindow.focus();
                }
              } catch (error) {
                console.error('Error opening log viewer:', error);
                // Fallback: open in current window with corrected origin
                const hostname = window.location.hostname;
                const protocol = window.location.protocol;
                window.location.href = `${protocol}//${hostname}/logs`;
              }
            }}
            title="View System Logs (Opens in new window)"
          >
            <span className="text-sm">📊</span>
            <span className="hidden md:inline">LOG</span>
          </button>
          
          <button
            className="px-2 md:px-3 py-1 text-xs font-hacker border border-hacker-green rounded hover:bg-hacker-green hover:text-black transition-all duration-200 active:scale-95 flex items-center gap-1"
            onClick={() => setLightbox({ isOpen: true, type: 'services-status', data: null })}
            title="View Services Status"
          >
            <span className="text-sm">🔧</span>
            <span className="hidden md:inline">SERVICES</span>
          </button>
          
          {/* Documentation Button - Opens in lightbox */}
          <button
            className="px-2 md:px-3 py-1 text-xs font-hacker border border-hacker-green rounded hover:bg-hacker-green hover:text-black transition-all duration-200 active:scale-95 flex items-center gap-1"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setLightbox({ isOpen: true, type: 'documentation', data: null });
            }}
            title="Open Documentation"
            aria-label="Open Documentation"
          >
            <span className="text-sm">📚</span>
            <span className="hidden md:inline">DOCS</span>
          </button>
          
          {/* Logout Button - Smaller */}
          <LogoutButton />
        </div>
      </header>
        <ErrorBoundary>
          <Dashboard />
        </ErrorBoundary>

        <DevModeIndicator />
        <JadeFloatingChat />

        {/* Lightbox Modal */}
        <Lightbox
          isOpen={lightbox.isOpen}
          onClose={() => setLightbox({ isOpen: false, type: null, data: null })}
          type={lightbox.type}
          data={lightbox.data}
        />
      </div>
    </ErrorBoundary>
  );
};

export default App;