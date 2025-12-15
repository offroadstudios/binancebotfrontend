/**
 * Network Utilities
 * Consistent network detection and validation across all components
 * Single source of truth for network inference logic
 */

/**
 * Detect network from a payload object
 * Handles multiple formats: isTestnet boolean, network string, or fallback
 * 
 * @param {Object} payload - The payload object to inspect
 * @param {string} fallbackNetwork - Fallback network if detection fails ('mainnet' or 'testnet')
 * @returns {string} - 'mainnet' or 'testnet'
 */
export const detectNetworkFromPayload = (payload, fallbackNetwork = 'mainnet') => {
  if (!payload || typeof payload !== 'object') {
    return fallbackNetwork;
  }

  // Priority 1: Check isTestnet boolean (most explicit)
  if (typeof payload.isTestnet === 'boolean') {
    return payload.isTestnet ? 'testnet' : 'mainnet';
  }

  // Priority 2: Check network string field
  if (typeof payload.network === 'string') {
    const networkUpper = payload.network.toUpperCase();
    if (networkUpper === 'TESTNET' || networkUpper.includes('TEST')) {
      return 'testnet';
    }
    if (networkUpper === 'MAINNET' || networkUpper === 'MAIN') {
      return 'mainnet';
    }
  }

  // Priority 3: Check isTestnet as string
  if (typeof payload.isTestnet === 'string') {
    const isTestnetStr = payload.isTestnet.toLowerCase();
    if (isTestnetStr === 'true' || isTestnetStr === 'testnet') {
      return 'testnet';
    }
    if (isTestnetStr === 'false' || isTestnetStr === 'mainnet') {
      return 'mainnet';
    }
  }

  // Fallback to provided fallback network
  return fallbackNetwork;
};

/**
 * Normalize network string to standard format
 * 
 * @param {string} network - Network string in any format
 * @returns {string} - 'mainnet' or 'testnet'
 */
export const normalizeNetwork = (network) => {
  if (!network || typeof network !== 'string') {
    return 'mainnet';
  }

  const normalized = network.toLowerCase().trim();
  
  if (normalized === 'testnet' || normalized === 'test' || normalized === 't') {
    return 'testnet';
  }
  
  if (normalized === 'mainnet' || normalized === 'main' || normalized === 'm') {
    return 'mainnet';
  }

  // Default to mainnet if unclear
  return 'mainnet';
};

/**
 * Validate network string
 * 
 * @param {string} network - Network string to validate
 * @returns {boolean} - True if valid network string
 */
export const isValidNetwork = (network) => {
  const normalized = normalizeNetwork(network);
  return normalized === 'mainnet' || normalized === 'testnet';
};

/**
 * Get network label for display
 * 
 * @param {string} network - Network string ('mainnet' or 'testnet')
 * @returns {string} - Display label ('MAINNET' or 'TESTNET')
 */
export const getNetworkLabel = (network) => {
  const normalized = normalizeNetwork(network);
  return normalized === 'testnet' ? 'TESTNET' : 'MAINNET';
};























