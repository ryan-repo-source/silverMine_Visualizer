import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { FiTrash2, FiCheck, FiX } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { eraseFromSelection } from '../utils/manualSelectionAPI';

export default function EraseToolPanel({
  image,
  currentSelection,
  onEraseApplied,
  isVisible = false
}) {
  const [isDrawing, setIsDrawing] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [eraserPaths, setEraserPaths] = useState([]);
  const [eraserSize, setEraserSize] = useState(20);
  const [imageScale, setImageScale] = useState(1);

  const canvasRef = useRef(null);
  const imageRef = useRef(null);
  const maskOverlayRef = useRef(null);

  useEffect(() => {
    if (image && canvasRef.current && imageRef.current) {
      const canvas = canvasRef.current;
      const img = imageRef.current;

      const updateCanvasSize = () => {
        const rect = img.getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = rect.height;

        if (maskOverlayRef.current) {
          maskOverlayRef.current.width = rect.width;
          maskOverlayRef.current.height = rect.height;
        }

        setImageScale(rect.width / img.naturalWidth);
      };

      img.onload = updateCanvasSize;
      if (img.complete) updateCanvasSize();

      window.addEventListener('resize', updateCanvasSize);
      return () => window.removeEventListener('resize', updateCanvasSize);
    }
  }, [image]);

  // Display current selection mask
  useEffect(() => {
    if (currentSelection?.maskData && maskOverlayRef.current) {
      const canvas = maskOverlayRef.current;
      const ctx = canvas.getContext('2d');

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.globalAlpha = 0.5;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        ctx.globalAlpha = 1.0;
      };
      img.src = currentSelection.maskData;
    }
  }, [currentSelection]);

  const screenToImageCoords = useCallback((screenX, screenY) => {
    const canvas = canvasRef.current;
    if (!canvas) return [0, 0];

    const rect = canvas.getBoundingClientRect();
    const x = Math.round((screenX - rect.left) / imageScale);
    const y = Math.round((screenY - rect.top) / imageScale);
    return [x, y];
  }, [imageScale]);

  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw eraser paths
    if (eraserPaths.length > 0) {
      ctx.strokeStyle = 'rgba(255, 0, 0, 0.6)';
      ctx.lineWidth = eraserSize * imageScale;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      eraserPaths.forEach(path => {
        if (path.length > 1) {
          ctx.beginPath();
          const scaledPath = path.map(([x, y]) => [x * imageScale, y * imageScale]);
          ctx.moveTo(scaledPath[0][0], scaledPath[0][1]);
          scaledPath.forEach(([x, y]) => ctx.lineTo(x, y));
          ctx.stroke();
        }
      });
    }
  }, [eraserPaths, eraserSize, imageScale]);

  useEffect(() => {
    redrawCanvas();
  }, [redrawCanvas]);

  const handleMouseDown = (e) => {
    if (!image || isApplying) return;
    const coords = screenToImageCoords(e.clientX, e.clientY);
    setIsDrawing(true);
    setEraserPaths(prev => [...prev, [coords]]);
  };

  const handleMouseMove = (e) => {
    if (!isDrawing || !image || isApplying) return;

    const coords = screenToImageCoords(e.clientX, e.clientY);
    setEraserPaths(prev => {
      const newPaths = [...prev];
      const currentPath = newPaths[newPaths.length - 1];
      if (currentPath) {
        currentPath.push(coords);
      }
      return newPaths;
    });
  };

  const handleMouseUp = () => {
    setIsDrawing(false);
  };

  const applyErase = async () => {
    if (eraserPaths.length === 0) {
      toast.warning('No eraser strokes to apply');
      return;
    }

    if (!currentSelection || !currentSelection.maskData) {
      toast.error('No selection to erase from');
      return;
    }

    try {
      setIsApplying(true);
      toast.info('Applying eraser via backend...');

      // Use professional backend endpoint for erasing
      const result = await eraseFromSelection(
        currentSelection.maskData,
        eraserPaths,
        eraserSize,
        image, // Include image for preview generation
        {
          color: [255, 0, 0], // Red overlay for preview
          opacity: 0.3
        }
      );

      if (!result.success) {
        throw new Error(result.error || 'Erase operation failed');
      }

      if (onEraseApplied) {
        onEraseApplied({
          ...currentSelection,
          maskData: result.mask_data,
          previewData: result.preview_data || result.mask_data,
          selectionInfo: {
            ...currentSelection.selectionInfo,
            area_pixels: result.selection_info?.area_pixels || currentSelection.selectionInfo?.area_pixels
          }
        });
      }

      setEraserPaths([]);
      toast.success('Eraser applied successfully!');
    } catch (error) {
      console.error('Erase failed:', error);
      toast.error(`Failed to apply eraser: ${error.message || 'Please try again'}`);
    } finally {
      setIsApplying(false);
    }
  };

  const clearEraser = () => {
    setEraserPaths([]);
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  if (!isVisible) return null;

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
          <span className="w-2 h-2 bg-red-500 rounded-full"></span>
          Erase Tool
        </h2>

        {/* Eraser Size Setting */}
        <div className="mb-4 p-3 bg-red-50 rounded-lg border border-red-200">
          <label className="block text-sm font-medium mb-2 text-red-700">Eraser Size</label>
          <input
            type="range"
            min="5"
            max="100"
            value={eraserSize}
            onChange={(e) => setEraserSize(parseInt(e.target.value))}
            className="w-full"
          />
          <span className="text-xs text-red-600">{eraserSize}px</span>
        </div>
      </div>

      {/* Drawing Area */}
      <div className="relative bg-gray-50 rounded-xl overflow-hidden mb-4 flex-1">
        {image && (
          <>
            <img
              ref={imageRef}
              src={image}
              alt="Erase canvas"
              className="w-full h-full object-contain"
              draggable={false}
            />
            {/* Mask overlay */}
            <canvas
              ref={maskOverlayRef}
              className="absolute inset-0 pointer-events-none"
            />
            {/* Eraser drawing canvas */}
            <canvas
              ref={canvasRef}
              className="absolute inset-0 pointer-events-auto"
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              style={{ cursor: 'not-allowed' }}
            />
          </>
        )}

        {/* Status */}
        {eraserPaths.length > 0 && (
          <div className="absolute top-4 left-4 bg-red-500/80 backdrop-blur-sm px-3 py-2 rounded-lg text-white text-sm">
            <div className="flex items-center gap-2">
              <motion.div
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ duration: 1, repeat: Infinity }}
                className="w-2 h-2 bg-white rounded-full"
              />
              Erasing... ({eraserPaths.length} stroke{eraserPaths.length !== 1 ? 's' : ''})
            </div>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2">
        <button
          onClick={applyErase}
          disabled={eraserPaths.length === 0 || isApplying}
          className="flex items-center gap-2 bg-green-500 hover:bg-green-600 disabled:bg-gray-300 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          {isApplying ? (
            <>
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                className="w-3 h-3 border-2 border-white border-t-transparent rounded-full"
              />
              Applying...
            </>
          ) : (
            <>
              <FiCheck className="w-3 h-3" />
              Apply Erase
            </>
          )}
        </button>
        <button
          onClick={clearEraser}
          disabled={eraserPaths.length === 0 || isApplying}
          className="flex items-center gap-2 bg-gray-500 hover:bg-gray-600 disabled:bg-gray-300 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          <FiX className="w-3 h-3" />
          Clear
        </button>
      </div>

      {/* Instructions */}
      <div className="mt-4 p-3 bg-red-50 rounded-lg">
        <div className="text-sm text-red-800">
          <div className="font-medium mb-1">How to use Erase Tool:</div>
          <div className="text-xs">
            • Click and drag to erase areas from the mask
            <br />• Adjust eraser size with the slider above
            <br />• Click "Apply Erase" to save changes
          </div>
        </div>
      </div>
    </div>
  );
}
