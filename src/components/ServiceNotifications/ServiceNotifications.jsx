import React, { useState, useEffect } from 'react';
import { useWebSocket } from '../../contexts/WebSocketContext.jsx';

/**
 * Service Notifications Component
 * Displays intelligent AI-powered notifications at the top of the dashboard
 * when services go down or recover
 */
const ServiceNotifications = () => {
  const { socketService } = useWebSocket();
  const [notifications, setNotifications] = useState([]);
  const [expandedNotifications, setExpandedNotifications] = useState(new Set());

  useEffect(() => {
    if (!socketService || !socketService.socket) return;

    const socket = socketService.socket;

    // Listen for service notifications
    const handleServiceNotification = (notification) => {
      console.log('🔔 Received service notification:', notification);
      
      setNotifications(prev => {
        // Remove old notifications for the same service (keep only latest)
        const filtered = prev.filter(n => n.serviceKey !== notification.serviceKey || n.id === notification.id);
        
        // Add new notification at the beginning
        return [notification, ...filtered].slice(0, 10); // Keep max 10 notifications
      });

      // Auto-expand error notifications
      if (notification.severity === 'error') {
        setExpandedNotifications(prev => new Set(prev).add(notification.id));
      }

      // Auto-remove success notifications after 10 seconds
      if (notification.severity === 'success') {
        setTimeout(() => {
          setNotifications(prev => prev.filter(n => n.id !== notification.id));
        }, 10000);
      }
    };

    socket.on('serviceNotification', handleServiceNotification);

    return () => {
      socket.off('serviceNotification', handleServiceNotification);
    };
  }, [socketService]);

  // Remove notifications older than 5 minutes
  useEffect(() => {
    const interval = setInterval(() => {
      const fiveMinutesAgo = Date.now() - (5 * 60 * 1000);
      setNotifications(prev => prev.filter(n => n.timestamp > fiveMinutesAgo));
    }, 60000); // Check every minute

    return () => clearInterval(interval);
  }, []);

  const toggleExpand = (id) => {
    setExpandedNotifications(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  const dismissNotification = (id) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
    setExpandedNotifications(prev => {
      const newSet = new Set(prev);
      newSet.delete(id);
      return newSet;
    });
  };

  if (notifications.length === 0) return null;

  // Adjust padding to account for header
  return (
    <>
    <div className="fixed top-0 left-0 right-0 z-50 bg-black/95 border-b-2 border-hacker-green p-2 space-y-2 max-h-64 overflow-y-auto" style={{ marginTop: '0' }}>
      {notifications.map((notification) => {
        const isExpanded = expandedNotifications.has(notification.id);
        const severityColors = {
          error: 'border-red-500 bg-red-500/10 text-red-400',
          warning: 'border-yellow-500 bg-yellow-500/10 text-yellow-400',
          success: 'border-green-500 bg-green-500/10 text-green-400'
        };
        const severityIcons = {
          error: '🚨',
          warning: '⚠️',
          success: '✅'
        };

        return (
          <div
            key={notification.id}
            className={`border-2 rounded-lg p-3 ${severityColors[notification.severity]} animate-pulse`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-lg">{severityIcons[notification.severity]}</span>
                  <span className="font-hacker font-bold text-sm">
                    {notification.serviceName}
                  </span>
                  <span className="text-xs opacity-75">
                    {new Date(notification.timestamp).toLocaleTimeString()}
                  </span>
                  {notification.downtime && (
                    <span className="text-xs opacity-75">
                      (Down for {Math.floor(notification.downtime / 60)}m {notification.downtime % 60}s)
                    </span>
                  )}
                </div>
                
                <div className="font-hacker text-sm mb-2">
                  {notification.message}
                </div>

                {isExpanded && (
                  <div className="mt-3 space-y-2 border-t border-current/20 pt-2">
                    {notification.impact && (
                      <div className="text-xs opacity-90">
                        <span className="font-bold">Impact:</span> {notification.impact}
                      </div>
                    )}
                    
                    {notification.proposedFix && (
                      <div className="bg-black/30 rounded p-2 border border-current/30">
                        <div className="text-xs font-bold mb-1">💡 AI-Proposed Fix:</div>
                        <div className="text-xs opacity-90 whitespace-pre-wrap">
                          {notification.proposedFix}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1 flex-shrink-0">
                <button
                  onClick={() => toggleExpand(notification.id)}
                  className="px-2 py-1 text-xs font-hacker border border-current/50 rounded hover:bg-current/20 transition-colors"
                  title={isExpanded ? 'Collapse' : 'Expand for details'}
                >
                  {isExpanded ? '▲' : '▼'}
                </button>
                <button
                  onClick={() => dismissNotification(notification.id)}
                  className="px-2 py-1 text-xs font-hacker border border-current/50 rounded hover:bg-current/20 transition-colors"
                  title="Dismiss"
                >
                  ✕
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
    <div className="h-20 md:h-24" aria-hidden />
    </>
  );
};

export default ServiceNotifications;

