import { useState, useEffect, useRef } from 'react';

/**
 * Stock Ticker Animation Hook
 * Creates a smooth ticker animation when numbers change
 */
export const useTickerAnimation = (value, formatFn = (v) => v) => {
  const [displayValue, setDisplayValue] = useState(value);
  const [isAnimating, setIsAnimating] = useState(false);
  const [direction, setDirection] = useState(null);
  const previousValueRef = useRef(value);
  const animationTimeoutRef = useRef(null);

  useEffect(() => {
    const prevValue = previousValueRef.current;
    
    // Only animate if value actually changed and is a number
    if (prevValue !== value && typeof value === 'number' && !isNaN(value)) {
      // Clear any existing animation
      if (animationTimeoutRef.current) {
        clearTimeout(animationTimeoutRef.current);
      }

      const isIncrease = value > prevValue;
      setDirection(isIncrease ? 'up' : 'down');
      setIsAnimating(true);

      // Animate the transition - Enhanced stock ticker effect
      const startValue = prevValue;
      const endValue = value;
      const steps = 15; // More steps = smoother stock ticker animation
      const stepDelay = 30; // Faster steps = more responsive ticker feel
      const totalDuration = steps * stepDelay;

      let currentStep = 0;

      const animateStep = () => {
        if (currentStep <= steps) {
          // Enhanced easing function for more realistic stock ticker animation
          const progress = currentStep / steps;
          // Use cubic easing for smoother, more natural ticker movement
          const easeProgress = progress < 0.5
            ? 4 * progress * progress * progress
            : 1 - Math.pow(-2 * progress + 2, 3) / 2;
          
          // Add slight randomness for more realistic ticker effect (within 0.1% of value)
          const randomFactor = 1 + (Math.random() - 0.5) * 0.002;
          const intermediateValue = (startValue + (endValue - startValue) * easeProgress) * randomFactor;
          
          setDisplayValue(intermediateValue);
          
          currentStep++;
          setTimeout(animateStep, stepDelay);
        } else {
          // Animation complete
          setDisplayValue(endValue);
          setIsAnimating(false);
          setTimeout(() => setDirection(null), 300);
        }
      };

      animateStep();
      previousValueRef.current = value;
    } else {
      // Just update without animation
      setDisplayValue(value);
    }

    return () => {
      if (animationTimeoutRef.current) {
        clearTimeout(animationTimeoutRef.current);
      }
    };
  }, [value]);

  return {
    displayValue: formatFn(displayValue),
    isAnimating,
    direction,
  };
};


