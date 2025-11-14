import React from 'react';
import { motion } from 'framer-motion';
import { FiTarget, FiCheck } from 'react-icons/fi';

export default function WallSelector({ walls, selectedWall, onSelectWall, loading, onHoverWall }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <span className="w-2 h-2 bg-[#a57b4f] rounded-full"></span>
        <h2 className="text-xl font-semibold">Select Wall</h2>
      </div>
      
      <p className="text-slate-400 text-sm mb-4">
        AI detected {walls.length} wall{walls.length !== 1 ? 's' : ''} in your image. Choose which one to transform:
      </p>
      <div className='max-h-[70vh] overflow-y-auto'>
        <div className="grid grid-cols-1 gap-3">
          {walls.map((wall, index) => (
            <motion.button
              key={index}
              onClick={() => !loading && onSelectWall(index)}
              onMouseMove={() => !loading && onHoverWall(index)}
              disabled={loading}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
              whileTap={{ scale: 0.98 }}
              className={`relative p-2 rounded-xl border-1 text-left transition-all duration-300 ${
                selectedWall === index
                  ? 'border-gray-200 bg-gray-400/10 shadow-lg shadow-gray-200'
                  : 'border-gray-200 bg-gray-100/50 hover:border-gray-400 hover:bg-gray-200/50'
              } ${loading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                    selectedWall === index 
                      ? 'bg-[#a57b4f] text-white' 
                      : 'bg-gray-700 text-gray-300'
                  }`}>
                    {selectedWall === index ? (
                      <FiCheck className="w-5 h-5" />
                    ) : (
                      <FiTarget className="w-5 h-5" />
                    )}
                  </div>
                  
                  <div>
                    <h3 className="font-medium text-black">Wall {index + 1}</h3>
                  </div>
                </div>

                {selectedWall === index && (
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="w-3 h-3 bg-[#a57b4f] rounded-full"
                  />
                )}
              </div>

              {/* Selection indicator */}
              {selectedWall === index && (
                <motion.div
                  layoutId="wall-selection"
                  className="absolute inset-0 border-2 border-[#a57b4f] rounded-xl pointer-events-none"
                  initial={false}
                  transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                />
              )}
            </motion.button>
          ))}
        </div>
      </div>

      {selectedWall !== null && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 p-3 bg-green-500/10 border border-green-500/30 rounded-lg"
        >
          <div className="flex items-center gap-2 text-green-400 text-sm">
            <FiCheck className="w-4 h-4" />
            Wall {selectedWall + 1} selected. Proceeding to texture selection...
          </div>
        </motion.div>
      )}
    </div>
  );
}