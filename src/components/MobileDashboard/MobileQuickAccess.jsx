import React, { useState } from 'react';

/**
 * Mobile Quick Access Drawer
 * Provides quick access to common features via a swipeable drawer
 */
const MobileQuickAccess = ({ isOpen, onClose }) => {
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startYRef = React.useRef(0);

  const quickActions = [
    {
      id: 'logs',
      label: 'System Logs',
      icon: '📊',
      action: () => {
        window.dispatchEvent(new CustomEvent('ui:details', {
          detail: { type: 'show-logs', data: {} }
        }));
        onClose();
      }
    },
    {
      id: 'services',
      label: 'Services',
      icon: '🔧',
      action: () => {
        window.dispatchEvent(new CustomEvent('ui:details', {
          detail: { type: 'services-status', data: {} }
        }));
        onClose();
      }
    },
    {
      id: 'redis',
      label: 'Redis Inspector',
      icon: '🗄️',
      action: () => {
        window.dispatchEvent(new CustomEvent('ui:details', {
          detail: { type: 'redis-inspector', data: {} }
        }));
        onClose();
      }
    },
    {
      id: 'ml-chat',
      label: 'Ask Jade',
      icon: '💬',
      action: () => {
        window.dispatchEvent(new CustomEvent('ui:details', {
          detail: { type: 'ml-chat', data: {} }
        }));
        onClose();
      }
    },
    {
      id: 'system-health',
      label: 'System Health',
      icon: '🏥',
      action: () => {
        window.dispatchEvent(new CustomEvent('ui:details', {
          detail: { type: 'system-health', data: {} }
        }));
        onClose();
      }
    },
    {
      id: 'trade-analysis',
      label: 'Trade Analysis',
      icon: '🤖',
      action: () => {
        window.dispatchEvent(new CustomEvent('ui:details', {
          detail: { type: 'trade-analysis', data: {} }
        }));
        onClose();
      }
    },
    {
      id: 'top50',
      label: 'Top 50 Coins',
      icon: '📈',
      action: () => {
        window.dispatchEvent(new CustomEvent('ui:details', {
          detail: { type: 'top50-details', data: {} }
        }));
        onClose();
      }
    },
    {
      id: 'documentation',
      label: 'Documentation',
      icon: '📚',
      action: () => {
        window.dispatchEvent(new CustomEvent('ui:details', {
          detail: { type: 'documentation', data: {} }
        }));
        onClose();
      }
    },
  ];

  const handleTouchStart = (e) => {
    const touch = e.touches[0];
    startYRef.current = touch.clientY;
    setIsDragging(true);
  };

  const handleTouchMove = (e) => {
    if (!isDragging) return;
    const touch = e.touches[0];
    const deltaY = touch.clientY - startYRef.current;
    
    if (deltaY > 0) {
      setDragY(deltaY);
      e.preventDefault();
    }
  };

  const handleTouchEnd = () => {
    if (dragY > 100) {
      onClose();
    } else {
      setDragY(0);
    }
    setIsDragging(false);
    setDragY(0);
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-[90] flex items-end justify-center bg-black/80 backdrop-blur-sm"
      onClick={onClose}
      style={{ animation: 'fadeIn 0.2s ease-in' }}
    >
      <div
        className="w-full max-h-[60vh] bg-black border-t-2 border-hacker-green rounded-t-3xl box-glow-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{
          transform: `translateY(${Math.max(0, dragY)}px)`,
          transition: isDragging ? 'none' : 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      >
        {/* Swipe Indicator */}
        <div className="absolute top-2 left-1/2 transform -translate-x-1/2 w-12 h-1 bg-hacker-green/60 rounded-full" />
        
        {/* Header */}
        <div className="p-4 border-b border-hacker-green/30">
          <h3 className="text-hacker-green font-hacker font-bold text-lg">Quick Access</h3>
        </div>

        {/* Actions Grid */}
        <div className="p-4 grid grid-cols-2 gap-3 overflow-y-auto max-h-[50vh]">
          {quickActions.map((action) => (
            <button
              key={action.id}
              onClick={() => {
                if (navigator.vibrate) navigator.vibrate(20);
                action.action();
              }}
              className="flex flex-col items-center justify-center p-4 border-2 border-hacker-green/30 rounded-xl bg-black hover:bg-hacker-green/10 active:bg-hacker-green/20 transition-all active:scale-90 hover:scale-105 hover:border-hacker-green/60 hover:shadow-lg hover:shadow-hacker-green/30"
            >
              <span className="text-3xl mb-2 transition-transform duration-200">{action.icon}</span>
              <span className="text-hacker-green font-hacker text-xs font-bold text-center">
                {action.label}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default MobileQuickAccess;

