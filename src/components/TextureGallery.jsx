import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiImage, FiZap, FiCheck } from 'react-icons/fi';

const textureNames = {
  't1.png': 'Dover Cliff',
  't2.png': 'Evening Gray',
  't3.png': 'Monument Valley',
  't4.png': 'Marin Fog',
  't5.png': 'Dakota Sunset',
  't6.png': 'Aspen Peak',
  't7.png': 'Rainier',
  't8.png': 'Graphite'
};

export default function TextureGallery({ 
  textures, 
  selectedTexture, 
  onSelectTexture, 
  onApplyTexture, 
  loading 
}) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <span className="w-2 h-2 bg-[#a57b4f] rounded-full"></span>
        <h2 className="text-xl font-semibold text-gray-800">Choose Texture</h2>
      </div>
      
      <p className="text-gray-600 text-sm mb-4">
        Select a texture to transform your wall. Each texture is AI-optimized for realistic application.
      </p>

      {/* Texture Grid */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        {textures.map((texture, index) => (
          <motion.div
            key={texture}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.1 }}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => onSelectTexture(texture)}
            className={`relative cursor-pointer rounded-xl overflow-hidden group border-2 transition-all duration-300 ${
              selectedTexture === texture
                ? 'border-[#a57b4f] shadow-md shadow-[#a57b4f]/20'
                : 'border-gray-300 hover:border-[#a57b4f]'
            }`}
          >
            {/* Texture Image */}
            <div className="aspect-square relative">
              <img
                src={`/textures/${texture}`}
                alt={textureNames[texture]}
                className="w-full h-full object-cover"
              />
              
              {/* Overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 opacity-100 transition-opacity" />
              
              {/* Selection Check */}
              <AnimatePresence>
                {selectedTexture === texture && (
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                    className="absolute top-2 right-2 w-6 h-6 bg-[#a57b4f] rounded-full flex items-center justify-center"
                  >
                    <FiCheck className="w-4 h-4 text-white" />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Hover Icon */}
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <div className="w-12 h-12 bg-white/70 backdrop-blur-sm rounded-full flex items-center justify-center">
                  <FiImage className="w-6 h-6 text-[#a57b4f]" />
                </div>
              </div>
            </div>

            {/* Texture Name */}
            <div className="absolute bottom-0 left-0 right-0 p-3">
              <h3 className="text-white text-sm font-medium">{textureNames[texture]}</h3>
            </div>

            {/* Selection Border */}
            {selectedTexture === texture && (
              <motion.div
                layoutId="texture-selection"
                className="absolute inset-0 border-2 border-[#a57b4f] rounded-xl pointer-events-none"
                initial={false}
                transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
              />
            )}
          </motion.div>
        ))}
      </div>

      {/* Apply Button */}
      <AnimatePresence>
        {selectedTexture && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-3"
          >
            <div className="p-3 bg-[#a57b4f]/10 border border-[#a57b4f]/30 rounded-lg">
              <div className="flex items-center gap-2 text-[#a57b4f] text-sm mb-2">
                <FiCheck className="w-4 h-4" />
                {textureNames[selectedTexture]} selected
              </div>
              <p className="text-gray-500 text-xs">Ready to transform your wall with AI Texture!</p>
            </div>

            <motion.button
              onClick={onApplyTexture}
              disabled={loading}
              whileHover={{ scale: loading ? 1 : 1.02 }}
              whileTap={{ scale: loading ? 1 : 0.98 }}
              className={`w-full py-4 rounded-xl font-semibold text-white flex items-center justify-center gap-2 transition-all ${
                loading
                  ? 'bg-gray-400 cursor-not-allowed'
                  : 'bg-[#a57b4f] hover:shadow-lg hover:shadow-[#a57b4f]/30'
              }`}
            >
              {loading ? (
                <>
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                    className="w-5 h-5 border-2 border-white border-t-transparent rounded-full"
                  />
                  Applying Texture...
                </>
              ) : (
                <>
                  <FiZap className="w-5 h-5" />
                  Apply Texture
                </>
              )}
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
