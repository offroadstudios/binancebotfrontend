import React, { useEffect, useMemo } from 'react';
import DetailsPanel from '../DetailsPanel/DetailsPanel.jsx';
import { useWebSocket } from '../../contexts/WebSocketContext.jsx';

/**
 * Lightbox/Modal Component
 * Opens as an overlay to show detailed information
 * Closes on backdrop click or close button
 */
const Lightbox = ({ isOpen, onClose, type, data }) => {
  const { isConnected } = useWebSocket();
  
  // Determine the correct docs URL based on environment
  const docsUrl = useMemo(() => {
    const isDev = !!(import.meta && import.meta.env && import.meta.env.DEV);
    const port = window.location.port || '';
    const hostname = window.location.hostname || 'localhost';
    
    // If accessing via nginx (port 80 or no port) or production, use same origin
    const isViaNginx = port === '80' || port === '' || (!isDev && port !== '5173');
    
    if (isViaNginx) {
      // Production or via nginx - use same origin (nginx proxies /docs)
      return '/docs/documentation.html';
    } else if (isDev) {
      // Dev mode - use backend directly or rely on Vite proxy
      // Vite proxy should handle this, but fallback to direct backend
      return `http://${hostname}:3000/docs/documentation.html`;
    } else {
      // Fallback
      return '/docs/documentation.html';
    }
  }, []);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    
    document.addEventListener('keydown', handleEscape);
    document.body.style.overflow = 'hidden'; // Prevent body scroll
    
    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        // Only close if clicking the backdrop, not the content
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      style={{ animation: 'fadeIn 0.2s ease-in' }}
    >
      {/* Lightbox Content */}
      <div 
        className="relative w-[95vw] max-w-4xl h-[90vh] max-h-[800px] bg-black border-2 border-hacker-green rounded-2xl box-glow-lg overflow-hidden animate-slide-up"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        style={{ animation: 'slideUp 0.3s ease-out' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b-2 border-hacker-green bg-black/50">
          <h2 className="text-hacker-green font-hacker font-bold text-lg md:text-xl">
            {type === 'show-logs' && '📊 SYSTEM LOGS'}
            {type === 'services-status' && '🔧 SERVICES STATUS'}
            {type?.includes('account') && '💰 ACCOUNT DETAILS'}
            {type?.includes('trade') && '💹 TRADING DETAILS'}
            {type?.includes('ml') && '🧠 ML ANALYTICS'}
            {type?.includes('market') && '📈 MARKET ANALYSIS'}
            {type === 'documentation' && '📚 DOCUMENTATION'}
            {!type && '📊 DETAILS'}
          </h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-red-500/20 hover:bg-red-500/40 active:bg-red-500/60 border-2 border-red-500 text-red-400 transition-all duration-200 active:scale-90 shadow-lg shadow-red-500/30"
            title="Close"
            aria-label="Close"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="h-[calc(100%-60px)] overflow-hidden p-0 relative">
          {type === 'documentation' ? (
            <div 
              className="w-full h-full relative bg-black"
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              style={{ 
                pointerEvents: 'auto',
                width: '100%',
                height: '100%'
              }}
            >
              <iframe
                src={docsUrl}
                className="w-full h-full border-0 bg-black"
                title="Documentation"
                style={{ 
                  height: '100%',
                  width: '100%',
                  minHeight: '100%',
                  pointerEvents: 'auto',
                  border: 'none',
                  display: 'block',
                  zIndex: 1,
                  transform: 'scale(1)',
                  transformOrigin: 'top left'
                }}
                sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation allow-modals"
                allow="fullscreen"
                loading="lazy"
                scrolling="yes"
              />
            </div>
          ) : (
            <div className="h-full overflow-y-auto p-4">
              <DetailsPanel details={{ type, data }} lastRequestType={type} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Lightbox;

