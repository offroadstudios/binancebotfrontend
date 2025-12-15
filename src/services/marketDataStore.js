/**
 * Centralized Market Data Store
 * SINGLE SOURCE OF TRUTH for all market-related data
 * Ensures consistency across all market components
 * 
 * Features:
 * - Centralized API calls for market data
 * - Automatic polling with configurable intervals
 * - Top risers, fallers, volume spikes, VWAP opportunities
 * - Efficient updates (no duplicate requests)
 */

class MarketDataStore {
  constructor() {
    this.listeners = new Map(); // event -> Set of callbacks
    this.data = {
      topRisers: [],
      topFallers: [],
      volumeSpikes: [],
      vwapOpportunities: [],
      marketSnapshot: null,
      timestamp: Date.now(),
    };
    
    this.pollInterval = null;
    this.isPolling = false;
  }
  
  /**
   * Start the store (begin polling)
   */
  start() {
    if (this.isPolling) return;
    
    this.isPolling = true;
    
    // Initial fetch
    this.fetchAllMarketData();
    
    // Poll every 15 seconds (market data changes frequently)
    this.pollInterval = setInterval(() => {
      this.fetchAllMarketData();
    }, 15000);
  }
  
  /**
   * Fetch all market data from APIs
   */
  async fetchAllMarketData() {
    try {
      // Fetch all market data in parallel
      const [risersRes, fallersRes, vwapRes, snapshotRes] = await Promise.all([
        fetch('/api/data/top-performers?type=risers&limit=10').catch(() => null),
        fetch('/api/data/top-performers?type=fallers&limit=10').catch(() => null),
        fetch('/api/trading/vwap').catch(() => null),
        fetch('/api/data/market-snapshot').catch(() => null),
      ]);
      
      // Process top risers
      if (risersRes?.ok) {
        try {
          const risersData = await risersRes.json();
          const topRisers = this.normalizeArray(risersData, 'risers', 'data');
          this.updateData({ topRisers });
        } catch (error) {
          console.debug('MarketDataStore: Error parsing top risers:', error);
        }
      }
      
      // Process top fallers
      if (fallersRes?.ok) {
        try {
          const fallersData = await fallersRes.json();
          const topFallers = this.normalizeArray(fallersData, 'fallers', 'data');
          this.updateData({ topFallers });
        } catch (error) {
          console.debug('MarketDataStore: Error parsing top fallers:', error);
        }
      }
      
      // Process VWAP opportunities
      if (vwapRes?.ok) {
        try {
          const vwapData = await vwapRes.json();
          const opportunities = [];
          if (vwapData.vwapData) {
            Object.keys(vwapData.vwapData).forEach(symbol => {
              const vwap = vwapData.vwapData[symbol];
              if (vwap && vwap.priceDistance !== null && Math.abs(vwap.priceDistance) < 0.5) {
                opportunities.push({
                  symbol,
                  vwap: vwap.vwap,
                  priceDistance: vwap.priceDistance,
                  aboveVWAP: vwap.aboveVWAP,
                  belowVWAP: vwap.belowVWAP
                });
              }
            });
          }
          this.updateData({ 
            vwapOpportunities: opportunities,
            vwapCount: opportunities.length 
          });
        } catch (error) {
          console.debug('MarketDataStore: Error parsing VWAP:', error);
        }
      }
      
      // Process market snapshot
      if (snapshotRes?.ok) {
        try {
          const snapshotData = await snapshotRes.json();
          const volumeSpikes = this.normalizeArray(snapshotData, 'volumeSpikes', 'spikes');
          this.updateData({ 
            marketSnapshot: snapshotData,
            volumeSpikes 
          });
        } catch (error) {
          console.debug('MarketDataStore: Error parsing market snapshot:', error);
        }
      }
    } catch (error) {
      console.debug('MarketDataStore: Error fetching market data:', error);
    }
  }
  
  /**
   * Normalize array data from different response formats
   */
  normalizeArray(data, ...keys) {
    if (!data) return [];
    if (Array.isArray(data)) return data;
    
    // Try each key
    for (const key of keys) {
      if (Array.isArray(data[key])) return data[key];
    }
    
    // Check if it's an object with array values
    if (typeof data === 'object' && data.constructor === Object) {
      const values = Object.values(data);
      if (values.length > 0 && Array.isArray(values[0])) return values[0];
    }
    
    return [];
  }
  
  /**
   * Update data and notify listeners
   */
  updateData(updates) {
    const previousData = { ...this.data };
    
    this.data = {
      ...this.data,
      ...updates,
      timestamp: Date.now(),
    };
    
    // Emit update event to all listeners
    this._notify('update', {
      data: this.data,
      previousData,
      updates,
    });
  }
  
  /**
   * Get current market data
   */
  getData() {
    return { ...this.data };
  }
  
  /**
   * Get specific value
   */
  getValue(key) {
    return this.data[key];
  }
  
  /**
   * Subscribe to updates
   */
  addEventListener(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);
  }
  
  /**
   * Unsubscribe from updates
   */
  removeEventListener(event, callback) {
    const listeners = this.listeners.get(event);
    if (listeners) {
      listeners.delete(callback);
    }
  }
  
  /**
   * Notify listeners
   */
  _notify(event, payload) {
    const listeners = this.listeners.get(event);
    if (listeners) {
      listeners.forEach(cb => {
        try { cb(payload); } catch (e) { console.error('[MarketDataStore] listener error', e); }
      });
    }
  }
  
  /**
   * Stop polling and cleanup
   */
  stop() {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
    
    this.isPolling = false;
    this.listeners.clear();
  }
  
  /**
   * Refresh data manually
   */
  refreshData() {
    this.fetchAllMarketData();
  }
}

// Create singleton instance
const marketDataStore = new MarketDataStore();

// Auto-start when imported (similar to dashboardDataStore)
if (typeof window !== 'undefined') {
  marketDataStore.start();
}

export default marketDataStore;


