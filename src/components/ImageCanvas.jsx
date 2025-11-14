import React, { useRef, useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';

const TOOLS = {
  POLYGON: 'polygon',
  FREEHAND: 'freehand', 
  RECTANGLE: 'rectangle',
  CIRCLE: 'circle'
};

export default function ImageCanvas({ 
  image, 
  currentTool, 
  onSelectionCreate,
  isCreating = false 
}) {
  const canvasRef = useRef(null);
  const imageRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentPoints, setCurrentPoints] = useState([]);
  const [imageScale, setImageScale] = useState(1);
  const [imageOffset, setImageOffset] = useState({ x: 0, y: 0 });

  // Initialize canvas when image loads
  useEffect(() => {
    if (image && canvasRef.current && imageRef.current) {
      const canvas = canvasRef.current;
      const img = imageRef.current;
      
      const updateCanvasSize = () => {
        const rect = img.getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = rect.height;
        
        // Calculate scale and offset for coordinate conversion
        setImageScale(rect.width / img.naturalWidth);
        setImageOffset({ x: rect.left, y: rect.top });
      };

      img.onload = updateCanvasSize;
      if (img.complete) updateCanvasSize();
      
      window.addEventListener('resize', updateCanvasSize);
      return () => window.removeEventListener('resize', updateCanvasSize);
    }
  }, [image]);

  // Convert screen coordinates to image coordinates
  const screenToImageCoords = useCallback((screenX, screenY) => {
    const canvas = canvasRef.current;
    if (!canvas) return [0, 0];
    
    const rect = canvas.getBoundingClientRect();
    const x = Math.round((screenX - rect.left) / imageScale);
    const y = Math.round((screenY - rect.top) / imageScale);
    return [x, y];
  }, [imageScale]);

  // Draw current selection on canvas
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || currentPoints.length === 0) return;
    
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Convert image coordinates to canvas coordinates
    const canvasPoints = currentPoints.map(([x, y]) => [
      x * imageScale,
      y * imageScale
    ]);
    
    ctx.strokeStyle = '#a57b4f';
    ctx.fillStyle = 'rgba(165, 123, 79, 0.2)';
    ctx.lineWidth = 2;
    
    ctx.beginPath();
    
    switch (currentTool) {
      case TOOLS.POLYGON:
        if (canvasPoints.length > 0) {
          ctx.moveTo(canvasPoints[0][0], canvasPoints[0][1]);
          canvasPoints.forEach(([x, y]) => ctx.lineTo(x, y));
          if (canvasPoints.length > 2) {
            ctx.fill();
          }
        }
        break;
        
      case TOOLS.FREEHAND:
        if (canvasPoints.length > 1) {
          ctx.moveTo(canvasPoints[0][0], canvasPoints[0][1]);
          canvasPoints.forEach(([x, y]) => ctx.lineTo(x, y));
        }
        break;
        
      case TOOLS.RECTANGLE:
        if (canvasPoints.length >= 2) {
          const width = canvasPoints[1][0] - canvasPoints[0][0];
          const height = canvasPoints[1][1] - canvasPoints[0][1];
          ctx.rect(canvasPoints[0][0], canvasPoints[0][1], width, height);
          ctx.fill();
        }
        break;
        
      case TOOLS.CIRCLE:
        if (canvasPoints.length >= 2) {
          const radius = Math.sqrt(
            Math.pow(canvasPoints[1][0] - canvasPoints[0][0], 2) + 
            Math.pow(canvasPoints[1][1] - canvasPoints[0][1], 2)
          );
          ctx.arc(canvasPoints[0][0], canvasPoints[0][1], radius, 0, 2 * Math.PI);
          ctx.fill();
        }
        break;
    }
    
    ctx.stroke();
    
    // Draw points for polygon tool
    if (currentTool === TOOLS.POLYGON) {
      ctx.fillStyle = '#a57b4f';
      canvasPoints.forEach(([x, y], index) => {
        ctx.beginPath();
        ctx.arc(x, y, index === canvasPoints.length - 1 ? 6 : 4, 0, 2 * Math.PI);
        ctx.fill();
      });
    }
  }, [currentPoints, currentTool, imageScale]);

  // Redraw canvas when points change
  useEffect(() => {
    redrawCanvas();
  }, [redrawCanvas]);

  // Mouse event handlers
  const handleMouseDown = (e) => {
    if (!image || isCreating) return;
    
    const coords = screenToImageCoords(e.clientX, e.clientY);
    
    switch (currentTool) {
      case TOOLS.POLYGON:
        setCurrentPoints(prev => [...prev, coords]);
        break;
      case TOOLS.FREEHAND:
        setIsDrawing(true);
        setCurrentPoints([coords]);
        break;
      case TOOLS.RECTANGLE:
      case TOOLS.CIRCLE:
        setIsDrawing(true);
        setCurrentPoints([coords, coords]);
        break;
    }
  };

  const handleMouseMove = (e) => {
    if (!isDrawing || !image || isCreating) return;
    
    const coords = screenToImageCoords(e.clientX, e.clientY);
    
    switch (currentTool) {
      case TOOLS.FREEHAND:
        setCurrentPoints(prev => [...prev, coords]);
        break;
      case TOOLS.RECTANGLE:
      case TOOLS.CIRCLE:
        setCurrentPoints(prev => [prev[0], coords]);
        break;
    }
  };

  const handleMouseUp = () => {
    if (currentTool === TOOLS.FREEHAND && isDrawing) {
      finishSelection();
    } else if ((currentTool === TOOLS.RECTANGLE || currentTool === TOOLS.CIRCLE) && isDrawing) {
      finishSelection();
    }
    setIsDrawing(false);
  };

  const handleDoubleClick = () => {
    if (currentTool === TOOLS.POLYGON && currentPoints.length >= 3) {
      finishSelection();
    }
  };

  const finishSelection = () => {
    if (currentPoints.length === 0) return;
    
    const selectionData = {
      type: currentTool,
      points: currentPoints
    };
    
    onSelectionCreate(selectionData);
    setCurrentPoints([]);
  };

  const getCursorStyle = () => {
    if (isCreating) return 'wait';
    switch (currentTool) {
      case TOOLS.POLYGON: return 'crosshair';
      case TOOLS.FREEHAND: return 'crosshair';
      case TOOLS.RECTANGLE: return 'nw-resize';
      case TOOLS.CIRCLE: return 'crosshair';
      default: return 'default';
    }
  };

  return (
    <div className="relative w-full h-full">
      {image && (
        <>
          <img
            ref={imageRef}
            src={image}
            alt="Selection canvas"
            className="w-full h-auto max-h-full object-contain"
            draggable={false}
          />
          <canvas
            ref={canvasRef}
            className="absolute inset-0 pointer-events-auto"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onDoubleClick={handleDoubleClick}
            style={{ cursor: getCursorStyle() }}
          />
        </>
      )}
      
      {/* Tool Status */}
      {currentPoints.length > 0 && (
        <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-sm px-3 py-2 rounded-lg text-white text-sm">
          <div className="flex items-center gap-2">
            <motion.div
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ duration: 1, repeat: Infinity }}
              className="w-2 h-2 bg-white rounded-full"
            />
            {currentTool === TOOLS.POLYGON && `Points: ${currentPoints.length} (double-click to finish)`}
            {currentTool === TOOLS.FREEHAND && 'Drawing...'}
            {currentTool === TOOLS.RECTANGLE && 'Drag to size'}
            {currentTool === TOOLS.CIRCLE && 'Drag to radius'}
          </div>
        </div>
      )}
    </div>
  );
}