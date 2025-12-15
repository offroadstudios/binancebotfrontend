import React, { useState, useEffect, useRef, useCallback } from 'react';

const MLChat = ({ isFullSize = false }) => {
  const [sessionId] = useState(() => {
    const stored = localStorage.getItem('mlChatSessionId');
    if (stored) return stored;
    const newId = 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    localStorage.setItem('mlChatSessionId', newId);
    return newId;
  });
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const messagesEndRef = useRef(null);

  // Load chat history on mount
  useEffect(() => {
    const loadHistory = async () => {
      try {
        const response = await fetch(`/api/ml/chat/history?sessionId=${sessionId}`);
        if (response.ok) {
          const data = await response.json();
          if (data.history && data.history.length > 0) {
            setMessages(data.history);
          } else {
            // No history, show welcome message
            setMessages([{
              role: 'assistant',
              content: "👋 Hey there! I'm your ML trading assistant.\n\nI can help you with:\n• 📊 Market analysis and predictions\n• 🎯 Trading opportunities\n• 📚 Learning from documents and logs\n• 💾 Remembering important notes\n\nTry saying \"help\" to see all commands, or just chat naturally!",
              timestamp: Date.now()
            }]);
          }
        }
      } catch (error) {
        console.error('Error loading chat history:', error);
        setMessages([{
          role: 'assistant',
          content: "👋 Hello! I'm your ML trading assistant. How can I help you today?",
          timestamp: Date.now()
        }]);
      }
      setHistoryLoaded(true);
    };
    
    loadHistory();
  }, [sessionId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (message) => {
    if (!message.trim()) return;
    const userMessage = { role: 'user', content: message, timestamp: Date.now() };
    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsLoading(true);
    try {
      const response = await fetch('/api/ml/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, sessionId })
      });
      const data = await response.json();
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: response.ok ? data.response : `❌ Error: ${data.error || 'Unknown error'}`,
        data: data.data,
        timestamp: Date.now()
      }]);
    } catch (error) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: `❌ Network error: ${error.message}`,
        timestamp: Date.now()
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const openInDetailsPanel = () => {
    window.dispatchEvent(new CustomEvent('ui:details', { 
      detail: { type: 'ml-chat-full' } 
    }));
  };

  // Full size version for details panel
  if (isFullSize) {
  return (
    <div className="h-full flex flex-col bg-black border-2 border-hacker-green rounded-lg overflow-hidden">
      <div className="bg-gradient-to-r from-purple-600 to-purple-800 text-white p-3 text-center flex-shrink-0">
        <h2 className="text-lg font-bold">🤖 ML TensorFlow Chat</h2>
          <p className="text-xs opacity-80">Ask questions about your ML trading system</p>
      </div>
      <div className="flex-1 overflow-y-auto p-3 bg-gray-900 space-y-3">
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div className={`max-w-[85%] rounded-lg px-3 py-2 ${
              msg.role === 'user' ? 'bg-gradient-to-r from-purple-600 to-purple-800 text-white' : 'bg-gray-800 text-hacker-green border border-hacker-green'
            }`}>
                <div className="whitespace-pre-wrap break-words text-sm">{msg.content}</div>
              {msg.data && Object.keys(msg.data).length > 0 && (
                  <div className="mt-2 p-2 bg-black/50 rounded text-xs overflow-auto max-h-40 border border-hacker-green/30">
                  <pre className="text-hacker-green">{JSON.stringify(msg.data, null, 2)}</pre>
                </div>
              )}
            </div>
              <div className="text-2xs text-gray-500 mt-1 px-1">
                {new Date(msg.timestamp).toLocaleTimeString()}
              </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex items-start">
            <div className="bg-gray-800 text-hacker-green border border-hacker-green rounded-lg px-3 py-2">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-hacker-green border-t-transparent rounded-full animate-spin"></div>
                <span>Thinking...</span>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>
      <div className="p-3 bg-gray-900 border-t border-hacker-green flex-shrink-0">
        <form onSubmit={(e) => { e.preventDefault(); sendMessage(inputValue); }} className="flex gap-2">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Ask me about your ML system..."
            className="flex-1 px-3 py-2 bg-black border-2 border-hacker-green rounded text-hacker-green placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-hacker-green"
            disabled={isLoading}
          />
          <button
            type="submit"
            disabled={isLoading || !inputValue.trim()}
            className="px-4 py-2 bg-gradient-to-r from-purple-600 to-purple-800 text-white rounded font-bold hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Send
          </button>
          </form>
        </div>
      </div>
    );
  }

  // Compact version for dashboard strip
  return (
    <div 
      className="h-full flex flex-col bg-black border-0 rounded-none overflow-hidden cursor-pointer hover:bg-hacker-green/5 transition-colors"
      onClick={openInDetailsPanel}
    >
      <div className="bg-black border-b border-hacker-green p-1 text-center flex-shrink-0">
        <h2 className="text-xs font-bold text-hacker-green">🤖 ML Chat <span className="text-2xs opacity-50">(click to expand)</span></h2>
      </div>
      <div className="flex-1 overflow-y-auto p-1 bg-black space-y-1">
        {messages.slice(-3).map((msg, idx) => (
          <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
            <div className={`max-w-[95%] rounded px-1 py-0.5 text-2xs ${
              msg.role === 'user' ? 'text-green-400' : 'text-hacker-green'
            }`}>
              <div className="whitespace-pre-wrap break-words line-clamp-2">{msg.content}</div>
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex items-start">
            <div className="text-hacker-green text-2xs px-1 py-0.5 animate-pulse">
              ...
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>
      <div className="p-1 bg-black border-t border-hacker-green flex-shrink-0" onClick={(e) => e.stopPropagation()}>
        <form onSubmit={(e) => { e.preventDefault(); sendMessage(inputValue); }} className="flex gap-1">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Ask ML..."
            className="flex-1 px-1 py-0.5 bg-black border border-hacker-green rounded text-hacker-green text-2xs placeholder-gray-600 focus:outline-none focus:border-green-400"
            disabled={isLoading}
          />
        </form>
      </div>
    </div>
  );
};

export default MLChat;
