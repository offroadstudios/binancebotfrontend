import React, { createContext, useContext, useState, useEffect } from 'react';

/**
 * Authentication Context
 * Provides authentication state and methods for the application
 */

const AuthContext = createContext(null);

// Password configuration
const ADMIN_PASSWORD = 'SOLANA'; // Admin password - shows real/unmasked data
const READONLY_PASSWORD = 'HJWAD78667'; // Readonly password - shows hidden/masked data

export const AuthProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userRole, setUserRole] = useState(null); // 'admin' or 'readonly'
  const [isLoading, setIsLoading] = useState(true);

  // Check for existing authentication on mount
  useEffect(() => {
    const storedAuth = localStorage.getItem('auth');
    if (storedAuth) {
      try {
        const auth = JSON.parse(storedAuth);
        setIsAuthenticated(auth.isAuthenticated || false);
        setUserRole(auth.userRole || null);
      } catch (e) {
        // Invalid stored auth, clear it
        localStorage.removeItem('auth');
      }
    }
    setIsLoading(false);
  }, []);

  const login = (password) => {
    // Normalize password (trim whitespace)
    const normalizedPassword = (password || '').trim();

    // Check admin password
    if (normalizedPassword === ADMIN_PASSWORD) {
      setIsAuthenticated(true);
      setUserRole('admin');
      localStorage.setItem('auth', JSON.stringify({
        isAuthenticated: true,
        userRole: 'admin'
      }));
      return { success: true, role: 'admin' };
    }

    // Check readonly password
    if (normalizedPassword === READONLY_PASSWORD) {
      setIsAuthenticated(true);
      setUserRole('readonly');
      localStorage.setItem('auth', JSON.stringify({
        isAuthenticated: true,
        userRole: 'readonly'
      }));
      return { success: true, role: 'readonly' };
    }

    // Invalid password
    return { success: false, error: 'Invalid password' };
  };

  const logout = () => {
    setIsAuthenticated(false);
    setUserRole(null);
    localStorage.removeItem('auth');
  };

  const isAdmin = () => {
    return userRole === 'admin';
  };

  const canAccessMainnet = () => {
    // Only admins can access mainnet
    return userRole === 'admin';
  };

  const canControlTrading = () => {
    // Only admins can control trading (start/stop)
    return userRole === 'admin';
  };

  // Readonly view with masked numbers (boolean value, not function - matches previous commit)
  const shouldMaskNumbers = userRole === 'readonly';

  const value = {
    isAuthenticated,
    userRole,
    isLoading,
    login,
    logout,
    isAdmin,
    canAccessMainnet,
    canControlTrading,
    shouldMaskNumbers
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
