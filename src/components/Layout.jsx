import React from 'react';
import StatusIndicator from './StatusIndicator';
import { ShieldAlert } from 'lucide-react';
import PropTypes from 'prop-types';

const Layout = ({ children, status = 'offline' }) => {
  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-gray-950/80 backdrop-blur-md border-b border-gray-800">
        <div className="max-w-md md:max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-6 h-6 text-red-500" />
            <h1 className="text-lg font-bold tracking-tight">CrisisMesh</h1>
          </div>
          <StatusIndicator status={status} />
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-md md:max-w-7xl mx-auto w-full p-4 flex flex-col gap-8 pb-20">
        {children}
      </main>

      {/* Footer / Info */}
      <footer className="py-6 text-center text-xs text-gray-600">
        <p>Emergency Coordination System v0.1.0</p>
        <p>Offline-First • Mesh-Ready</p>
      </footer>
    </div>
  );
};

Layout.propTypes = {
  children: PropTypes.node,
  status: PropTypes.string
};

export default Layout;
