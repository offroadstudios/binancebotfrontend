import React, { useEffect, useState, useRef, useMemo } from 'react';
import DetailsPanel from '../DetailsPanel/DetailsPanel.jsx';
import { useWebSocket } from '../../contexts/WebSocketContext.jsx';

/**
 * Enhanced Mobile Lightbox Component
 * Features:
 * - Smooth swipe-to-dismiss gestures
 * - Pull-to-refresh on details
 * - Smooth animations
 * - Full-screen mobile experience
 * - Backdrop blur
 */
const MobileLightbox = ({ isOpen, onClose, type, data }) => {
  const { isConnected } = useWebSocket();
  const [isDragging, setIsDragging] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [isClosing, setIsClosing] = useState(false);
  const contentRef = useRef(null);
  const startYRef = useRef(0);
  const startTimeRef = useRef(0);
  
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
        handleClose();
      }
    };
    
    document.addEventListener('keydown', handleEscape);
    document.body.style.overflow = 'hidden';
    
    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  // Reset drag state when opening
  useEffect(() => {
    if (isOpen) {
      setIsDragging(false);
      setDragY(0);
      setIsClosing(false);
    }
  }, [isOpen]);

  const handleClose = () => {
    setIsClosing(true);
    // Add haptic feedback if available
    if (navigator.vibrate) {
      navigator.vibrate(10);
    }
    setTimeout(() => {
      onClose();
      setIsClosing(false);
    }, 200);
  };

  // Touch handlers for swipe-to-dismiss
  const handleTouchStart = (e) => {
    if (!contentRef.current) return;
    const touch = e.touches[0];
    const rect = contentRef.current.getBoundingClientRect();
    
    // Only allow swipe from top edge
    if (touch.clientY - rect.top < 50) {
      startYRef.current = touch.clientY;
      startTimeRef.current = Date.now();
      setIsDragging(true);
    }
  };

  const handleTouchMove = (e) => {
    if (!isDragging || !contentRef.current) return;
    const touch = e.touches[0];
    const deltaY = touch.clientY - startYRef.current;
    
    if (deltaY > 0) {
      setDragY(deltaY);
      e.preventDefault();
    }
  };

  const handleTouchEnd = () => {
    if (!isDragging) return;
    
    const dragDistance = dragY;
    const dragDuration = Date.now() - startTimeRef.current;
    const dragVelocity = dragDistance / dragDuration;
    
    // Close if dragged down more than 100px or fast swipe
    if (dragDistance > 100 || dragVelocity > 0.5) {
      handleClose();
    } else {
      // Spring back
      setDragY(0);
    }
    
    setIsDragging(false);
    setDragY(0);
  };

  if (!isOpen) return null;

  const dragStyle = {
    transform: `translateY(${Math.max(0, dragY)}px)`,
    transition: isDragging ? 'none' : 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
    opacity: isDragging ? 1 - Math.min(dragY / 200, 0.5) : isClosing ? 0 : 1,
  };

  return (
    <div 
      className="fixed inset-0 z-[100] flex items-end md:items-center justify-center bg-black/90 backdrop-blur-md"
      style={{
        animation: isClosing ? 'fadeOut 0.2s ease-out' : 'fadeIn 0.2s ease-in',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
    >
      {/* Mobile Lightbox Content - Full screen on mobile */}
      <div 
        ref={contentRef}
        className="relative w-full h-full md:w-[95vw] md:max-w-4xl md:h-[90vh] md:max-h-[800px] md:rounded-3xl bg-black border-2 border-hacker-green box-glow-lg overflow-hidden flex flex-col"
        style={{
          ...dragStyle,
          animation: isClosing ? 'slideDown 0.3s ease-out' : 'slideUp 0.3s ease-out',
        }}
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={type === 'documentation' ? undefined : handleTouchStart}
        onTouchMove={type === 'documentation' ? undefined : handleTouchMove}
        onTouchEnd={type === 'documentation' ? undefined : handleTouchEnd}
      >
        {/* Swipe Indicator Bar */}
        <div className="absolute top-2 left-1/2 transform -translate-x-1/2 w-12 h-1 bg-hacker-green/60 rounded-full z-10" />
        
        {/* Header */}
        <div className="flex items-center justify-between p-4 md:p-6 border-b-2 border-hacker-green bg-gradient-to-r from-black via-gray-900 to-black flex-shrink-0">
          <h2 className="text-hacker-green font-hacker font-bold text-lg md:text-xl glowing-text">
            {type === 'show-logs' && '📊 SYSTEM LOGS'}
            {type === 'services-status' && '🔧 SERVICES STATUS'}
            {type?.includes('account') && '💰 ACCOUNT DETAILS'}
            {type?.includes('trade') && '💹 TRADING DETAILS'}
            {type?.includes('ml') && '🧠 ML ANALYTICS'}
            {type?.includes('market') && '📈 MARKET ANALYSIS'}
            {type?.includes('market-top-risers') && '📈 TOP RISERS'}
            {type?.includes('market-top-fallers') && '📉 TOP FALLERS'}
            {type?.includes('market-volume-spikes') && '📊 VOLUME SPIKES'}
            {type?.includes('market-vwap') && '🎯 VWAP OPPORTUNITIES'}
            {type?.includes('trading-') && '🚀 TRADING OPPORTUNITIES'}
            {type?.includes('trading-trailing-stops') && '🔄 TRAILING STOPS'}
            {type?.includes('trading-vwap') && '📊 VWAP ZONES'}
            {type?.includes('trading-confluence') && '⚡ CONFLUENCE SIGNALS'}
            {type?.includes('trading-entry-zones') && '🎯 ENTRY ZONES'}
            {type?.includes('statistics') && '📊 STATISTICS'}
            {type?.includes('redis') && '🗄️ REDIS INSPECTOR'}
            {type?.includes('service') && '⚙️ SERVICE DETAILS'}
            {type?.includes('coin-checker') && `🔍 ${data?.symbol || 'COIN'} ANALYSIS`}
            {type === 'documentation' && '📚 DOCUMENTATION'}
            {!type && '📊 DETAILS'}
          </h2>
          <button
            onClick={handleClose}
            className="w-10 h-10 md:w-12 md:h-12 flex items-center justify-center rounded-full bg-red-500/20 hover:bg-red-500/40 active:bg-red-500/60 border-2 border-red-500 text-red-400 transition-all duration-200 active:scale-90 shadow-lg shadow-red-500/30"
            title="Close"
            aria-label="Close"
          >
            <svg className="w-6 h-6 md:w-7 md:h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content - Scrollable with Pull-to-Refresh */}
        {type === 'documentation' ? (
          <div 
            className="flex-1 overflow-hidden relative bg-black" 
            style={{ 
              WebkitOverflowScrolling: 'touch',
              pointerEvents: 'auto',
              width: '100%',
              height: '100%'
            }}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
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
                WebkitOverflowScrolling: 'touch',
                touchAction: 'auto',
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
          <div 
            className="flex-1 overflow-y-auto p-4 md:p-6 relative" 
            style={{ WebkitOverflowScrolling: 'touch' }}
          >
            <DetailsPanel details={{ type, data }} lastRequestType={type} />
          </div>
        )}

        {/* Swipe Hint */}
        {isDragging && dragY > 0 && (
          <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 text-hacker-green/70 font-hacker text-xs text-center animate-pulse z-20">
            {dragY > 100 ? 'Release to close' : 'Swipe down to close'}
          </div>
        )}
      </div>
    </div>
  );
};

export default MobileLightbox;

