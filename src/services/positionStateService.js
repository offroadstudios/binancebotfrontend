/**
 * Position State Service (Frontend)
 * 
 * CRITICAL: Frontend ONLY renders - no calculations, no direct Binance calls
 * - Fetches state from REST /api/positions/active (single source of truth)
 * - Polls backend every 2 seconds for updates
 * - No delta events - backend is authoritative
 * - No PnL calculations (all computed server-side)
 * - No mark price calculations (all computed server-side)
 */

class PositionStateService {
  constructor(socketService) {
    this.socketService = socketService;
    this.positions = new Map(); // symbol -> position
    this.listeners = new Set();
    this.network = 'MAINNET';
    this.pollInterval = null;
    this.pollIntervalMs = 2000; // Poll every 2 seconds
    this.isPolling = false;
  }

  /**
   * Initialize - start polling backend for positions
   */
  async initialize(network = 'MAINNET') {
    this.network = network;
    await this.fetchPositions();
    this.startPolling();
  }

  /**
   * Start polling backend for position updates
   */
  startPolling() {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
    }
    
    this.pollInterval = setInterval(() => {
      if (!this.isPolling) {
        this.fetchPositions().catch(err => {
          console.error('❌ Error polling positions:', err);
        });
      }
    }, this.pollIntervalMs);
    
    console.log(`✅ PositionStateService: Started polling backend every ${this.pollIntervalMs}ms`);
  }

  /**
   * Stop polling
   */
  stopPolling() {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
  }

  /**
   * Fetch positions from REST API (authoritative source - backend is single source of truth)
   */
  async fetchPositions() {
    if (this.isPolling) return; // Prevent concurrent fetches
    
    this.isPolling = true;
    try {
      const networkParam = this.network === 'TESTNET' ? 'TESTNET' : 'MAINNET';
      const response = await fetch(`/api/positions/active?network=${networkParam}&_t=${Date.now()}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache'
        }
      });
      
      if (!response.ok) {
        throw new Error(`Failed to fetch positions: ${response.statusText}`);
      }
      
      const data = await response.json();
      const positions = Array.isArray(data.positions) ? data.positions : [];
      
      // CRITICAL: Always replace entire state with backend data (no deltas, no merging)
      // Backend is single source of truth
      const previousCount = this.positions.size;
      const previousSymbols = new Set(this.positions.keys());
      
      this.positions.clear();
      
      for (const pos of positions) {
        if (pos.symbol) {
          this.positions.set(pos.symbol, pos);
        }
      }
      
      // CRITICAL: Always notify listeners when positions are fetched (even if count is same)
      // This ensures PnL updates are reflected in real-time
      const countChanged = previousCount !== this.positions.size;
      const hasPositions = this.positions.size > 0;
      
      // Always notify if we have positions (to update PnL, prices, etc.)
      // Also notify if count changed (positions added/removed)
      if (hasPositions || countChanged) {
        this.notifyListeners();
        if (countChanged) {
          console.log(`✅ PositionStateService: Updated from backend - ${this.positions.size} positions (was ${previousCount})`);
        } else if (hasPositions) {
          // Log PnL updates for debugging
          const totalPnL = positions.reduce((sum, p) => sum + (Number(p.pnl || 0)), 0);
          console.log(`🔄 PositionStateService: PnL updated - Total PnL: $${totalPnL.toFixed(2)}`);
        }
      }
    } catch (error) {
      console.error('❌ Error fetching positions from backend:', error);
    } finally {
      this.isPolling = false;
    }
  }

  /**
   * Get all active positions
   */
  getAllPositions() {
    return Array.from(this.positions.values());
  }

  /**
   * Get position by symbol
   */
  getPosition(symbol) {
    return this.positions.get(symbol) || null;
  }

  /**
   * Subscribe to position updates
   */
  subscribe(callback) {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }

  /**
   * Notify all listeners of position changes
   */
  notifyListeners() {
    const positions = this.getAllPositions();
    for (const listener of this.listeners) {
      try {
        listener(positions);
      } catch (error) {
        console.error('Error in position listener:', error);
      }
    }
  }

  /**
   * Update network
   */
  async setNetwork(network) {
    this.network = network;
    await this.fetchPositions();
  }
}

// Singleton instance
let instance = null;

export function getPositionStateService(socketService) {
  if (!instance) {
    instance = new PositionStateService(socketService);
  }
  return instance;
}

export default PositionStateService;

