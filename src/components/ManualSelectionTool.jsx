import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FiEdit3, FiSquare, FiCircle, FiMousePointer, FiTrash2, 
  FiEye, FiEyeOff, FiRotateCcw, FiCheck, FiX, FiPlus,
  FiLayers, FiSettings, FiZap
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { createPolygonSelection, createFreehandSelection, createRectangleSelection, createCircleSelection } from '../utils/manualSelectionAPI';
import ManualSelectionDemo from './ManualSelectionDemo';

const TOOLS = {
  POLYGON: 'polygon',
  FREEHAND: 'freehand', 
  RECTANGLE: 'rectangle',
  CIRCLE: 'circle'
};

export default function ManualSelectionTool({ 
  image, 
  onSelectionComplete,
  onBack,
  isVisible = false 
}) {
  const [currentTool, setCurrentTool] = useState(TOOLS.POLYGON);
  const [isDrawing, setIsDrawing] = useState(false);
  const [selections, setSelections] = useState([]);
  const [currentSelection, setCurrentSelection] = useState(null);
  const [previewSettings, setPreviewSettings] = useState({
    color: '#00ff00',
    opacity: 0.3,
    showPreview: true
  });
  const [toolSettings, setToolSettings] = useState({
    lineThickness: 10,
    autoClose: true,
    improveQuality: true
  });
  const [showDemo, setShowDemo] = useState(false);

  const canvasRef = useRef(null);
  const imageRef = useRef(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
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
        setCanvasSize({ width: rect.width, height: rect.height });
        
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
    if (!canvas) return { x: 0, y: 0 };
    
    const rect = canvas.getBoundingClientRect();
    const x = (screenX - rect.left) / imageScale;
    const y = (screenY - rect.top) / imageScale;
    return { x, y };
  }, [imageScale]);

  // Draw all selections on canvas
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw completed selections
    selections.forEach((selection, index) => {
      drawSelection(ctx, selection, index === selections.length - 1);
    });
    
    // Draw current selection being created
    if (currentSelection) {
      drawSelection(ctx, currentSelection, true, true);
    }
  }, [selections, currentSelection]);

  const drawSelection = (ctx, selection, isActive = false, isPreview = false) => {
    if (!selection.points || selection.points.length === 0) return;
    
    ctx.save();
    
    const color = previewSettings.color;
    const opacity = isPreview ? previewSettings.opacity * 0.7 : previewSettings.opacity;
    
    // Convert image coordinates to canvas coordinates
    const canvasPoints = selection.points.map(point => ({
      x: point.x * imageScale,
      y: point.y * imageScale
    }));
    
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.globalAlpha = opacity;
    ctx.lineWidth = isActive ? 3 : 2;
    
    ctx.beginPath();
    
    switch (selection.type) {
      case TOOLS.POLYGON:
        if (canvasPoints.length > 0) {
          ctx.moveTo(canvasPoints[0].x, canvasPoints[0].y);
          canvasPoints.forEach(point => ctx.lineTo(point.x, point.y));
          if (selection.closed) ctx.closePath();
        }
        break;
        
      case TOOLS.FREEHAND:
        if (canvasPoints.length > 1) {
          ctx.moveTo(canvasPoints[0].x, canvasPoints[0].y);
          canvasPoints.forEach(point => ctx.lineTo(point.x, point.y));
          if (selection.closed) ctx.closePath();
        }
        break;
        
      case TOOLS.RECTANGLE:
        if (canvasPoints.length >= 2) {
          const width = canvasPoints[1].x - canvasPoints[0].x;
          const height = canvasPoints[1].y - canvasPoints[0].y;
          ctx.rect(canvasPoints[0].x, canvasPoints[0].y, width, height);
        }
        break;
        
      case TOOLS.CIRCLE:
        if (canvasPoints.length >= 2) {
          const radius = Math.sqrt(
            Math.pow(canvasPoints[1].x - canvasPoints[0].x, 2) + 
            Math.pow(canvasPoints[1].y - canvasPoints[0].y, 2)
          );
          ctx.arc(canvasPoints[0].x, canvasPoints[0].y, radius, 0, 2 * Math.PI);
        }
        break;
    }
    
    if (previewSettings.showPreview) {
      ctx.fill();
    }
    ctx.stroke();
    
    // Draw points for polygon tool
    if (selection.type === TOOLS.POLYGON && !selection.closed) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = color;
      canvasPoints.forEach((point, index) => {
        ctx.beginPath();
        ctx.arc(point.x, point.y, index === canvasPoints.length - 1 ? 6 : 4, 0, 2 * Math.PI);
        ctx.fill();
      });
    }
    
    ctx.restore();
  };

  // Redraw canvas when selections or settings change
  useEffect(() => {
    redrawCanvas();
  }, [redrawCanvas, previewSettings]);

  // Mouse event handlers
  const handleMouseDown = (e) => {
    if (!image) return;
    
    const coords = screenToImageCoords(e.clientX, e.clientY);
    
    switch (currentTool) {
      case TOOLS.POLYGON:
        handlePolygonClick(coords);
        break;
      case TOOLS.FREEHAND:
        startFreehandDrawing(coords);
        break;
      case TOOLS.RECTANGLE:
        startRectangle(coords);
        break;
      case TOOLS.CIRCLE:
        startCircle(coords);
        break;
    }
  };

  const handleMouseMove = (e) => {
    if (!isDrawing || !currentSelection) return;
    
    const coords = screenToImageCoords(e.clientX, e.clientY);
    
    switch (currentTool) {
      case TOOLS.FREEHAND:
        addFreehandPoint(coords);
        break;
      case TOOLS.RECTANGLE:
        updateRectangle(coords);
        break;
      case TOOLS.CIRCLE:
        updateCircle(coords);
        break;
    }
  };

  const handleMouseUp = () => {
    if (currentTool === TOOLS.FREEHAND && isDrawing) {
      finishFreehandDrawing();
    } else if (currentTool === TOOLS.RECTANGLE && isDrawing) {
      finishRectangle();
    } else if (currentTool === TOOLS.CIRCLE && isDrawing) {
      finishCircle();
    }
  };

  // Tool-specific handlers
  const handlePolygonClick = (coords) => {
    if (!currentSelection) {
      setCurrentSelection({
        type: TOOLS.POLYGON,
        points: [coords],
        closed: false
      });
    } else {
      setCurrentSelection(prev => ({
        ...prev,
        points: [...prev.points, coords]
      }));
    }
  };

  const startFreehandDrawing = (coords) => {
    setIsDrawing(true);
    setCurrentSelection({
      type: TOOLS.FREEHAND,
      points: [coords],
      closed: false
    });
  };

  const addFreehandPoint = (coords) => {
    setCurrentSelection(prev => ({
      ...prev,
      points: [...prev.points, coords]
    }));
  };

  const finishFreehandDrawing = async () => {
    if (currentSelection && currentSelection.points.length > 2) {
      try {
        const response = await createFreehandSelection(
          image,
          currentSelection.points,
          toolSettings
        );
        const selection = { 
          ...currentSelection, 
          closed: true,
          maskData: response.mask_data,
          selectionInfo: response.selection_info
        };
        setSelections(prev => [...prev, selection]);
        setCurrentSelection(null);
        toast.success('Freehand selection completed');
      } catch (error) {
        toast.error('Failed to create freehand selection');
      }
    }
    setIsDrawing(false);
  };

  const startRectangle = (coords) => {
    setIsDrawing(true);
    setCurrentSelection({
      type: TOOLS.RECTANGLE,
      points: [coords, coords],
      closed: true
    });
  };

  const updateRectangle = (coords) => {
    setCurrentSelection(prev => ({
      ...prev,
      points: [prev.points[0], coords]
    }));
  };

  const finishRectangle = async () => {
    if (currentSelection) {
      try {
        const response = await createRectangleSelection(
          image,
          currentSelection.points[0],
          currentSelection.points[1],
          toolSettings
        );
        const selection = {
          ...currentSelection,
          maskData: response.mask_data,
          selectionInfo: response.selection_info
        };
        setSelections(prev => [...prev, selection]);
        setCurrentSelection(null);
        toast.success('Rectangle selection completed');
      } catch (error) {
        toast.error('Failed to create rectangle selection');
      }
    }
    setIsDrawing(false);
  };

  const startCircle = (coords) => {
    setIsDrawing(true);
    setCurrentSelection({
      type: TOOLS.CIRCLE,
      points: [coords, coords],
      closed: true
    });
  };

  const updateCircle = (coords) => {
    setCurrentSelection(prev => ({
      ...prev,
      points: [prev.points[0], coords]
    }));
  };

  const finishCircle = async () => {
    if (currentSelection) {
      try {
        const radius = Math.sqrt(
          Math.pow(currentSelection.points[1].x - currentSelection.points[0].x, 2) + 
          Math.pow(currentSelection.points[1].y - currentSelection.points[0].y, 2)
        );
        const response = await createCircleSelection(
          image,
          currentSelection.points[0],
          radius,
          toolSettings
        );
        const selection = {
          ...currentSelection,
          maskData: response.mask_data,
          selectionInfo: response.selection_info
        };
        setSelections(prev => [...prev, selection]);
        setCurrentSelection(null);
        toast.success('Circle selection completed');
      } catch (error) {
        toast.error('Failed to create circle selection');
      }
    }
    setIsDrawing(false);
  };

  // Complete polygon
  const completePolygon = async () => {
    if (currentSelection && currentSelection.points.length >= 3) {
      try {
        const response = await createPolygonSelection(
          image, 
          currentSelection.points, 
          { ...toolSettings, preview: previewSettings }
        );
        const selection = { 
          ...currentSelection, 
          closed: true, 
          maskData: response.mask_data,
          selectionInfo: response.selection_info
        };
        setSelections(prev => [...prev, selection]);
        setCurrentSelection(null);
        toast.success('Polygon selection completed');
      } catch (error) {
        toast.error('Failed to create polygon selection');
      }
    }
  };

  // Cancel current selection
  const cancelSelection = () => {
    setCurrentSelection(null);
    setIsDrawing(false);
  };

  // Delete selection
  const deleteSelection = (index) => {
    setSelections(prev => prev.filter((_, i) => i !== index));
    toast.success('Selection deleted');
  };

  // Clear all selections
  const clearAllSelections = () => {
    setSelections([]);
    setCurrentSelection(null);
    setIsDrawing(false);
    toast.success('All selections cleared');
  };

  // Calculate selection area
  const calculateArea = (selection) => {
    if (!selection.points || selection.points.length < 3) return 0;
    
    // Simple polygon area calculation
    let area = 0;
    const points = selection.points;
    for (let i = 0; i < points.length; i++) {
      const j = (i + 1) % points.length;
      area += points[i].x * points[j].y;
      area -= points[j].x * points[i].y;
    }
    return Math.abs(area / 2);
  };



  // Complete selection and proceed to texture selection
  const handleProceedToTexture = () => {
    if (selections.length === 0) {
      toast.warning('Please create at least one selection');
      return;
    }

    const selectionData = {
      selections: selections.map(selection => ({
        type: selection.type,
        points: selection.points,
        area: calculateArea(selection)
      })),
      settings: {
        ...toolSettings,
        preview: previewSettings
      }
    };
    
    onSelectionComplete(selectionData);
  };

  if (!isVisible) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      className="bg-white rounded-2xl border border-gray-200 overflow-hidden"
    >
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 bg-[#a57b4f] rounded-full"></span>
            <h2 className="text-xl font-semibold">Manual Selection</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowDemo(true)}
              className="text-sm text-[#a57b4f] hover:underline flex items-center gap-1"
            >
              <FiEye className="w-3 h-3" />
              Help
            </button>
            <span className="text-sm text-gray-500">
              {selections.length} selection{selections.length !== 1 ? 's' : ''}
            </span>
          </div>
        </div>
        <p className="text-sm text-gray-600">Draw custom areas on your image for precise texture application</p>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 p-4">
        {/* Canvas Area */}
        <div className="lg:col-span-3">
          <div className="relative bg-gray-50 rounded-xl overflow-hidden">
            {image && (
              <>
                <img
                  ref={imageRef}
                  src={image}
                  alt="Selection canvas"
                  className="w-full h-auto max-h-[500px] object-contain"
                  draggable={false}
                />
                <canvas
                  ref={canvasRef}
                  className={`selection-canvas ${
                    currentTool === TOOLS.POLYGON ? 'cursor-polygon' :
                    currentTool === TOOLS.FREEHAND ? 'cursor-freehand' :
                    currentTool === TOOLS.RECTANGLE ? 'cursor-rectangle' :
                    currentTool === TOOLS.CIRCLE ? 'cursor-circle' :
                    'cursor-crosshair'
                  } ${isDrawing ? 'drawing' : ''}`}
                  onMouseDown={handleMouseDown}
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUp}
                />
              </>
            )}
            
            {/* Tool Status */}
            {currentSelection && (
              <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-sm px-3 py-2 rounded-lg text-white text-sm">
                <div className="flex items-center gap-2">
                  <motion.div
                    animate={{ scale: [1, 1.2, 1] }}
                    transition={{ duration: 1, repeat: Infinity }}
                    className="w-2 h-2 bg-white rounded-full"
                  />
                  {currentTool === TOOLS.POLYGON && `Points: ${currentSelection.points.length}`}
                  {currentTool === TOOLS.FREEHAND && 'Drawing...'}
                  {currentTool === TOOLS.RECTANGLE && 'Drag to size'}
                  {currentTool === TOOLS.CIRCLE && 'Drag to radius'}
                </div>
              </div>
            )}
          </div>

          {/* Canvas Controls */}
          {currentSelection && currentTool === TOOLS.POLYGON && (
            <div className="flex items-center gap-2 mt-4">
              <button
                onClick={completePolygon}
                className="flex items-center gap-2 bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-lg font-medium transition-colors"
              >
                <FiCheck className="w-4 h-4" />
                Complete Polygon
              </button>
              <button
                onClick={cancelSelection}
                className="flex items-center gap-2 bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded-lg font-medium transition-colors"
              >
                <FiX className="w-4 h-4" />
                Cancel
              </button>
            </div>
          )}
        </div>

        {/* Control Panel */}
        <div className="space-y-6">
          {/* Tool Selection */}
          <div>
            <h3 className="font-semibold mb-3 flex items-center gap-2">
              <FiMousePointer className="w-4 h-4" />
              Selection Tools
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {[
                { tool: TOOLS.POLYGON, icon: FiEdit3, label: 'Polygon' },
                { tool: TOOLS.FREEHAND, icon: FiEdit3, label: 'Freehand' },
                { tool: TOOLS.RECTANGLE, icon: FiSquare, label: 'Rectangle' },
                { tool: TOOLS.CIRCLE, icon: FiCircle, label: 'Circle' }
              ].map(({ tool, icon: Icon, label }) => (
                <button
                  key={tool}
                  onClick={() => setCurrentTool(tool)}
                  className={`flex items-center gap-2 p-3 rounded-lg border transition-all ${
                    currentTool === tool
                      ? 'border-[#a57b4f] bg-[#a57b4f]/10 text-[#a57b4f]'
                      : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-sm font-medium">{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Tool Settings */}
          <div>
            <h3 className="font-semibold mb-3 flex items-center gap-2">
              <FiSettings className="w-4 h-4" />
              Tool Settings
            </h3>
            <div className="space-y-3">
              {currentTool === TOOLS.FREEHAND && (
                <>
                  <div>
                    <label className="block text-sm font-medium mb-1">Line Thickness</label>
                    <input
                      type="range"
                      min="5"
                      max="30"
                      value={toolSettings.lineThickness}
                      onChange={(e) => setToolSettings(prev => ({ ...prev, lineThickness: parseInt(e.target.value) }))}
                      className="w-full"
                    />
                    <span className="text-xs text-gray-500">{toolSettings.lineThickness}px</span>
                  </div>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={toolSettings.autoClose}
                      onChange={(e) => setToolSettings(prev => ({ ...prev, autoClose: e.target.checked }))}
                      className="rounded"
                    />
                    <span className="text-sm">Auto-close shape</span>
                  </label>
                </>
              )}
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={toolSettings.improveQuality}
                  onChange={(e) => setToolSettings(prev => ({ ...prev, improveQuality: e.target.checked }))}
                  className="rounded"
                />
                <span className="text-sm">Improve quality</span>
              </label>
            </div>
          </div>

          {/* Preview Settings */}
          <div>
            <h3 className="font-semibold mb-3 flex items-center gap-2">
              <FiEye className="w-4 h-4" />
              Preview Settings
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1">Overlay Color</label>
                <input
                  type="color"
                  value={previewSettings.color}
                  onChange={(e) => setPreviewSettings(prev => ({ ...prev, color: e.target.value }))}
                  className="w-full h-8 rounded border border-gray-300"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Opacity</label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={previewSettings.opacity}
                  onChange={(e) => setPreviewSettings(prev => ({ ...prev, opacity: parseFloat(e.target.value) }))}
                  className="w-full"
                />
                <span className="text-xs text-gray-500">{Math.round(previewSettings.opacity * 100)}%</span>
              </div>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={previewSettings.showPreview}
                  onChange={(e) => setPreviewSettings(prev => ({ ...prev, showPreview: e.target.checked }))}
                  className="rounded"
                />
                <span className="text-sm">Show preview</span>
              </label>
            </div>
          </div>

          {/* Selections List */}
          <div>
            <h3 className="font-semibold mb-3 flex items-center gap-2">
              <FiLayers className="w-4 h-4" />
              Selections ({selections.length})
            </h3>
            <div className="space-y-2 max-h-40 overflow-y-auto selection-list">
              {selections.map((selection, index) => (
                <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
                  <div>
                    <div className="text-sm font-medium capitalize">{selection.type}</div>
                    <div className="text-xs text-gray-500">
                      {selection.selectionInfo?.area_pixels || Math.round(calculateArea(selection))} px²
                    </div>
                  </div>
                  <button
                    onClick={() => deleteSelection(index)}
                    className="p-1 text-red-500 hover:bg-red-50 rounded"
                  >
                    <FiTrash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {selections.length === 0 && (
                <div className="text-center text-gray-500 text-sm py-4">
                  No selections yet
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2">
            <button
              onClick={handleProceedToTexture}
              disabled={selections.length === 0}
              className="w-full flex items-center justify-center gap-2 bg-green-500 hover:bg-green-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white px-4 py-3 rounded-lg font-medium transition-colors"
            >
              <FiCheck className="w-4 h-4" />
              Continue to Texture Selection
            </button>
            <button
              onClick={clearAllSelections}
              disabled={selections.length === 0}
              className="w-full flex items-center justify-center gap-2 bg-gray-500 hover:bg-gray-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg font-medium transition-colors"
            >
              <FiTrash2 className="w-4 h-4" />
              Clear All
            </button>
            {onBack && (
              <button
                onClick={onBack}
                className="w-full flex items-center justify-center gap-2 border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-2 rounded-lg font-medium transition-colors"
              >
                <FiX className="w-4 h-4" />
                Back to AI Mode
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Demo Modal */}
      <ManualSelectionDemo 
        isVisible={showDemo} 
        onClose={() => setShowDemo(false)} 
      />
    </motion.div>
  );
}