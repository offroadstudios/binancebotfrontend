import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useVoiceChat } from '../../hooks/useVoiceChat';

const MLChat = ({ isFullSize = false, enableVoice = true }) => {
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
  const voice = useVoiceChat();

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
              content: "👋 Hey there! I'm **Jade**, your ML trading co-pilot.\n\nI can help you with:\n• 📊 Market analysis and predictions\n• 🎯 Trading opportunities\n• 📚 Learning from documents and logs\n• 💾 Remembering important notes\n• 🧑‍💻 Generating and applying code changes\n\nTry saying \"help\" to see everything I can do, or just chat naturally!",
              timestamp: Date.now()
            }]);
          }
        }
      } catch (error) {
        console.error('Error loading chat history:', error);
        setMessages([{
          role: 'assistant',
          content: "👋 Hello! I'm **Jade**, your ML trading co-pilot. What should we tackle first?",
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
      const assistantMsg = {
        role: 'assistant',
        content: response.ok ? data.response : `❌ Error: ${data.error || 'Unknown error'}`,
        data: data.data,
        timestamp: Date.now()
      };
      setMessages(prev => [...prev, assistantMsg]);
      if (enableVoice && voice.autoSpeak && response.ok) {
        voice.speak(assistantMsg.content);
      }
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

  const toggleListening = () => {
    if (!enableVoice) return;
    if (!voice.sttSupported) return;
    if (voice.listening) {
      voice.stopListening();
      // If we have a transcript, send it
      const t = String(voice.lastTranscript || '').trim();
      if (t) sendMessage(t);
      return;
    }
    voice.startListening();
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
      <div className="bg-black border-b border-hacker-green text-hacker-green p-3 text-center flex-shrink-0">
        <h2 className="text-lg font-bold">💬 Ask Jade</h2>
          <p className="text-xs opacity-80">Your ML trading translator & code helper</p>
          {enableVoice && (
            <div className="mt-2 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={toggleListening}
                disabled={!voice.sttSupported}
                className={`px-3 py-1 rounded border font-hacker text-xs transition ${
                  voice.listening
                    ? 'bg-red-500 text-white border-red-400'
                    : 'border-hacker-green text-hacker-green hover:bg-hacker-green hover:text-black'
                } ${!voice.sttSupported ? 'opacity-50 cursor-not-allowed' : ''}`}
                title={voice.sttSupported ? (voice.listening ? 'Stop voice input' : 'Start voice input') : 'Voice input not supported in this browser'}
              >
                {voice.listening ? '🎙️ LISTENING… (tap to stop)' : '🎙️ VOICE'}
              </button>
              <button
                type="button"
                onClick={() => voice.setAutoSpeak(v => !v)}
                disabled={!voice.ttsSupported}
                className={`px-3 py-1 rounded border font-hacker text-xs transition ${
                  voice.autoSpeak
                    ? 'bg-hacker-green text-black border-hacker-green'
                    : 'border-hacker-green/60 text-hacker-green/80 hover:border-hacker-green hover:text-hacker-green'
                } ${!voice.ttsSupported ? 'opacity-50 cursor-not-allowed' : ''}`}
                title={voice.ttsSupported ? 'Toggle read-aloud replies' : 'Read-aloud not supported in this browser'}
              >
                {voice.autoSpeak ? '🔊 READ ALOUD: ON' : '🔊 READ ALOUD: OFF'}
              </button>
            </div>
          )}
          {enableVoice && voice.listening && voice.lastTranscript && (
            <div className="mt-2 px-3 text-left text-2xs text-hacker-green/70">
              <span className="opacity-60">Heard:</span> {voice.lastTranscript}
            </div>
          )}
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
      <div className="p-3 bg-gray-900 border-t border-hacker-green flex-shrink-0 relative z-10">
        <form onSubmit={(e) => { e.preventDefault(); sendMessage(inputValue); }} className="flex gap-2">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Ask Jade about trading, models, or code..."
            className="flex-1 px-3 py-2 bg-black border-2 border-hacker-green rounded text-hacker-green placeholder-hacker-green/60 focus:outline-none focus:ring-2 focus:ring-hacker-green"
            disabled={isLoading}
          />
          {enableVoice && (
            <button
              type="button"
              onClick={toggleListening}
              disabled={isLoading || !voice.sttSupported}
              className={`px-3 py-2 rounded font-bold border ${
                voice.listening
                  ? 'bg-red-500 text-white border-red-400'
                  : 'bg-black text-hacker-green border-hacker-green hover:bg-hacker-green hover:text-black'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
              title={voice.sttSupported ? 'Voice input' : 'Voice input not supported'}
            >
              🎙️
            </button>
          )}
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
        <h2 className="text-xs font-bold text-hacker-green">💬 Ask Jade <span className="text-2xs opacity-50">(click to expand)</span></h2>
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
      <div className="p-1 bg-black border-t border-hacker-green flex-shrink-0 relative z-10" onClick={(e) => e.stopPropagation()}>
        <form onSubmit={(e) => { e.preventDefault(); sendMessage(inputValue); }} className="flex gap-1">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Ask Jade..."
            className="flex-1 px-1 py-0.5 bg-black border border-hacker-green rounded text-hacker-green text-2xs placeholder-hacker-green/70 focus:outline-none focus:border-green-400"
            disabled={isLoading}
          />
        </form>
      </div>
    </div>
  );
};

export default MLChat;
