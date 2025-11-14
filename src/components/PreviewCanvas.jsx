import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FiUpload, FiEye, FiImage, FiZap, FiZoomIn, FiZoomOut, 
  FiDownload, FiMaximize2, FiMinimize2, FiRotateCw, FiMove,
  FiAnchor, FiToggleLeft, FiToggleRight
} from 'react-icons/fi';

export default function PreviewCanvas({
  image,
  maskPreview,
  result,
  allResults = {},
  currentStep,
  refPreview,
  refResult
}) {
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [showComparison, setShowComparison] = useState(false);
  const [comparisonSlider, setComparisonSlider] = useState(50);
  const [activeFilter, setActiveFilter] = useState('none');
  
  const canvasRef = useRef(null);
  const imageRef = useRef(null);

  const states = [
    {
      icon: FiUpload,
      title: "Upload Your Image",
      description: "Start by uploading a photo of your room to begin the AI transformation process.",
      gradient: "from-blue-400 to-cyan-500"
    },
    {
      icon: FiEye,
      title: "AI Analysis in Progress",
      description: "Our AI is analyzing your image to detect walls and surfaces.",
      gradient: "from-purple-400 to-pink-500"
    },
    {
      icon: FiImage,
      title: "Select a Wall",
      description: "Choose which wall you'd like to transform from the detected options.",
      gradient: "from-green-400 to-teal-500"
    },
    {
      icon: FiZap,
      title: "Choose Your Style",
      description: "Pick a texture and watch the AI magic happen!",
      gradient: "from-orange-400 to-red-500"
    },
    {
      icon: FiZap,
      title: "Transformation Complete",
      description: "Your wall has been successfully transformed!",
      gradient: "from-emerald-400 to-green-500"
    }
  ];

  const filters = [
    { name: 'none', label: 'Original' },
    { name: 'brightness(1.1) contrast(1.1)', label: 'Vivid' },
    { name: 'sepia(0.3)', label: 'Warm' },
    { name: 'saturate(1.3)', label: 'Vibrant' },
    { name: 'contrast(1.2) brightness(0.9)', label: 'Dramatic' }
  ];

  const state = states[currentStep] || states[0];
  const IconComponent = state.icon;
  const hasResult = Object.keys(allResults).length > 0 || result;

  // Reset position when image changes
  useEffect(() => {
    setPosition({ x: 0, y: 0 });
    setZoom(1);
    setRotation(0);
  }, [image]);

  const handleZoomIn = () => setZoom(prev => Math.min(prev * 1.2, 5));
  const handleZoomOut = () => setZoom(prev => Math.max(prev / 1.2, 0.5));
  const handleResetView = () => {
    setZoom(1);
    setPosition({ x: 0, y: 0 });
    setRotation(0);
  };

  const handleMouseDown = (e) => {
    if (zoom > 1) {
      setIsDragging(true);
      setDragStart({
        x: e.clientX - position.x,
        y: e.clientY - position.y
      });
    }
  };

  const handleMouseMove = (e) => {
    if (isDragging && zoom > 1) {
      setPosition({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y
      });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  useEffect(() => {
    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, dragStart]);

  const downloadImage = async (imageUrl, filename = 'transformed-wall.jpg') => {
    try {
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Download failed:', error);
    }
  };

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  return (
    <div className={`relative transition-all duration-300 ${isFullscreen ? 'fixed inset-0 z-50 bg-white' : 'h-full min-h-[600px]'}`} ref={refPreview}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-4">
          <h2 className="text-xl font-semibold">Preview Canvas</h2>
          <div className="flex items-center gap-2">
            <motion.div 
              animate={{ scale: [1, 1.1, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
              className={`w-3 h-3 rounded-full ${result ? 'bg-green-500' : maskPreview ? 'bg-yellow-500' : image ? 'bg-blue-500' : 'bg-gray-400'}`} 
            />
            <span className="text-sm text-gray-600 font-medium">
              {result ? 'Complete' : maskPreview ? 'Wall Selected' : image ? 'Image Ready' : 'Waiting'}
            </span>
          </div>
        </div>

        {/* Control Bar */}
        {image && (
          <div className="flex items-center gap-2">
            {/* Zoom Controls */}
            <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
              <button onClick={handleZoomOut} className="p-2 hover:bg-white rounded-md transition-colors">
                <FiZoomOut className="w-4 h-4" />
              </button>
              <span className="text-sm font-medium px-2 min-w-[50px] text-center">{Math.round(zoom * 100)}%</span>
              <button onClick={handleZoomIn} className="p-2 hover:bg-white rounded-md transition-colors">
                <FiZoomIn className="w-4 h-4" />
              </button>
            </div>

            {/* View Controls */}
            <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
              <button onClick={handleResetView} className="p-2 hover:bg-white rounded-md transition-colors" title="Reset View">
                <FiMove className="w-4 h-4" />
              </button>
              <button onClick={() => setRotation(prev => prev + 90)} className="p-2 hover:bg-white rounded-md transition-colors" title="Rotate">
                <FiRotateCw className="w-4 h-4" />
              </button>
              <button onClick={toggleFullscreen} className="p-2 hover:bg-white rounded-md transition-colors" title="Fullscreen">
                {isFullscreen ? <FiMinimize2 className="w-4 h-4" /> : <FiMaximize2 className="w-4 h-4" />}
              </button>
            </div>

            {/* Comparison Toggle */}
            {hasResult && (
              <button
                onClick={() => setShowComparison(!showComparison)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg font-medium transition-all ${
                  showComparison ? 'bg-[#a57b4f] text-white' : 'bg-gray-100 hover:bg-gray-200'
                }`}
              >
                <FiAnchor className="w-4 h-4" />
                Compare
              </button>
            )}

            {/* Download Button */}
            {hasResult && (
              <div className="relative group">
                <button
                  onClick={() => downloadImage(result || Object.values(allResults)[0])}
                  className="flex items-center gap-2 bg-[#a57b4f] hover:bg-[#9f6e3b] text-white px-3 py-2 rounded-lg font-medium transition-colors"
                >
                  <FiDownload className="w-4 h-4" />
                  Download
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Filter Bar */}
      {/* {image && (
        <div className="mb-4 px-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-2">
            <span className="text-sm font-medium text-gray-600 whitespace-nowrap">Filters:</span>
            {filters.map((filter) => (
              <button
                key={filter.name}
                onClick={() => setActiveFilter(filter.name)}
                className={`px-3 py-1 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                  activeFilter === filter.name 
                    ? 'bg-blue-500 text-white' 
                    : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>
      )} */}

      {/* Canvas Area */}
      <div className="relative w-full h-full bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl border border-gray-200 overflow-hidden">
        <AnimatePresence mode="wait">
          {!image && (
            <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col items-center justify-center h-[550px] text-center p-8"
              >
                <motion.div
                  animate={{ 
                    scale: [1, 1.05, 1], 
                    rotate: [0, 2, -2, 0],
                    boxShadow: ["0 10px 25px rgba(0,0,0,0.1)", "0 20px 40px rgba(0,0,0,0.15)", "0 10px 25px rgba(0,0,0,0.1)"]
                  }}
                  transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                  className={`w-24 h-24 bg-gradient-to-br ${state.gradient} rounded-3xl flex items-center justify-center mb-8 shadow-lg`}
                >
                  <IconComponent className="w-12 h-12 text-white" />
                </motion.div>
                <motion.h3 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  className="text-2xl font-bold text-gray-800 mb-3"
                >
                  {state.title}
                </motion.h3>
                <motion.p 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                  className="text-gray-600 max-w-md leading-relaxed"
                >
                  {state.description}
                </motion.p>
              </motion.div>
            </motion.div>
          )}

          {image && (
            <motion.div 
              key="preview" 
              initial={{ opacity: 0, scale: 0.95 }} 
              animate={{ opacity: 1, scale: 1 }} 
              exit={{ opacity: 0, scale: 0.95 }}
              className="inset-0 flex items-center justify-center p-4 relative h-full"
              ref={canvasRef}
            >
              <div 
                className={`relative max-w-full max-h-full ${zoom > 1 ? 'cursor-move' : 'cursor-default'}`}
                style={{
                  transform: `scale(${zoom}) translate(${position.x / zoom}px, ${position.y / zoom}px) rotate(${rotation}deg)`,
                  transition: isDragging ? 'none' : 'transform 0.3s ease-out'
                }}
                onMouseDown={handleMouseDown}
              >
                {/* Comparison Mode */}
                {showComparison && hasResult ? (
                  <div className="relative">
                    {/* Original Image */}
                    <motion.img
                      ref={imageRef}
                      src={image}
                      alt="Original room"
                      className="max-w-full max-h-full object-contain rounded-lg shadow-lg"
                      style={{ 
                        filter: activeFilter,
                        clipPath: `inset(0 ${100 - comparisonSlider}% 0 0)`
                      }}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                    />
                    
                    {/* Result Image */}
                    <motion.img
                      src={result || Object.values(allResults)[0]}
                      alt="Transformed room"
                      className="absolute inset-0 w-full h-full object-contain rounded-lg shadow-lg"
                      style={{ 
                        filter: activeFilter,
                        clipPath: `inset(0 0 0 ${comparisonSlider}%)`
                      }}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                    />
                    
                    {/* Comparison Slider */}
                    <div className="absolute inset-0 flex items-center">
                      <div 
                        className="relative w-full h-1 bg-white/50 rounded-full cursor-col-resize"
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const x = e.clientX - rect.left;
                          const percentage = (x / rect.width) * 100;
                          setComparisonSlider(Math.max(0, Math.min(100, percentage)));
                        }}
                      >
                        <motion.div
                          className="absolute top-1/2 w-8 h-8 bg-white border-2 border-blue-500 rounded-full shadow-lg cursor-col-resize flex items-center justify-center"
                          style={{ 
                            left: `${comparisonSlider}%`,
                            transform: 'translate(-50%, -50%)'
                          }}
                          drag="x"
                          dragConstraints={{ left: 0, right: 0 }}
                          onDrag={(e, info) => {
                            const rect = canvasRef.current?.getBoundingClientRect();
                            if (rect) {
                              const x = info.point.x - rect.left;
                              const percentage = (x / rect.width) * 100;
                              setComparisonSlider(Math.max(0, Math.min(100, percentage)));
                            }
                          }}
                        >
                          <FiAnchor className="w-4 h-4 text-blue-500" />
                        </motion.div>
                      </div>
                    </div>
                    
                    {/* Labels */}
                    <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-sm px-3 py-1 rounded-full text-sm font-medium text-white">
                      Original
                    </div>
                    <div className="absolute top-4 right-4 bg-black/60 backdrop-blur-sm px-3 py-1 rounded-full text-sm font-medium text-white">
                      Transformed
                    </div>
                  </div>
                ) : (
                  /* Normal View */
                  <div className="relative">
                    <motion.img
                      ref={imageRef}
                      src={image}
                      alt="Original room"
                      className="max-w-full max-h-full object-contain rounded-lg shadow-lg"
                      style={{ filter: activeFilter }}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.5 }}
                    />

                    {/* Multi-Wall Results */}
                    {!showComparison && Object.entries(allResults).map(([wallIndex, url]) => (
                      <motion.img
                        key={wallIndex}
                        src={url}
                        alt={`Transformed wall ${wallIndex}`}
                        className="absolute inset-0 w-full h-full object-contain rounded-lg pointer-events-none"
                        style={{ filter: activeFilter }}
                        initial={{ opacity: 0, scale: 1.1 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.8, ease: "easeOut" }}
                      />
                    ))}

                    {/* Single Result */}
                    {!showComparison && result && (
                      <motion.img
                        src={result}
                        alt="Transformed room"
                        className="absolute inset-0 w-full h-full object-contain rounded-lg pointer-events-none"
                        style={{ filter: activeFilter }}
                        initial={{ opacity: 0, scale: 1.1 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.8, ease: "easeOut" }}
                      />
                    )}

                    {/* Mask Overlay */}
                    <AnimatePresence>
                      {maskPreview && !showComparison && (
                        <motion.div 
                          initial={{ opacity: 0 }} 
                          animate={{ opacity: 1 }} 
                          exit={{ opacity: 0 }}
                          className="absolute inset-0"
                        >
                          <img
                            src={maskPreview}
                            alt="Wall mask"
                            className="absolute top-0 left-0 w-full h-full object-contain rounded-lg opacity-50 hover:opacity-0 transition-opacity duration-300"
                            style={{ mixBlendMode: 'screen' }}
                          />
                          <motion.div 
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="absolute top-4 left-4 bg-[#a57b4f] backdrop-blur-sm px-4 py-2 rounded-full text-sm font-medium text-white shadow-lg"
                          >
                            <div className="flex items-center gap-2">
                              <motion.div
                                animate={{ scale: [1, 1.2, 1] }}
                                transition={{ duration: 1, repeat: Infinity }}
                                className="w-2 h-2 bg-white rounded-full"
                              />
                              Wall Detected
                            </div>
                          </motion.div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                  </div>
                )}
              </div>

              {/* Zoom Indicator */}
              {zoom !== 1 && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="absolute bottom-4 left-4 bg-black/60 backdrop-blur-sm px-3 py-2 rounded-lg text-white text-sm font-medium"
                >
                  {Math.round(zoom * 100)}% zoom
                </motion.div>
              )}

              {/* Processing Overlay */}
              {currentStep === 1 && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="absolute inset-0 bg-blue-500/10 backdrop-blur-sm flex items-center justify-center rounded-lg"
                >
                  <div className="bg-white/90 backdrop-blur-sm px-6 py-4 rounded-2xl shadow-xl">
                    <div className="flex items-center gap-3">
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                        className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full"
                      />
                      <span className="text-blue-700 font-medium">AI analyzing image...</span>
                    </div>
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Corner Controls */}
        {image && !isFullscreen && (
          <div className="absolute top-4 right-4 flex flex-col gap-2">
            {/* Mini Toolbar */}
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white/90 backdrop-blur-sm border border-gray-200 rounded-lg p-2 shadow-lg"
            >
              <div className="flex items-center gap-1">
                <button
                  onClick={handleZoomOut}
                  className="p-1 hover:bg-gray-100 rounded"
                  disabled={zoom <= 0.5}
                >
                  <FiZoomOut className="w-3 h-3" />
                </button>
                <button
                  onClick={handleZoomIn}
                  className="p-1 hover:bg-gray-100 rounded"
                  disabled={zoom >= 5}
                >
                  <FiZoomIn className="w-3 h-3" />
                </button>
                <div className="w-px h-4 bg-gray-300 mx-1" />
                <button
                  onClick={handleResetView}
                  className="p-1 hover:bg-gray-100 rounded"
                  title="Reset view"
                >
                  <FiMove className="w-3 h-3" />
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </div>

      {/* Result Reference */}
      <div ref={refResult} />
    </div>
  );
}