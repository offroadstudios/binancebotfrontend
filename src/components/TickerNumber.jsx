import React from 'react';
import { useTickerAnimation } from '../hooks/useTickerAnimation.js';
import { useAuth } from '../contexts/AuthContext.jsx';

/**
 * TickerNumber Component
 * Displays a number with stock ticker animation when it changes
 */
const TickerNumber = ({ 
  value, 
  formatFn = (v) => v,
  className = '',
  color = 'text-hacker-green',
  style = {}
}) => {
  const { displayValue, isAnimating, direction } = useTickerAnimation(value, formatFn);
  const { shouldMaskNumbers } = useAuth();
  
  const animationClass = isAnimating 
    ? direction === 'up' 
      ? 'animate-ticker-up' 
      : 'animate-ticker-down'
    : '';
  
  return (
    <span 
      className={`${color} ${animationClass} transition-all duration-300 inline-block ${className}`}
      style={{
        fontVariantNumeric: 'tabular-nums',
        letterSpacing: '0.02em',
        textShadow: isAnimating ? '0 0 12px currentColor, 0 0 6px currentColor' : '0 0 3px currentColor',
        maxWidth: '100%',
        width: '100%',
        display: 'inline-block',
        textAlign: 'center',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        lineHeight: '1.1',
        ...style
      }}
    >
      {shouldMaskNumbers ? '****' : displayValue}
    </span>
  );
};

export default TickerNumber;

