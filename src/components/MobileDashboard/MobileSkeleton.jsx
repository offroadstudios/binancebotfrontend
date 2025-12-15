import React from 'react';

/**
 * Mobile Skeleton Loader
 * Provides elegant loading states for mobile components
 */
const MobileSkeleton = ({ type = 'default' }) => {
  if (type === 'metric') {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center animate-pulse">
        <div className="w-32 h-6 bg-hacker-green/20 rounded mb-6"></div>
        <div className="w-48 h-16 bg-hacker-green/20 rounded mb-4"></div>
        <div className="w-24 h-4 bg-hacker-green/10 rounded"></div>
      </div>
    );
  }

  if (type === 'card') {
    return (
      <div className="w-full h-full bg-black border-2 border-hacker-green/30 rounded-3xl p-4 md:p-6 animate-pulse">
        <div className="w-24 h-6 bg-hacker-green/20 rounded mb-4"></div>
        <div className="space-y-3">
          <div className="w-full h-4 bg-hacker-green/10 rounded"></div>
          <div className="w-3/4 h-4 bg-hacker-green/10 rounded"></div>
          <div className="w-1/2 h-4 bg-hacker-green/10 rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex items-center justify-center animate-pulse">
      <div className="text-center">
        <div className="w-16 h-16 border-4 border-hacker-green border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
        <div className="text-hacker-green/70 font-hacker text-sm">Loading...</div>
      </div>
    </div>
  );
};

export default MobileSkeleton;

