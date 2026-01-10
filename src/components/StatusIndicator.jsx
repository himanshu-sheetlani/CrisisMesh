import React from 'react';
import { Wifi, WifiOff, RefreshCw } from 'lucide-react';
import { clsx } from 'clsx';
import PropTypes from 'prop-types';

const StatusIndicator = ({ status }) => {
  // status: 'offline' | 'connected' | 'syncing'

  const getStatusConfig = () => {
    switch (status) {
      case 'connected':
        return {
          icon: Wifi,
          text: 'Mesh Connected',
          color: 'text-green-500',
          bg: 'bg-green-500/10',
          border: 'border-green-500/20'
        };
      case 'syncing':
      case 'connecting': // Handle 'connecting' from Home.jsx
        return {
          icon: RefreshCw,
          text: status === 'connecting' ? 'Connecting...' : 'Syncing...',
          color: 'text-blue-500',
          bg: 'bg-blue-500/10',
          border: 'border-blue-500/20',
          animate: 'animate-spin'
        };
      case 'online':
        return {
            icon: Wifi,
            text: 'Online',
            color: 'text-sky-500',
            bg: 'bg-sky-500/10',
            border: 'border-sky-500/20'
        };
      case 'offline':
      default:
        return {
          icon: WifiOff,
          text: 'Offline',
          color: 'text-red-500',
          bg: 'bg-red-500/10',
          border: 'border-red-500/20'
        };
    }
  };

  const config = getStatusConfig();
  const Icon = config.icon;

  return (
    <div className={clsx(
      "flex items-center gap-2 px-3 py-1.5 rounded-full border backdrop-blur-sm transition-all duration-300",
      config.bg,
      config.border
    )}>
      <Icon className={clsx("w-4 h-4", config.color, config.animate)} />
      <span className={clsx("text-sm font-medium", config.color)}>
        {config.text}
      </span>
    </div>
  );
};

StatusIndicator.propTypes = {
  status: PropTypes.oneOf(['offline', 'connected', 'syncing', 'connecting', 'online'])
};

export default StatusIndicator;
