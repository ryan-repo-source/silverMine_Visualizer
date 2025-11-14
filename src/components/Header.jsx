import React from 'react';
import { motion } from 'framer-motion';
import { FiHome, FiRefreshCw } from 'react-icons/fi';

export default function Header({ onReset }) {
  return (
    <motion.header
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white/80 backdrop-blur-sm border-b border-gray-200 sticky top-0 z-40"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-[#a57b4f] rounded-lg flex items-center justify-center">
              <FiHome className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Wall Texture AI</h1>
              <p className="text-sm text-gray-500">Transform your walls with AI</p>
            </div>
          </div>
          
          <button
            onClick={onReset}
            className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:text-[#a57b4f] hover:bg-gray-100 rounded-lg transition-colors"
          >
            <FiRefreshCw className="w-4 h-4" />
            <span className="text-sm font-medium">Reset</span>
          </button>
        </div>
      </div>
    </motion.header>
  );
}