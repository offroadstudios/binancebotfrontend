import React, { useState } from 'react';
import MLChat from '../MLChat/MLChat.jsx';

/**
 * JadeFloatingChat
 * Global "Ask Jade" corner button + drawer.
 * Uses existing backend endpoint: POST /api/ml/chat (Jade / MLChatService).
 */
const JadeFloatingChat = () => {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Floating Button - Highly Visible */}
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-8 right-6 z-[10001] px-6 py-4 rounded-full font-hacker font-bold text-lg text-white bg-gradient-to-r from-purple-600 to-purple-800 shadow-2xl border-2 border-purple-400 shadow-purple-500/60 hover:scale-110 active:scale-95 transition-all duration-200 animate-pulse"
        title="Ask Jade - AI Trading Assistant"
        style={{
          bottom: 'max(2rem, env(safe-area-inset-bottom) + 2rem)',
          right: 'max(1.5rem, env(safe-area-inset-right) + 1.5rem)'
        }}
      >
        💬 JADE
      </button>

      {/* Drawer */}
      {open && (
        <div className="fixed inset-0 z-[10002]">
          <div
            className="absolute inset-0 bg-black/70"
            onClick={() => setOpen(false)}
          />

          <div className="absolute bottom-0 right-0 w-full sm:w-[420px] h-[85vh] sm:h-[90vh] p-3">
            <div className="h-full w-full bg-black border-2 border-hacker-green rounded-lg overflow-hidden flex flex-col">
              <div className="flex items-center justify-between px-3 py-2 border-b border-hacker-green bg-black">
                <div className="text-hacker-green font-hacker font-bold text-sm">
                  💬 Ask Jade
                </div>
                <button
                  onClick={() => setOpen(false)}
                  className="text-hacker-green font-hacker text-sm px-2 py-1 border border-hacker-green rounded hover:bg-hacker-green hover:text-black transition"
                  title="Close"
                >
                  X
                </button>
              </div>
              <div className="flex-1 min-h-0">
                <MLChat isFullSize enableVoice />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default JadeFloatingChat;


