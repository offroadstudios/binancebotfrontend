import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

/**
 * Authentication Context
 * Manages login state and password protection with role-based access
 */
export const AuthProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    // Check if user was previously authenticated (session storage)
    const stored = sessionStorage.getItem('authenticated');
    return stored === 'true';
  });
  const [userRole, setUserRole] = useState(() => {
    // Get user role from session storage
    return sessionStorage.getItem('userRole') || 'guest';
  });
  const [isLoading, setIsLoading] = useState(true);

  // Passwords for roles
  const ADMIN_PASSWORD = 'CASIOGSHOCK';
  const READONLY_PASSWORD = 'jawad78667';

  useEffect(() => {
    // Check authentication status on mount
    setIsLoading(false);
  }, []);

  const login = (password) => {
    // Simple password authentication (no username)
    if (password === ADMIN_PASSWORD) {
      setIsAuthenticated(true);
      setUserRole('admin'); // Full access for authenticated users
      sessionStorage.setItem('authenticated', 'true');
      sessionStorage.setItem('userRole', 'admin');
      return { success: true };
    }
    if (password === READONLY_PASSWORD) {
      setIsAuthenticated(true);
      setUserRole('readonly'); // Masked / read-only access
      sessionStorage.setItem('authenticated', 'true');
      sessionStorage.setItem('userRole', 'readonly');
      return { success: true, readonly: true };
    }
    
    return { success: false, error: 'Invalid password' };
  };

  const logout = () => {
    setIsAuthenticated(false);
    setUserRole('guest');
    sessionStorage.removeItem('authenticated');
    sessionStorage.removeItem('userRole');
  };

  // Check if user has admin access
  const isAdmin = () => userRole === 'admin';
  // Read-only view with masked numbers
  const isReadonly = () => userRole === 'readonly';
  // Only admins can control trading
  const canControlTrading = () => userRole === 'admin';
  // Mask numbers when readonly
  const shouldMaskNumbers = userRole === 'readonly';
  // Only admins can access mainnet
  const canAccessMainnet = () => userRole === 'admin';

  return (
    <AuthContext.Provider value={{ 
      isAuthenticated, 
      isLoading, 
      login, 
      logout, 
      userRole,
      isAdmin,
      isReadonly,
      canControlTrading,
      shouldMaskNumbers,
      canAccessMainnet
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

