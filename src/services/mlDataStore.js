/**
 * Centralized ML Data Store
 * SINGLE SOURCE OF TRUTH for all ML-related data
 * Ensures consistency across all ML components
 * 
 * Features:
 * - Real-time WebSocket updates
 * - Automatic polling fallback
 * - ML status, predictions, validated opportunities
 * - Efficient updates (no duplicate requests)
 */

import dataStream from './dataStream.js';

class MLDataStore {
  constructor() {
    this.listeners = new Map(); // event -> Set of callbacks
    this.data = {
      mlStatus: null,
      predictions: [],
      patterns: [],
      validatedOpportunities: [],
      top3Opportunities: [],
      validatedOpportunitiesCount: 0,
      accuracy: 0,
      learningTime: 0,
      trainingReadiness: 0,
      trainingStatus: null,
      healthStatus: null,
      shortlist: [],
      shortlistCount: 0,
      timestamp: Date.now(),
    };
    
    this.pollInterval = null;
    this.isPolling = false;
    this.unsubMl = null;
    this.unsubValidated = null;
  }
  
  /**
   * Start the store (begin polling and subscribe to WebSocket)
   */
  start() {
    if (this.isPolling) return;
    
    this.isPolling = true;
    
    // Initial fetch
    this.fetchMLData();
    this.fetchValidatedOpportunities();
    this.fetchValidatedOpportunity();
    this.fetchTrainingStatus();
    this.fetchHealthStatus();
    this.fetchShortlist();
    
    // Poll every 5 seconds (ML data changes less frequently than dashboard)
    this.pollInterval = setInterval(() => {
      this.fetchMLData();
      this.fetchValidatedOpportunities();
      this.fetchValidatedOpportunity();
      this.fetchTrainingStatus();
      this.fetchHealthStatus();
      this.fetchShortlist();
    }, 5000);
    
    // Subscribe to WebSocket updates
    this.unsubMl = dataStream.subscribe('ml', (mlData) => {
      this.handleMLUpdate(mlData);
    });
    
    this.unsubValidated = dataStream.subscribe('validatedOpportunity', (opp) => {
      this.handleValidatedOpportunity(opp);
    });
  }
  
  /**
   * Fetch ML data from API
   */
  async fetchMLData() {
    try {
      const response = await fetch('/api/ml/status');
      if (!response.ok) return;
      
      const data = await response.json();
      this.handleMLUpdate(data);
    } catch (error) {
      console.debug('MLDataStore: Error fetching ML data:', error);
    }
  }
  
  /**
   * Handle ML status update
   */
  handleMLUpdate(mlData) {
    if (!mlData) return;
    
    const normalizedAccuracy = mlData.accuracy > 1 
      ? (mlData.accuracy / 100) 
      : (mlData.accuracy || 0);
    
    const updates = {
      mlStatus: mlData,
      predictions: Array.isArray(mlData.predictions) ? mlData.predictions : [],
      patterns: Array.isArray(mlData.patterns) ? mlData.patterns : [],
      accuracy: normalizedAccuracy,
      learningTime: mlData.learningTime || mlData.learningHours || 0,
      trainingReadiness: mlData.trainingReadiness || 0,
      timestamp: Date.now(),
    };
    
    this.data = { ...this.data, ...updates };
    this._notify('update', updates);
  }
  
  /**
   * Handle validated opportunity update
   */
  handleValidatedOpportunity(opp) {
    if (!opp) return;
    
    const updates = {
      validatedOpportunities: opp ? [opp] : [],
      timestamp: Date.now(),
    };
    
    this.data = { ...this.data, ...updates };
    this._notify('validatedOpportunity', opp);
  }
  
  /**
   * Fetch validated opportunities (top 3)
   */
  async fetchValidatedOpportunities() {
    try {
      const response = await fetch('/api/ml/opportunities/validated');
      if (!response.ok) return;
      
      const data = await response.json();
      
      const opportunities = Array.isArray(data.opportunities) ? data.opportunities : [];
      const updates = {
        validatedOpportunities: opportunities,
        top3Opportunities: opportunities.slice(0, 3),
        validatedOpportunitiesCount: data.count || opportunities.length,
        timestamp: Date.now(),
      };
      
      this.data = { ...this.data, ...updates };
      this._notify('validatedOpportunities', updates);
    } catch (error) {
      console.debug('MLDataStore: Error fetching validated opportunities:', error);
    }
  }
  
  /**
   * Fetch single validated opportunity
   */
  async fetchValidatedOpportunity() {
    try {
      const response = await fetch('/api/ml/opportunity/validated');
      if (!response.ok) return;
      
      const data = await response.json();
      const opp = data.opportunity || null;
      
      if (opp) {
        const updates = {
          validatedOpportunities: [opp],
          timestamp: Date.now(),
        };
        
        this.data = { ...this.data, ...updates };
        this._notify('validatedOpportunity', opp);
      }
    } catch (error) {
      console.debug('MLDataStore: Error fetching validated opportunity:', error);
    }
  }
  
  /**
   * Fetch ML training status
   */
  async fetchTrainingStatus() {
    try {
      const response = await fetch('/api/ml/training/status');
      if (!response.ok) return;
      
      const data = await response.json();
      
      const updates = {
        trainingStatus: data,
        timestamp: Date.now(),
      };
      
      this.data = { ...this.data, ...updates };
      this._notify('trainingStatus', data);
    } catch (error) {
      console.debug('MLDataStore: Error fetching training status:', error);
    }
  }
  
  /**
   * Fetch ML health status
   */
  async fetchHealthStatus() {
    try {
      const response = await fetch('/api/ml/health');
      if (!response.ok) return;
      
      const data = await response.json();
      
      const updates = {
        healthStatus: data,
        timestamp: Date.now(),
      };
      
      this.data = { ...this.data, ...updates };
      this._notify('healthStatus', data);
    } catch (error) {
      console.debug('MLDataStore: Error fetching health status:', error);
    }
  }
  
  /**
   * Fetch shortlist
   */
  async fetchShortlist() {
    try {
      const response = await fetch('/api/ml/shortlist');
      if (!response.ok) return;
      
      const data = await response.json();
      
      const updates = {
        shortlist: Array.isArray(data.shortlist) ? data.shortlist : [],
        shortlistCount: data.count || 0,
        timestamp: Date.now(),
      };
      
      this.data = { ...this.data, ...updates };
      this._notify('shortlist', updates);
    } catch (error) {
      console.debug('MLDataStore: Error fetching shortlist:', error);
    }
  }
  
  /**
   * Get current ML data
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
        try { cb(payload); } catch (e) { console.error('[MLDataStore] listener error', e); }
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
    
    if (this.unsubMl) {
      try { this.unsubMl(); } catch {}
    }
    if (this.unsubValidated) {
      try { this.unsubValidated(); } catch {}
    }
    
    this.isPolling = false;
    this.listeners.clear();
  }
}

// Create singleton instance
const mlDataStore = new MLDataStore();

// Auto-start when imported (similar to dashboardDataStore)
if (typeof window !== 'undefined') {
  mlDataStore.start();
}

export default mlDataStore;

