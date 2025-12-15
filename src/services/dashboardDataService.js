/**
 * Dashboard Data Service
 * Single source of truth for dashboard data fetching
 * All dashboard data should come through this service
 */

class DashboardDataService {
  constructor() {
    this.baseUrl = '/api';
  }

  /**
   * Fetch account status data for a specific network
   * Clean, bulletproof implementation - single source of truth
   * Uses centralized /api/trading-data/all endpoint
   * @param {string} network - 'mainnet' or 'testnet'
   * @returns {Promise<Object>} Account data including balance, positions, etc.
   */
  async fetchAccountStatus(network = 'mainnet') {
    try {
      // Use centralized trading data endpoint
      const networkParam = network === 'testnet' ? 'TESTNET' : 'MAINNET';
      const url = `${this.baseUrl}/trading-data/all?network=${networkParam}`;
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch account status: ${response.statusText}`);
      }
      
      const data = await response.json();
      
      // Transform centralized trading data to expected format
      return {
        accountBalance: data.account?.balance || 0,
        tradeBalance: data.account?.tradeBalance || 0,
        amountInTrade: data.account?.amountInTrade || 0,
        profit24h: data.account?.profit24h || 0,
        totalPnL: data.account?.totalPnL || 0,
        isTrading: data.isTrading || false,
        isInitialized: data.isInitialized || false,
        drawdownProtection: false,
        positions: data.positions || [],
        activePositions: (data.positions || []).length,
        tradeHistory: data.trades?.sessionTrades || [],
        todaysTrades: data.trades?.total || 0,
        network: data.network || (network === 'testnet' ? 'TESTNET' : 'MAINNET'),
        isTestnet: data.network === 'TESTNET' || network === 'testnet',
        mlStatus: data.ml?.status || {},
        timestamp: data.timestamp || Date.now()
      };
    } catch (error) {
      console.error('Error fetching account status:', error);
      // Return empty data structure on error
      return {
        accountBalance: 0,
        tradeBalance: 0,
        amountInTrade: 0,
        profit24h: 0,
        totalPnL: 0,
        isTrading: false,
        isInitialized: false,
        drawdownProtection: false,
        positions: [],
        activePositions: 0,
        tradeHistory: [],
        todaysTrades: 0,
        network: network === 'testnet' ? 'TESTNET' : 'MAINNET',
        isTestnet: network === 'testnet',
        mlStatus: {},
        timestamp: Date.now()
      };
    }
  }

  /**
   * Fetch trade history for a specific network
   * @param {string} network - 'mainnet' or 'testnet'
   * @param {string} period - 'today', 'week', 'month', etc.
   * @returns {Promise<Array>} Array of trades
   */
  async fetchTradeHistory(network = 'mainnet', period = 'today') {
    try {
      const url = `${this.baseUrl}/trades?period=${period}&network=${network}`;
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch trade history: ${response.statusText}`);
      }
      
      const data = await response.json();
      return data.trades || [];
    } catch (error) {
      console.error('Error fetching trade history:', error);
      return [];
    }
  }

  /**
   * Switch network on the backend
   * @param {string} network - 'mainnet' or 'testnet'
   * @returns {Promise<Object>} Response from server
   */
  async switchNetwork(network) {
    try {
      const endpoint = network === 'testnet' ? '/api/switch-testnet' : '/api/switch-mainnet';
      console.log(`📡 Switching network via ${endpoint}...`);
      
      const response = await fetch(endpoint, { 
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        try {
          const errorJson = JSON.parse(errorText);
          errorMessage = errorJson.message || errorJson.error || errorMessage;
        } catch {
          errorMessage = errorText || errorMessage;
        }
        throw new Error(errorMessage);
      }
      
      const result = await response.json();
      console.log(`✅ Network switch response:`, result);
      
      if (!result || !result.success) {
        throw new Error(result?.message || result?.error || 'Network switch failed');
      }
      
      return result;
    } catch (error) {
      console.error(`❌ Error switching network to ${network}:`, error);
      throw error;
    }
  }

  /**
   * Get current network mode from backend
   * @returns {Promise<Object>} Network mode information
   */
  async getCurrentMode() {
    try {
      const response = await fetch(`${this.baseUrl}/mode`);
      
      if (!response.ok) {
        throw new Error(`Failed to get current mode: ${response.statusText}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('Error getting current mode:', error);
      return { mode: 'mainnet', isTestnet: false };
    }
  }
}

// Export singleton instance
export const dashboardDataService = new DashboardDataService();
export default dashboardDataService;

