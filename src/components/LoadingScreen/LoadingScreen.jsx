import React, { useState, useEffect, memo } from 'react';

const LoadingScreen = () => {
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState(0);
  const [status, setStatus] = useState('Initializing...');

  const steps = [
    'Connecting to Redis...',
    'Loading ML Engine...',
    'Initializing Trading Engine...',
    'Connecting to Binance API...',
    'Loading Dashboard...'
  ];

  useEffect(() => {
    let stepIndex = 0;
    const interval = setInterval(() => {
      if (stepIndex < steps.length) {
        setStatus(steps[stepIndex]);
        setCurrentStep(stepIndex);
        setProgress((stepIndex + 1) * 20);
        stepIndex++;
      } else {
        clearInterval(interval);
        // Test backend connection
        fetch('/api/test')
          .then(response => response.json())
          .then(data => {
            if (data.status === 'Server is running') {
              setStatus('✅ Dashboard Ready!');
              setProgress(100);
              // Hide loading screen after a moment
              setTimeout(() => {
                const loadingScreen = document.querySelector('.loading-screen');
                if (loadingScreen) {
                  loadingScreen.style.display = 'none';
                }
              }, 1000);
            } else {
              setStatus('❌ Backend connection failed');
            }
          })
          .catch(error => {
            setStatus('❌ Backend connection failed');
            console.error('Backend connection error:', error);
          });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="loading-screen fixed inset-0 bg-black flex flex-col items-center justify-center z-50">
      <div className="loading-logo mb-8">
        <pre className="text-hacker-green font-hacker text-xs leading-tight">
{`    ██╗██████╗     ██╗    ██╗ ██████╗ ██████╗ ██╗     ██████╗     ██████╗██████╗ ██╗   ██╗██████╗ ████████╗ ██████╗ 
    ██║██╔══██╗    ██║    ██║██╔═══██╗██╔══██╗██║     ██╔══██╗   ██╔════╝██╔══██╗╚██╗ ██╔╝██╔══██╗╚══██╔══╝██╔═══██╗
    ██║██║  ██║    ██║ █╗ ██║██║   ██║██████╔╝██║     ██████╔╝   ██║     ██████╔╝ ╚████╔╝ ██████╔╝   ██║   ██║   ██║
    ██║██║  ██║    ██║███╗██║██║   ██║██╔══██╗██║     ██╔══██╗   ██║     ██╔══██╗  ╚██╔╝  ██╔═══╝    ██║   ██║   ██║
    ██║██████╔╝    ╚███╔███╔╝╚██████╔╝██║  ██║███████╗██████╔╝   ╚██████╗██║  ██║   ██║   ██║        ██║   ╚██████╔╝
    ╚═╝╚═════╝      ╚══╝╚══╝  ╚═════╝ ╚═╝  ╚═╝╚══════╝╚═════╝     ╚═════╝╚═╝  ╚═╝   ╚═╝   ╚═╝        ╚═╝    ╚═════╝`}
        </pre>
      </div>
      
      <h1 className="text-hacker-green text-2xl font-bold font-hacker mb-8 glowing-text">
        🚀 JD's World of Crypto
      </h1>
      
      <div className="loading-bar w-80 h-4 bg-black border-2 border-hacker-green rounded-lg overflow-hidden mb-4">
        <div 
          className="loading-progress h-full bg-gradient-to-r from-hacker-green to-green-300 transition-all duration-500 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>
      
      <div className="loading-text text-hacker-green font-hacker text-lg mb-2">
        {status}
      </div>
      
      <div className="loading-steps text-hacker-green font-hacker text-sm">
        Step {currentStep + 1} of {steps.length}: {steps[currentStep] || 'Complete'}
      </div>
    </div>
  );
};

export default memo(LoadingScreen);