import React, { useState } from 'react';
import { useWebSocket } from '../contexts/WebSocketContext.jsx';

const MLSuggestionInput = () => {
  const { socketService } = useWebSocket();
  const [input, setInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lastResponse, setLastResponse] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim() || submitting) return;

    setSubmitting(true);
    try {
      const response = await fetch('/api/ml/research-input', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          text: input,
          source: 'dashboard'
        })
      });
      if (!response.ok) {
        throw new Error('Failed to submit research input');
      }
      const payload = await response.json();

      // Emit socket event for backwards compatibility
      if (socketService?.emit) {
        socketService.emit('submitKnowledge', {
          knowledge: input,
          timestamp: new Date().toISOString()
        });
      }

      setLastResponse({
        message: payload?.message || 'Suggestion queued for training',
        timestamp: new Date()
      });

      setInput('');
    } catch (error) {
      console.error('Error submitting suggestion:', error);
      setLastResponse({
        message: 'Error sending suggestion. Please try again.',
        error: true,
        timestamp: new Date()
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Subscribe to AI learning updates
  React.useEffect(() => {
    const unsubscribe = socketService.subscribe('aiLearningUpdate', (data) => {
      setLastResponse({
        message: data.message || 'AI is learning from your input...',
        confidence: data.confidence,
        keywords: data.keywords,
        timestamp: new Date(data.timestamp || Date.now())
      });
    });

    return unsubscribe;
  }, [socketService]);

  return (
    <div className="flex flex-col gap-2 border border-hacker-green rounded p-2">
      <label className="text-hacker-green font-hacker text-xs">
        🧠 AI Suggestion Input
      </label>
      <form onSubmit={handleSubmit} className="flex flex-col md:flex-row gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Enter trading insight or suggestion..."
          className="flex-1 bg-black border border-hacker-green text-hacker-green px-2 py-1.5 md:py-1 rounded text-xs font-hacker focus:outline-none focus:ring-1 focus:ring-hacker-green"
          disabled={submitting}
        />
        <button
          type="submit"
          disabled={submitting || !input.trim()}
          className="px-3 py-1.5 md:py-1 text-xs font-hacker border border-hacker-green rounded hover:bg-hacker-green hover:text-black transition-colors disabled:opacity-50 disabled:cursor-not-allowed w-full md:w-auto"
        >
          {submitting ? 'Sending...' : 'Send'}
        </button>
      </form>
      {lastResponse && (
        <div className={`text-xs font-hacker ${lastResponse.error ? 'text-red-400' : 'text-hacker-green'}`}>
          <div>{lastResponse.message}</div>
          {lastResponse.confidence !== undefined && (
            <div className="text-xs opacity-75">
              Confidence: {(lastResponse.confidence * 100).toFixed(0)}%
              {lastResponse.keywords && lastResponse.keywords.length > 0 && (
                <span className="ml-2">Keywords: {lastResponse.keywords.join(', ')}</span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default MLSuggestionInput;








