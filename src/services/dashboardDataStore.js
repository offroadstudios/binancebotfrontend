/**
 * Centralized Dashboard Data Store
 * SINGLE SOURCE OF TRUTH for all dashboard data
 * Ensures consistency across all components (dashboard, details, etc.)
 * 
 * Features:
 * - Real-time WebSocket updates
 * - Automatic polling fallback
 * - Network-aware (mainnet/testnet)
 * - Consistent data format
 * - Efficient updates (no duplicate requests)
 */

import dataStream from './dataStream.js';
import { detectNetworkFromPayload } from '../utils/networkUtils.js';

class DashboardDataStore {
  constructor() {
    this.listeners = new Map(); // event -> Set of callbacks
    this.data = {
      mainnet: {
        accountBalance: 0,
        tradeBalance: 0,
        amountInTrade: 0,
        profit24h: 0,
        totalPnL: 0,
        isTrading: false,
        isInitialized: false,
        positions: [],
        activePositions: 0,
        todaysTrades: 0,
        timestamp: Date.now(),
      },
      testnet: {
        accountBalance: 0,
        tradeBalance: 0,
        amountInTrade: 0,
        profit24h: 0,
        totalPnL: 0,
        isTrading: false,
        isInitialized: false,
        positions: [],
        activePositions: 0,
        todaysTrades: 0,
        timestamp: Date.now(),
      },
    };
    
    this.pollInterval = null;
    this.isPolling = false;
    this.lastUpdate = {
      mainnet: 0,
      testnet: 0,
    };
    
    // Start listening to dataStream
    this.start();
  }
  
  /**
   * Start listening to dataStream and set up polling
   */
  start() {
    // Subscribe to account updates from dataStream
    this.unsubAccount = dataStream.subscribe('account', (data) => {
      // Use consistent network detection
      const network = detectNetworkFromPayload(data, 'mainnet');
      this.updateData(network, {
        accountBalance: data?.accountBalance ?? this.data[network].accountBalance,
        tradeBalance: data?.tradeBalance ?? this.data[network].tradeBalance,
        amountInTrade: data?.amountInTrade ?? this.data[network].amountInTrade,
        profit24h: data?.profit24h ?? this.data[network].profit24h,
        totalPnL: data?.totalPnL ?? this.data[network].totalPnL,
      });
    });
    
    // Subscribe to status updates
    this.unsubStatus = dataStream.subscribe('status', (data) => {
      // Use consistent network detection
      const network = detectNetworkFromPayload(data, 'mainnet');
      this.updateData(network, {
        accountBalance: data?.accountBalance ?? this.data[network].accountBalance,
        tradeBalance: data?.tradeBalance ?? this.data[network].tradeBalance,
        amountInTrade: data?.amountInTrade ?? this.data[network].amountInTrade,
        profit24h: data?.profit24h ?? this.data[network].profit24h,
        totalPnL: data?.totalPnL ?? this.data[network].totalPnL,
        isTrading: data?.isTrading ?? this.data[network].isTrading,
        isInitialized: data?.isInitialized ?? this.data[network].isInitialized,
      });
    });
    
    // Subscribe to trades updates
    this.unsubTrades = dataStream.subscribe('trades', (data) => {
      // Use consistent network detection - fallback to mainnet if not specified
      const network = detectNetworkFromPayload(data, 'mainnet');
      if (data?.active) {
        this.updateData(network, {
          positions: Array.isArray(data.active) ? data.active : [],
          activePositions: Array.isArray(data.active) ? data.active.length : 0,
        });
      }
    });
    
    // Set up polling fallback (every 2 seconds for constant updates)
    this.startPolling();
  }
  
  /**
   * Start polling for constant updates
   */
  startPolling() {
    if (this.pollInterval) return;
    
    this.pollInterval = setInterval(async () => {
      if (this.isPolling) return;
      
      this.isPolling = true;
      try {
        // Poll both networks
        await Promise.all([
          this.fetchData('mainnet'),
          this.fetchData('testnet'),
        ]);
      } catch (error) {
        console.error('Error polling dashboard data:', error);
      } finally {
        this.isPolling = false;
      }
    }, 2000); // Poll every 2 seconds for constant updates
  }
  
  /**
   * Fetch data from API
   * Uses centralized /api/trading-data/all endpoint
   */
  async fetchData(network) {
    try {
      // Use centralized trading data endpoint
      const networkParam = network === 'testnet' ? 'TESTNET' : 'MAINNET';
      const response = await fetch(`/api/trading-data/all?network=${networkParam}`);
      if (!response.ok) throw new Error('Failed to fetch trading data');
      
      const data = await response.json();
      this.updateData(network, {
        accountBalance: data?.account?.balance ?? 0,
        tradeBalance: data?.account?.tradeBalance ?? 0,
        amountInTrade: data?.account?.amountInTrade ?? 0,
        profit24h: data?.account?.profit24h ?? 0,
        totalPnL: data?.account?.totalPnL ?? 0,
        isTrading: data?.isTrading ?? false,
        isInitialized: data?.isInitialized ?? false,
        positions: data?.positions ?? [],
        activePositions: Array.isArray(data?.positions) ? data.positions.length : 0,
        todaysTrades: data?.trades?.total ?? 0,
      });
    } catch (error) {
      console.error(`Error fetching data for ${network}:`, error);
    }
  }
  
  /**
   * Update data for a network
   */
  updateData(network, updates) {
    const now = Date.now();
    const previousData = { ...this.data[network] };
    
    this.data[network] = {
      ...this.data[network],
      ...updates,
      timestamp: now,
    };
    
    this.lastUpdate[network] = now;
    
    // Emit update event to all listeners
    const listeners = this.listeners.get('update') || new Set();
    listeners.forEach(callback => {
      try {
        callback({
          network,
          data: this.data[network],
          previousData,
          updates,
        });
      } catch (error) {
        console.error('Error in dashboardDataStore listener:', error);
      }
    });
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
   * Get data for a network
   */
  getData(network) {
    const normalizedNetwork = network === 'testnet' ? 'testnet' : 'mainnet';
    return this.data[normalizedNetwork] || this.data.mainnet;
  }
  
  /**
   * Get specific value for a network
   */
  getValue(network, key) {
    return this.getData(network)[key] ?? 0;
  }
  
  /**
   * Get data for both networks
   */
  getAllData() {
    return {
      mainnet: { ...this.data.mainnet },
      testnet: { ...this.data.testnet },
    };
  }
  
  /**
   * Force refresh data for a specific network
   */
  async refreshNetwork(network) {
    await this.fetchData(network);
  }
  
  /**
   * Stop polling and cleanup
   */
  stop() {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
    
    if (this.unsubAccount) {
      try { this.unsubAccount(); } catch {}
    }
    if (this.unsubStatus) {
      try { this.unsubStatus(); } catch {}
    }
    if (this.unsubTrades) {
      try { this.unsubTrades(); } catch {}
    }
    
    // Clear all listeners
    this.listeners.clear();
  }
}

// Create singleton instance
const dashboardDataStore = new DashboardDataStore();

export default dashboardDataStore;

