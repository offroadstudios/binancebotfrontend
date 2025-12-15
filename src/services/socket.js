
import { io } from 'socket.io-client';

// Singleton Socket.io client instance
class SocketService {
  constructor() {
    this.socket = null;
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000;
    this.eventListeners = new Map();
    this.pendingEmits = [];
  }

  // Notify local subscribers of custom lifecycle events (not sent to server)
  _notify(event, payload) {
    const set = this.eventListeners.get(event);
    if (set && set.size) {
      set.forEach(cb => {
        try { cb(payload); } catch {}
      });
    }
  }

  connect() {
    if (this.socket?.connected) {
      return this.socket;
    }

    // Resolve backend URL for dev (bypass Vite WS proxy) or use same-origin in prod
    const isDev = !!(import.meta && import.meta.env && import.meta.env.DEV);
    const envUrl = (import.meta && import.meta.env && import.meta.env.VITE_BACKEND_URL) || '';
    
    // Try multiple connection strategies for WSL compatibility
    let backendUrl;
    const hostname = window.location.hostname || 'localhost';
    const port = window.location.port || '';
    
    // Detect if we're accessing via nginx (port 80 or no port) vs direct Vite dev server (port 5173)
    const isViaNginx = port === '80' || port === '' || (!isDev && port !== '5173');
    
    if (envUrl) {
      backendUrl = envUrl;
    } else if (isViaNginx) {
      // When accessing via nginx (port 80), use same origin since nginx proxies Socket.IO
      // This works for both production builds and dev mode accessed through nginx
      backendUrl = undefined; // Same origin
      console.log(`🔌 Using same-origin Socket.IO connection (via nginx proxy on port ${port || 80})`);
    } else if (isDev) {
      // Direct Vite dev server access (port 5173)
      // If accessing via localhost, connect directly to backend on port 3000
      // If accessing via IP, connect to backend on same IP:3000
      if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '') {
        backendUrl = 'http://localhost:3000';
      } else {
        // Use the same hostname but port 3000 for backend
        // This allows accessing via IP (e.g., 52.184.80.132:3000)
        backendUrl = `http://${hostname}:3000`;
      }
      console.log(`🔌 Attempting Socket.IO connection to: ${backendUrl}`);
    } else {
      // Production build (not via nginx)
      backendUrl = undefined; // Same origin
      console.log(`🔌 Using same-origin Socket.IO connection`);
    }

    this.socket = io(backendUrl, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      upgrade: true,
      rememberUpgrade: true,
      compression: true,
      reconnectionDelayMax: 10000,
      reconnectionAttempts: this.maxReconnectAttempts,
      timeout: 20000,
      withCredentials: false,
    });

    this.setupEventHandlers();
    return this.socket;
  }

  setupEventHandlers() {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('🔌 Connected to server');
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this._notify('connection', { connected: true });
      // Flush any queued emits (newest first to prioritize recent intent)
      try {
        const now = Date.now();
        const fresh = this.pendingEmits.filter(e => now - e.ts < 15000); // 15s TTL
        this.pendingEmits = [];
        for (const item of fresh.reverse()) {
          try { this.socket.emit(item.event, item.data); } catch {}
        }
      } catch {}
      
      // Small delay to ensure server is ready, then request data
      setTimeout(() => {
        if (this.socket?.connected) {
          try {
            this.socket.emit('getStatus');
            this.socket.emit('getMarketVolumeLists');
            this.socket.emit('getMLAccuracyDetails');
          } catch {}
        }
      }, 500);
    });

    this.socket.on('disconnect', (reason) => {
      console.log('🔌 Disconnected from server:', reason);
      this.isConnected = false;
      this._notify('connection', { connected: false, reason });
    });

    this.socket.on('connect_error', (error) => {
      console.error('🔌 Connection error:', error);
      console.error('🔌 Attempting to connect to:', this.socket?.io?.uri || 'unknown');
      this.reconnectAttempts++;
      this._notify('connection', { connected: false, error });
    });

    this.socket.on('reconnect', (attemptNumber) => {
      console.log('🔌 Reconnected after', attemptNumber, 'attempts');
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this._notify('connection', { connected: true, attemptNumber });
    });

    this.socket.on('reconnect_error', (error) => {
      console.error('🔌 Reconnection error:', error);
    });

    this.socket.on('reconnect_failed', () => {
      console.error('🔌 Reconnection failed after', this.maxReconnectAttempts, 'attempts');
      this._notify('connection', { connected: false, failed: true });
    });
  }

  // Subscribe to an event
  subscribe(event, callback) {
    if (!this.socket) {
      this.connect();
    }

    this.socket.on(event, callback);
    
    // Store listener for cleanup
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, new Set());
    }
    this.eventListeners.get(event).add(callback);

    // Return unsubscribe function
    return () => {
      this.socket?.off(event, callback);
      this.eventListeners.get(event)?.delete(callback);
    };
  }

  // Emit an event
  emit(event, data) {
    if (this.socket?.connected) {
      this.socket.emit(event, data);
      return;
    }
    // Queue emit until connected
    // Only log warnings for non-critical events (reduce console spam)
    const silentEvents = ['getStatus', 'getMarketVolumeLists', 'getMLAccuracyDetails'];
    try {
      this.pendingEmits.push({ event, data, ts: Date.now() });
      // Cap queue size
      if (this.pendingEmits.length > 50) {
        this.pendingEmits = this.pendingEmits.slice(-50);
      }
      // Only warn for non-silent events to reduce console spam
      if (!silentEvents.includes(event)) {
        console.warn('Socket not connected, queued emit:', event);
      }
    } catch {
      if (!silentEvents.includes(event)) {
        console.warn('Socket not connected, cannot emit:', event);
      }
    }
  }

  // Get connection status
  getConnectionStatus() {
    return {
      connected: this.isConnected,
      socket: this.socket,
      reconnectAttempts: this.reconnectAttempts,
    };
  }

  // Disconnect
  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
    }
  }

  // Cleanup all listeners
  cleanup() {
    if (this.socket) {
      this.eventListeners.forEach((callbacks, event) => {
        callbacks.forEach(callback => {
          this.socket.off(event, callback);
        });
      });
      this.eventListeners.clear();
    }
  }
}

// Export singleton instance
export const socketService = new SocketService();
export default socketService;
