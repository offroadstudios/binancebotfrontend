import React from 'react';

/**
 * Mobile Empty State Component
 * Provides elegant empty states for mobile components
 */
const MobileEmptyState = ({ 
  icon = '📭', 
  title = 'No Data Available', 
  message = 'There is no data to display at this time.',
  actionLabel,
  onAction 
}) => {
  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
      <div className="text-6xl mb-4 animate-bounce-subtle">{icon}</div>
      <h3 className="text-hacker-green font-hacker font-bold text-lg mb-2">
        {title}
      </h3>
      <p className="text-hacker-green/70 font-hacker text-sm mb-6 max-w-sm">
        {message}
      </p>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="px-4 py-2 bg-hacker-green/10 border-2 border-hacker-green rounded-lg text-hacker-green font-hacker text-sm hover:bg-hacker-green/20 transition-all active:scale-95"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};

export default MobileEmptyState;

