import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';

/**
 * Login Screen Component
 * Password-protected login screen with guest and admin support
 */
const LoginScreen = () => {
  const { login } = useAuth();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    // Simulate small delay for better UX
    await new Promise(resolve => setTimeout(resolve, 300));

    // Simple password authentication (no username)
    const result = login(password);
    
    if (result.success) {
      setPassword('');
    } else {
      setError(result.error || 'Invalid password');
      setPassword('');
    }
    
    setIsLoading(false);
  };

  return (
    <div className="h-screen w-full flex items-center justify-center bg-black relative overflow-hidden">
      {/* Animated background effects */}
      <div className="absolute inset-0">
        <div className="absolute inset-0 bg-gradient-to-br from-hacker-green/10 via-transparent to-hacker-green/5"></div>
        <div className="absolute inset-0" style={{
          backgroundImage: `
            linear-gradient(rgba(0, 255, 136, 0.1) 1px, transparent 1px),
            linear-gradient(90deg, rgba(0, 255, 136, 0.1) 1px, transparent 1px)
          `,
          backgroundSize: '50px 50px',
          animation: 'grid-move 20s linear infinite'
        }}></div>
      </div>

      {/* Login Form */}
      <div className="relative z-10 w-full max-w-md mx-4">
        <div className="bg-black border-2 border-hacker-green rounded-lg p-8 box-glow shadow-lg shadow-hacker-green/30">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-hacker-green text-3xl md:text-4xl font-bold font-hacker mb-2 glowing-text">
              🚀 JD's World of Crypto
            </h1>
            <p className="text-hacker-green/70 text-sm font-hacker">
              Trading Dashboard Access
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              <span className="text-hacker-green font-hacker text-xs">
                &gt;
              </span>
              <span className="text-hacker-green font-hacker text-xs cursor-blink">
                AUTHENTICATION_REQUIRED
              </span>
            </div>
          </div>

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label htmlFor="password" className="block text-hacker-green font-hacker text-sm mb-2">
                Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                placeholder="Enter access password..."
                className="w-full bg-black border-2 border-hacker-green rounded-lg px-4 py-3 text-hacker-green font-hacker text-sm focus:outline-none focus:ring-2 focus:ring-hacker-green focus:border-transparent transition-all"
                disabled={isLoading}
                autoFocus
                autoComplete="current-password"
              />
            </div>

            {error && (
              <div className="bg-red-500/20 border border-red-500 rounded-lg p-3">
                <p className="text-red-400 text-sm font-hacker flex items-center gap-2">
                  <span>❌</span>
                  <span>{error}</span>
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading || !password.trim()}
              className="w-full bg-hacker-green text-black font-hacker font-bold py-3 px-6 rounded-lg hover:bg-hacker-green/90 active:scale-95 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-hacker-green shadow-lg shadow-hacker-green/30"
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="animate-spin">⏳</span>
                  <span>Authenticating...</span>
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  <span>🔐</span>
                  <span>LOGIN</span>
                </span>
              )}
            </button>
          </form>

          {/* Footer */}
          <div className="mt-6 text-center">
            <p className="text-hacker-green/50 text-xs font-hacker">
              Secure access to trading dashboard
            </p>
          </div>
        </div>

        {/* Decorative elements */}
        <div className="mt-6 text-center">
          <div className="inline-flex items-center gap-2 text-hacker-green/30 text-xs font-hacker">
            <span>▸</span>
            <span>SYSTEM_SECURED</span>
            <span>◂</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginScreen;

