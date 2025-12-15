import React, { useEffect, useState } from 'react';

/**
 * Dev Mode Indicator
 * Shows when running in development mode with HMR active
 */
const DevModeIndicator = () => {
  const [isDev, setIsDev] = useState(false);
  const [hmrStatus, setHmrStatus] = useState('connecting');

  useEffect(() => {
    // Check if we're in dev mode
    const isDevelopment = import.meta.env.DEV;
    setIsDev(isDevelopment);

    if (!isDevelopment) return;

    // Listen for Vite HMR updates
    if (import.meta.hot) {
      import.meta.hot.on('vite:beforeUpdate', () => {
        setHmrStatus('updating');
        setTimeout(() => setHmrStatus('ready'), 100);
      });

      import.meta.hot.on('vite:afterUpdate', () => {
        setHmrStatus('ready');
      });

      setHmrStatus('ready');
    } else {
      setHmrStatus('no-hmr');
    }
  }, []);

  if (!isDev) return null;

  const getStatusColor = () => {
    switch (hmrStatus) {
      case 'ready': return 'bg-green-500';
      case 'updating': return 'bg-yellow-500 animate-pulse';
      case 'connecting': return 'bg-blue-500';
      default: return 'bg-gray-500';
    }
  };

  const getStatusText = () => {
    switch (hmrStatus) {
      case 'ready': return 'HMR ACTIVE - Changes appear instantly';
      case 'updating': return 'HMR UPDATING...';
      case 'connecting': return 'HMR CONNECTING...';
      default: return 'HMR UNAVAILABLE';
    }
  };

  return (
    <div className="fixed top-0 left-0 right-0 z-50 pointer-events-none">
      <div className={`${getStatusColor()} text-white text-xs px-3 py-1 text-center font-mono`}>
        🔥 DEV MODE: {getStatusText()}
        {hmrStatus === 'ready' && (
          <span className="ml-2 text-xxs opacity-75">
            (Hard refresh: Ctrl+Shift+R / Cmd+Shift+R if stuck)
          </span>
        )}
      </div>
    </div>
  );
};

export default DevModeIndicator;






