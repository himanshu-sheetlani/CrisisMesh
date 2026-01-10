import React, { useState, useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import { clsx } from 'clsx';
import PropTypes from 'prop-types';
import { sendSOS, cancelSOS } from '../utils/system';

const SOSButton = ({ onTrigger, onCancel }) => {
  const [isPressed, setIsPressed] = useState(false);
  const [countdown, setCountdown] = useState(3);
  const [active, setActive] = useState(false);

  useEffect(() => {
    let timer;
    if (isPressed && !active) {
      timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            setActive(true);
            // Trigger SOS via system logic; defer external updates to next tick
            setTimeout(() => {
              sendSOS().then((result) => {
                console.log('SOS triggered:', result);
              });
              onTrigger?.();
            }, 0);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      setCountdown(3);
    }
    return () => clearInterval(timer);
  }, [isPressed, active, onTrigger]);

  const handlePressStart = () => {
    if (active) return;
    setIsPressed(true);
  };

  const handlePressEnd = () => {
    if (active) return;
    setIsPressed(false);
    setCountdown(3);
  };

  const handleReset = () => {
    // Cancel SOS via prop logic
    onCancel?.();
    
    // Also call system stub if needed, but prop is primary now
    cancelSOS().then(result => {
      console.log('SOS cancelled:', result);
    });

    setActive(false);
    setIsPressed(false);
    setCountdown(3);
  };

  return (
    <div className="flex flex-col items-center justify-center gap-6 p-4">
      <button
        onMouseDown={handlePressStart}
        onMouseUp={handlePressEnd}
        onTouchStart={handlePressStart}
        onTouchEnd={handlePressEnd}
        onMouseLeave={handlePressEnd}
        className={clsx(
          "relative w-64 h-64 rounded-full flex flex-col items-center justify-center transition-all duration-300 shadow-2xl select-none",
          active 
            ? "bg-red-600 animate-pulse shadow-red-900/50" 
            : isPressed 
              ? "bg-red-500 scale-95" 
              : "bg-red-500 hover:bg-red-400 hover:scale-105"
        )}
      >
        {active ? (
          <>
            <AlertTriangle className="w-24 h-24 text-white mb-2" />
            <span className="text-2xl font-bold text-white uppercase tracking-wider">
              SOS SENT
            </span>
          </>
        ) : (
          <>
            <span className="text-6xl font-black text-white tracking-widest">
              SOS
            </span>
            {isPressed && (
              <span className="absolute bottom-12 text-xl font-bold text-white/90">
                Hold {countdown}s
              </span>
            )}
            {!isPressed && (
              <span className="absolute bottom-12 text-sm font-medium text-white/70 uppercase tracking-wide">
                Hold to Trigger
              </span>
            )}
          </>
        )}
        
        {/* Ripple effect rings */}
        {!active && (
            <>
                <div className="absolute inset-0 rounded-full border-4 border-red-500/30 animate-ping" style={{ animationDuration: '3s' }}></div>
                <div className="absolute inset-0 rounded-full border-4 border-red-500/20 animate-ping" style={{ animationDuration: '3s', animationDelay: '1s' }}></div>
            </>
        )}
      </button>

      {active && (
        <button 
          onClick={handleReset}
          className="px-6 py-2 bg-gray-800 text-gray-200 rounded-lg hover:bg-gray-700 transition-colors font-medium"
        >
          Cancel / Reset
        </button>
      )}
    </div>
  );
};

SOSButton.propTypes = {
  onTrigger: PropTypes.func,
  onCancel: PropTypes.func
};

export default SOSButton;
