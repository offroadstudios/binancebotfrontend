import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen flex items-center justify-center bg-black text-hacker-green font-hacker p-4">
          <div className="border-2 border-hacker-green rounded-lg p-6 max-w-2xl">
            <h1 className="text-2xl font-bold mb-4">⚠️ Error Loading Dashboard</h1>
            <p className="mb-4">An error occurred while rendering the dashboard.</p>
            <pre className="text-xs bg-black border border-hacker-green rounded p-2 overflow-auto max-h-64">
              {this.state.error?.toString() || 'Unknown error'}
            </pre>
            <button
              className="mt-4 px-4 py-2 border border-hacker-green rounded hover:bg-hacker-green hover:text-black transition-colors"
              onClick={() => window.location.reload()}
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;

