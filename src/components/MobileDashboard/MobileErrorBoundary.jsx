import React from 'react';

/**
 * Mobile Error Boundary Component
 * Provides elegant error states for mobile components
 */
class MobileErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Mobile Error Boundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-black border-2 border-red-500/30 rounded-3xl">
          <div className="text-6xl mb-4">⚠️</div>
          <h3 className="text-red-400 font-hacker font-bold text-lg mb-2">
            Something went wrong
          </h3>
          <p className="text-red-400/70 font-hacker text-sm text-center mb-4">
            {this.state.error?.message || 'An unexpected error occurred'}
          </p>
          <button
            onClick={() => {
              this.setState({ hasError: false, error: null });
              window.location.reload();
            }}
            className="px-4 py-2 bg-red-500/20 border-2 border-red-500 rounded-lg text-red-400 font-hacker text-sm hover:bg-red-500/30 transition-all active:scale-95"
          >
            Reload
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default MobileErrorBoundary;

