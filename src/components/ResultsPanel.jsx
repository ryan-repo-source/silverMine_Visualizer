import React from 'react';
import { motion } from 'framer-motion';
import { FiDownload, FiShare2, FiHeart } from 'react-icons/fi';

export default function ResultsPanel({ results, onDownload, onShare }) {
  if (!results || Object.keys(results).length === 0) {
    return null;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white border border-gray-200 rounded-2xl p-6"
    >
      <div className="flex items-center gap-2 mb-4">
        <span className="w-2 h-2 bg-[#a57b4f] rounded-full"></span>
        <h2 className="text-xl font-semibold">Results</h2>
      </div>

      <div className="space-y-4">
        {Object.entries(results).map(([wallIndex, resultUrl]) => (
          <motion.div
            key={wallIndex}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="border border-gray-200 rounded-xl p-4"
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-medium text-gray-800">Wall {parseInt(wallIndex) + 1}</h3>
              <div className="flex gap-2">
                <button
                  onClick={() => onDownload(resultUrl, `wall-${parseInt(wallIndex) + 1}-result.jpg`)}
                  className="p-2 text-gray-600 hover:text-[#a57b4f] hover:bg-gray-100 rounded-lg transition-colors"
                  title="Download"
                >
                  <FiDownload className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onShare && onShare(resultUrl)}
                  className="p-2 text-gray-600 hover:text-[#a57b4f] hover:bg-gray-100 rounded-lg transition-colors"
                  title="Share"
                >
                  <FiShare2 className="w-4 h-4" />
                </button>
                <button
                  className="p-2 text-gray-600 hover:text-red-500 hover:bg-gray-100 rounded-lg transition-colors"
                  title="Like"
                >
                  <FiHeart className="w-4 h-4" />
                </button>
              </div>
            </div>
            
            <div className="rounded-lg overflow-hidden">
              <img
                src={resultUrl}
                alt={`Wall ${parseInt(wallIndex) + 1} result`}
                className="w-full h-32 object-cover"
              />
            </div>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}