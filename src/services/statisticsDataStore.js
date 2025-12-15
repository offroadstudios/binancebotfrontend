/**
 * Centralized Statistics Data Store
 * SINGLE SOURCE OF TRUTH for all statistics data
 * Ensures consistency across all statistics components
 * 
 * Features:
 * - Centralized API calls for statistics
 * - Network-aware (mainnet/testnet)
 * - Automatic polling with configurable intervals
 * - Trade history for profitable/lossable trades
 * - Efficient updates (no duplicate requests)
 */

class StatisticsDataStore {
  constructor() {
    this.listeners = new Map(); // event -> Set of callbacks
    this.data = {
      mainnet: {
        statistics: null,
        tradeHistory: [],
        timestamp: Date.now(),
      },
      testnet: {
        statistics: null,
        tradeHistory: [],
        timestamp: Date.now(),
      },
    };
    
    this.pollIntervals = {
      mainnet: null,
      testnet: null,
    };
    this.isPolling = {
      mainnet: false,
      testnet: false,
    };
  }
  
  /**
   * Start polling for a network
   */
  start(network = 'mainnet') {
    if (this.isPolling[network]) return;
    
    this.isPolling[network] = true;
    
    // Initial fetch
    this.fetchStatisticsData(network);
    
    // Poll every 10 seconds for statistics
    this.pollIntervals[network] = setInterval(() => {
      this.fetchStatisticsData(network);
    }, 10000);
  }
  
  /**
   * Start polling for both networks
   */
  startAll() {
    this.start('mainnet');
    this.start('testnet');
  }
  
  /**
   * Fetch statistics data from API
   */
  async fetchStatisticsData(network) {
    try {
      // Fetch statistics
      const statsRes = await fetch(`/api/statistics?network=${network}`);
      if (statsRes?.ok) {
        const statistics = await statsRes.json();
        this.updateData(network, { statistics });
      }
      
      // Fetch trade history for profitable/lossable trades
      const tradesRes = await fetch(`/api/trades?period=day&limit=1000&network=${network}`);
      if (tradesRes?.ok) {
        const tradesData = await tradesRes.json();
        const tradeHistory = Array.isArray(tradesData.trades) ? tradesData.trades : [];
        this.updateData(network, { tradeHistory });
      }
    } catch (error) {
      console.debug(`StatisticsDataStore: Error fetching ${network} data:`, error);
    }
  }
  
  /**
   * Update data for a network and notify listeners
   */
  updateData(network, updates) {
    const previousData = { ...this.data[network] };
    
    this.data[network] = {
      ...this.data[network],
      ...updates,
      timestamp: Date.now(),
    };
    
    // Emit update event to all listeners
    this._notify('update', {
      network,
      data: this.data[network],
      previousData,
      updates,
    });
  }
  
  /**
   * Get current statistics data for a network
   */
  getData(network = 'mainnet') {
    return { ...this.data[network] };
  }
  
  /**
   * Get specific value for a network
   */
  getValue(network, key) {
    return this.data[network]?.[key];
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
        try { cb(payload); } catch (e) { console.error('[StatisticsDataStore] listener error', e); }
      });
    }
  }
  
  /**
   * Stop polling for a network
   */
  stop(network) {
    if (this.pollIntervals[network]) {
      clearInterval(this.pollIntervals[network]);
      this.pollIntervals[network] = null;
    }
    
    this.isPolling[network] = false;
  }
  
  /**
   * Stop all polling
   */
  stopAll() {
    this.stop('mainnet');
    this.stop('testnet');
    this.listeners.clear();
  }
  
  /**
   * Refresh data manually for a network
   */
  refreshData(network) {
    this.fetchStatisticsData(network);
  }
}

// Create singleton instance
const statisticsDataStore = new StatisticsDataStore();

// Auto-start when imported (similar to dashboardDataStore)
if (typeof window !== 'undefined') {
  statisticsDataStore.startAll();
}

export default statisticsDataStore;


