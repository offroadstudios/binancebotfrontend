import React from 'react';

/**
 * Mobile Tab Navigation Component
 * Provides bottom tab navigation on mobile devices
 * Hidden on desktop (md and above)
 */
const MobileTabNavigation = ({ activeTab, onTabChange }) => {
  const tabs = [
    { id: 'account', label: 'Account', icon: '💰', shortLabel: 'Account' },
    { id: 'trades', label: 'Trades', icon: '💹', shortLabel: 'Trades' },
    { id: 'ml', label: 'ML', icon: '🧠', shortLabel: 'ML' },
    { id: 'market', label: 'Market', icon: '📈', shortLabel: 'Market' },
    { id: 'opportunities', label: 'Opportunities', icon: '🚀', shortLabel: 'Opps' },
    { id: 'stats', label: 'Stats', icon: '📊', shortLabel: 'Stats' },
    { id: 'analysis', label: 'Analysis', icon: '🔍', shortLabel: 'Analysis' },
    { id: 'tools', label: 'Tools', icon: '🔧', shortLabel: 'Tools' },
  ];

  // Map various detail types to tab IDs
  const getTabIdForDetailType = (detailType) => {
    if (detailType === 'trades' || detailType?.includes('trade') || detailType?.includes('position')) return 'trades';
    if (detailType === 'account' || detailType?.includes('account') || detailType?.includes('balance')) return 'account';
    if (detailType === 'stats' || detailType?.includes('stat')) return 'stats';
    if (detailType === 'ml' || detailType?.includes('ml') || detailType?.includes('prediction')) return 'ml';
    if (detailType === 'market' || detailType?.includes('market') || detailType?.includes('risers') || detailType?.includes('fallers') || detailType?.includes('vwap') || detailType?.includes('volume')) return 'market';
    if (detailType === 'opportunities' || detailType?.includes('trading-') || detailType?.includes('trailing') || detailType?.includes('confluence') || detailType?.includes('entry-zones')) return 'opportunities';
    if (detailType === 'analysis' || detailType?.includes('ta') || detailType?.includes('garch') || detailType?.includes('technical') || detailType?.includes('historical')) return 'analysis';
    if (detailType === 'tools' || detailType?.includes('indicators') || detailType?.includes('coin-checker') || detailType?.includes('redis') || detailType?.includes('system')) return 'tools';
    return activeTab; // Keep current tab if unknown
  };

  return (
    <div 
      className="md:hidden fixed bottom-0 left-0 right-0 bg-black/95 backdrop-blur-md border-t-2 border-hacker-green z-50 safe-area-inset-bottom shadow-2xl shadow-hacker-green/30"
      role="navigation"
      aria-label="Mobile Navigation"
    >
      <div className="flex justify-start items-center h-18 px-2 py-2 gap-1 overflow-x-auto scrollbar-hide snap-x snap-mandatory" style={{ scrollSnapType: 'x mandatory', WebkitOverflowScrolling: 'touch' }}>
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id || 
            (tab.id === 'account' && (activeTab?.includes('account') || activeTab?.includes('balance'))) ||
            (tab.id === 'trades' && (activeTab?.includes('trade') || activeTab?.includes('position'))) ||
            (tab.id === 'stats' && activeTab?.includes('stat')) ||
            (tab.id === 'ml' && (activeTab?.includes('ml') || activeTab?.includes('prediction'))) ||
            (tab.id === 'market' && (activeTab?.includes('market') || activeTab?.includes('risers') || activeTab?.includes('fallers') || activeTab?.includes('vwap') || activeTab?.includes('volume'))) ||
            (tab.id === 'opportunities' && (activeTab?.includes('trading-') || activeTab?.includes('trailing') || activeTab?.includes('confluence') || activeTab?.includes('entry-zones'))) ||
            (tab.id === 'analysis' && (activeTab?.includes('analysis') || activeTab?.includes('ta') || activeTab?.includes('garch') || activeTab?.includes('technical') || activeTab?.includes('historical'))) ||
            (tab.id === 'tools' && (activeTab?.includes('tools') || activeTab?.includes('indicators') || activeTab?.includes('coin-checker') || activeTab?.includes('redis') || activeTab?.includes('system')));
          
          return (
            <button
              key={tab.id}
              onClick={() => {
                if (navigator.vibrate) navigator.vibrate(10);
                onTabChange(tab.id);
                // Don't dispatch ui:details for tab navigation - it's handled by onTabChange
              }}
              className={`
                relative flex flex-col items-center justify-center 
                px-2 py-2 rounded-xl transition-all duration-300
                ${isActive
                  ? 'bg-hacker-green text-black shadow-lg shadow-hacker-green/60 scale-105 animate-bounce-subtle' 
                  : 'text-hacker-green hover:bg-hacker-green/10 active:bg-hacker-green/20'
                }
                min-w-[50px] flex-shrink-0 max-w-[70px]
                active:scale-95
                focus:outline-none focus:ring-2 focus:ring-hacker-green focus:ring-offset-2 focus:ring-offset-black
              `}
              title={tab.label}
              aria-label={tab.label}
              aria-current={isActive ? 'page' : undefined}
            >
              <span className={`text-xl mb-0.5 transition-all duration-300 ${isActive ? 'scale-110 animate-bounce-subtle' : 'scale-100'}`}>{tab.icon}</span>
              <span className={`text-[9px] font-hacker font-bold leading-tight text-center transition-opacity duration-300 ${isActive ? 'opacity-100' : 'opacity-80'}`}>
                {tab.shortLabel}
              </span>
              {isActive && (
                <>
                  <div className="absolute -top-1 left-1/2 transform -translate-x-1/2 w-1 h-1 bg-hacker-green rounded-full animate-pulse"></div>
                  <div className="absolute inset-0 rounded-xl border-2 border-hacker-green/50 animate-pulse"></div>
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default MobileTabNavigation;

