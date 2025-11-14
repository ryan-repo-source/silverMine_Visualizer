import React from 'react';
import { motion } from 'framer-motion';
import { FiUpload, FiEye, FiMousePointer, FiImage, FiZap } from 'react-icons/fi';

const stepIcons = [FiUpload, FiEye, FiMousePointer, FiImage, FiZap];

export default function StepIndicator({ steps, currentStep }) {
  return (
    <div className="w-full py-4 px-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 w-full">
        {steps.map((step, index) => {
          const Icon = stepIcons[index];
          const isCompleted = index < currentStep;
          const isCurrent = index === currentStep;

          let status = 'Upcoming';
          if (isCompleted) status = 'Completed';
          else if (isCurrent) status = 'In Progress';

          return (
            <motion.div
              key={step.id}
              className={`relative flex items-center gap-3 p-3 rounded-lg border transition-all duration-300
                ${isCurrent ? 'border-[#a57b4f] bg-white shadow-md scale-[1.02]' : 'bg-gray-50 border-gray-200'}`}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              {/* Status badge */}
              <div className={`absolute top-2 right-2 text-[10px] font-medium px-1.5 py-0.5 rounded 
                ${isCompleted ? 'bg-green-100 text-green-600' : isCurrent ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 text-gray-400'}`}>
                {status}
              </div>

              {/* Icon */}
              <div className={`w-10 h-10 min-w-[40px] rounded-full flex items-center justify-center text-sm
                ${isCompleted ? 'bg-green-500 text-white' : isCurrent ? 'bg-[#a57b4f] text-white' : 'bg-gray-200 text-gray-500'}`}>
                <Icon className="w-5 h-5" />
              </div>

              {/* Text Section */}
              <div className="flex flex-col">
                <h4 className="text-sm font-semibold text-gray-800">{step.title}</h4>
                <p className="text-xs text-gray-500 leading-snug">{step.description}</p>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
