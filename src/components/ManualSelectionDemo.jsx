import React from 'react';
import { motion } from 'framer-motion';
import { FiInfo, FiMousePointer, FiEdit3, FiSquare, FiCircle } from 'react-icons/fi';

export default function ManualSelectionDemo({ isVisible, onClose }) {
  if (!isVisible) return null;

  const tools = [
    {
      icon: FiEdit3,
      name: 'Polygon Tool',
      description: 'Click to add points, double-click to complete',
      steps: ['Click to start polygon', 'Click to add each point', 'Double-click to finish']
    },
    {
      icon: FiEdit3,
      name: 'Freehand Tool',
      description: 'Click and drag to draw freehand selection',
      steps: ['Click and hold to start', 'Drag to draw path', 'Release to finish']
    },
    {
      icon: FiSquare,
      name: 'Rectangle Tool',
      description: 'Click and drag to create rectangle',
      steps: ['Click to set first corner', 'Drag to size rectangle', 'Release to complete']
    },
    {
      icon: FiCircle,
      name: 'Circle Tool',
      description: 'Click center, drag to set radius',
      steps: ['Click to set center', 'Drag to set radius', 'Release to complete']
    }
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="bg-white rounded-2xl p-6 max-w-2xl w-full max-h-[80vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center">
            <FiInfo className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-xl font-semibold">Manual Selection Guide</h2>
            <p className="text-gray-600 text-sm">Learn how to use the selection tools</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tools.map((tool, index) => {
            const IconComponent = tool.icon;
            return (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className="border border-gray-200 rounded-xl p-4"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-8 h-8 bg-[#a57b4f] rounded-lg flex items-center justify-center">
                    <IconComponent className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm">{tool.name}</h3>
                    <p className="text-xs text-gray-600">{tool.description}</p>
                  </div>
                </div>
                <div className="space-y-1">
                  {tool.steps.map((step, stepIndex) => (
                    <div key={stepIndex} className="flex items-center gap-2 text-xs text-gray-700">
                      <span className="w-4 h-4 bg-gray-100 rounded-full flex items-center justify-center text-xs font-medium">
                        {stepIndex + 1}
                      </span>
                      {step}
                    </div>
                  ))}
                </div>
              </motion.div>
            );
          })}
        </div>

        <div className="mt-6 p-4 bg-blue-50 rounded-xl">
          <h3 className="font-semibold text-sm mb-2 flex items-center gap-2">
            <FiMousePointer className="w-4 h-4" />
            Tips for Better Selections
          </h3>
          <ul className="text-xs text-gray-700 space-y-1">
            <li>• Use the polygon tool for precise selections with straight edges</li>
            <li>• Freehand tool works best for organic, curved shapes</li>
            <li>• Rectangle and circle tools are perfect for geometric areas</li>
            <li>• You can create multiple selections and combine them</li>
            <li>• Adjust preview settings to see your selections clearly</li>
          </ul>
        </div>

        <div className="flex justify-end mt-6">
          <button
            onClick={onClose}
            className="bg-[#a57b4f] hover:bg-[#9f6e3b] text-white px-6 py-2 rounded-lg font-medium transition-colors"
          >
            Got it!
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}