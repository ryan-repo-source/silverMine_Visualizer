import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiZap, FiCpu, FiEye, FiImage, FiUpload } from 'react-icons/fi';

export default function LoadingOverlay({ isVisible, message, progress = 0, estimatedTime = 5000 }) {
  const [displayProgress, setDisplayProgress] = useState(0);
  const [timeElapsed, setTimeElapsed] = useState(0);
  const icons = [FiZap, FiCpu, FiEye, FiImage, FiUpload];

  useEffect(() => {
    if (!isVisible) {
      setDisplayProgress(0);
      setTimeElapsed(0);
      return;
    }

    const interval = setInterval(() => {
      setTimeElapsed((prev) => prev + 100);
    }, 100);

    return () => clearInterval(interval);
  }, [isVisible]);

  useEffect(() => {
    if (!isVisible) return;

    const calculateSmartProgress = () => {
      if (progress > 0) {
        setDisplayProgress(progress);
      } else {
        const timeRatio = timeElapsed / estimatedTime;
        let smartProgress;

        if (timeRatio < 0.3) smartProgress = timeRatio * 100;
        else if (timeRatio < 0.7) smartProgress = 30 + (timeRatio - 0.3) * 50;
        else if (timeRatio < 0.9) smartProgress = 50 + (timeRatio - 0.7) * 100;
        else smartProgress = Math.min(90, 70 + (timeRatio - 0.9) * 200);

        setDisplayProgress(Math.min(smartProgress, 95));
      }
    };

    calculateSmartProgress();
  }, [timeElapsed, progress, estimatedTime, isVisible]);

  const getProgressColor = () => `from-[#a57b4f] to-[#a57b4f]`;

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-white/95 backdrop-blur-md flex items-center justify-center"
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="bg-white/90 backdrop-blur-xl border border-gray-200 shadow-2xl rounded-3xl p-8 max-w-md w-full mx-4"
          >
            <div className="flex justify-center mb-8 relative">
              <div className="relative w-20 h-20">
                <motion.div
                  className="absolute inset-0 border-4 border-gray-200 rounded-full"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
                />
                <motion.div
                  className="absolute inset-0 border-4 border-transparent border-t-[#a57b4f] rounded-full"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                />
                <div className="absolute inset-2 bg-gradient-to-br from-[#f9f2ec] to-[#f3e8dc] rounded-full flex items-center justify-center">
                  {icons.map((Icon, index) => (
                    <motion.div
                      key={index}
                      className="absolute inset-0 flex items-center justify-center"
                      animate={{
                        opacity: [0, 1, 1, 0],
                        scale: [0.8, 1, 1, 0.8],
                        rotate: [0, 180]
                      }}
                      transition={{
                        duration: 3,
                        repeat: Infinity,
                        delay: index * 0.6,
                        ease: "easeInOut",
                      }}
                    >
                      <Icon className="w-8 h-8 text-[#5a4631]" />
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>

            <div className="text-center mb-8">
              <motion.h3
                animate={{ 
                  scale: [1, 1.02, 1],
                  textShadow: ["0 0 0px rgba(0,0,0,0)", "0 0 20px rgba(165,123,79,0.3)", "0 0 0px rgba(0,0,0,0)"]
                }}
                transition={{ duration: 2, repeat: Infinity }}
                className="text-2xl font-bold text-gray-800 mb-3"
              >
                AI Processing
              </motion.h3>
              <motion.p 
                key={message}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-gray-600 text-base font-medium"
              >
                {message}
              </motion.p>
            </div>

            <div className="space-y-4">
              <div className="flex justify-between text-sm text-gray-600 font-medium">
                <span>Progress</span>
                <span>{Math.round(displayProgress)}%</span>
              </div>

              <div className="relative">
                <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden shadow-inner">
                  <motion.div
                    className={`h-full bg-gradient-to-r ${getProgressColor()} rounded-full relative`}
                    initial={{ width: '0%' }}
                    animate={{ width: `${displayProgress}%` }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                  >
                    <motion.div
                      className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent"
                      animate={{ x: ['-100%', '100%'] }}
                      transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                    />
                  </motion.div>
                </div>

                <div className="flex justify-between mt-2">
                  {[25, 50, 75, 100].map((milestone) => (
                    <motion.div
                      key={milestone}
                      className={`w-2 h-2 rounded-full transition-colors duration-500 ${
                        displayProgress >= milestone ? 'bg-[#a57b4f]' : 'bg-gray-300'
                      }`}
                      animate={displayProgress >= milestone ? { scale: [1, 1.3, 1] } : {}}
                      transition={{ duration: 0.3 }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-center mt-8 space-x-2">
              {[0, 1, 2, 3, 4].map((index) => (
                <motion.div
                  key={index}
                  className="w-3 h-3 bg-[#a57b4f] rounded-full"
                  animate={{
                    scale: [1, 1.5, 1],
                    opacity: [0.4, 1, 0.4],
                  }}
                  transition={{
                    duration: 1.2,
                    repeat: Infinity,
                    delay: index * 0.15,
                    ease: "easeInOut"
                  }}
                />
              ))}
            </div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mt-6 text-center"
            >
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#f7f1eb] border border-[#e4d5c7] rounded-full">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                  className="w-4 h-4 border-2 border-[#a57b4f] border-t-transparent rounded-full"
                />
                <span className="text-sm font-medium text-[#a57b4f]">
                  {displayProgress < 30
                    ? 'Initializing...'
                    : displayProgress < 60
                    ? 'Processing...'
                    : displayProgress < 90
                    ? 'Finalizing...'
                    : 'Almost ready!'}
                </span>
              </div>
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
