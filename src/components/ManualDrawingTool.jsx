import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { FiEdit3, FiSquare, FiCircle, FiCheck, FiX, FiTrash2 } from 'react-icons/fi';
import { toast } from 'react-toastify';
import {
  createPolygonSelection,
  createFreehandSelection,
  createRectangleSelection,
  createCircleSelection
} from '../utils/manualSelectionAPI';
import { combineMasks, erasePolygonFromMask } from '../utils/clientSideMaskProcessor';
import { eraseFromSelection } from '../utils/manualSelectionAPI';

const TOOLS = {
  POLYGON: 'polygon',
  FREEHAND: 'freehand',
  RECTANGLE: 'rectangle',
  CIRCLE: 'circle',
  ERASE: 'erase'
};

export default function ManualDrawingTool({
  image,
  imageFile,  // Original image file
  filename,   // Session ID for backend
  onSelectionCreated,
  onEraseApplied,  // Callback for when erasing is applied
  isVisible = false,
  editingSelection = null,  // For editing existing selections
  currentMask = null,  // Current accumulated mask to display
  currentSelection = null,  // Current selection object for erasing
  toolMode = 'full'  // 'full' (all tools) or 'erase-only' (remove mode)
}) {
  const [currentTool, setCurrentTool] = useState(TOOLS.POLYGON);
  const [isDrawing, setIsDrawing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [currentPoints, setCurrentPoints] = useState([]);
  const [showMask, setShowMask] = useState(true);  // Toggle mask visibility
  const [maskOpacity, setMaskOpacity] = useState(0.5);  // Mask overlay opacity
  const [eraserPoints, setEraserPoints] = useState([]);  // For erase tool (polygon points)
  const [eraserSize, setEraserSize] = useState(20);  // Eraser size
  const [isApplying, setIsApplying] = useState(false);  // For erase tool
  const [previewSettings] = useState({
    color: [0, 255, 0],
    opacity: 0.3,
    showPreview: true
  });
  const [toolSettings] = useState({
    lineThickness: 10,
    improveQuality: true
  });

  // History management for undo/redo
  const [history, setHistory] = useState([]);  // Array of history states
  const [historyIndex, setHistoryIndex] = useState(-1);  // Current position in history
  const [canvasZoom, setCanvasZoom] = useState(1);  // Canvas zoom level
  const [canvasPan, setCanvasPan] = useState({ x: 0, y: 0 });  // Canvas pan position
  const [isPanning, setIsPanning] = useState(false);  // Panning mode
  const [showHistory, setShowHistory] = useState(false);  // Show history panel

  const canvasRef = useRef(null);
  const imageRef = useRef(null);
  const maskOverlayRef = useRef(null);  // Reference for mask overlay canvas
  const containerRef = useRef(null);  // Container for zoom/pan
  const [imageScale, setImageScale] = useState(1);

  // Auto-switch to erase tool when in erase-only mode
  useEffect(() => {
    if (toolMode === 'erase-only') {
      setCurrentTool(TOOLS.ERASE);
    }
  }, [toolMode]);

  useEffect(() => {
    if (image && canvasRef.current && imageRef.current) {
      const canvas = canvasRef.current;
      const img = imageRef.current;

      const updateCanvasSize = () => {
        const rect = img.getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = rect.height;

        // Also update mask overlay canvas if it exists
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

  // Load and display current mask overlay
  useEffect(() => {
    if (currentMask && maskOverlayRef.current && showMask) {
      const canvas = maskOverlayRef.current;
      const ctx = canvas.getContext('2d');

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.globalAlpha = maskOpacity;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        ctx.globalAlpha = 1.0;
      };
      img.src = currentMask;
    } else if (maskOverlayRef.current) {
      const ctx = maskOverlayRef.current.getContext('2d');
      ctx.clearRect(0, 0, maskOverlayRef.current.width, maskOverlayRef.current.height);
    }
  }, [currentMask, showMask, maskOpacity]);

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

    // Draw eraser polygon if in erase mode
    if (currentTool === TOOLS.ERASE && eraserPoints.length > 0) {
      const canvasPoints = eraserPoints.map(([x, y]) => [
        x * imageScale,
        y * imageScale
      ]);

      ctx.strokeStyle = 'rgba(255, 0, 0, 0.8)';
      ctx.fillStyle = 'rgba(255, 0, 0, 0.3)';
      ctx.lineWidth = 2;

      ctx.beginPath();
      if (canvasPoints.length > 0) {
        ctx.moveTo(canvasPoints[0][0], canvasPoints[0][1]);
        canvasPoints.forEach(([x, y]) => ctx.lineTo(x, y));
        if (canvasPoints.length > 2) {
          ctx.fill();
        }
      }
      ctx.stroke();

      // Draw points
      ctx.fillStyle = 'rgba(255, 0, 0, 0.9)';
      canvasPoints.forEach(([x, y], index) => {
        ctx.beginPath();
        ctx.arc(x, y, index === canvasPoints.length - 1 ? 6 : 4, 0, 2 * Math.PI);
        ctx.fill();
      });
      return;
    }

    // Draw the current selection shape
    if (currentPoints.length > 0) {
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

      if (currentTool === TOOLS.POLYGON) {
        ctx.fillStyle = '#a57b4f';
        canvasPoints.forEach(([x, y], index) => {
          ctx.beginPath();
          ctx.arc(x, y, index === canvasPoints.length - 1 ? 6 : 4, 0, 2 * Math.PI);
          ctx.fill();
        });
      }
    }
  }, [currentPoints, currentTool, imageScale, eraserPoints, eraserSize]);

  useEffect(() => {
    redrawCanvas();
  }, [redrawCanvas]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyPress = (e) => {
      // Undo: Ctrl+Z or Cmd+Z
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      }
      // Redo: Ctrl+Y or Ctrl+Shift+Z or Cmd+Shift+Z
      if (((e.ctrlKey || e.metaKey) && e.key === 'y') ||
          ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'z')) {
        e.preventDefault();
        handleRedo();
      }
      // Escape: Cancel current action
      if (e.key === 'Escape') {
        e.preventDefault();
        cancelSelection();
      }
      // Delete: Clear current drawing
      if (e.key === 'Delete' && currentPoints.length > 0) {
        e.preventDefault();
        cancelSelection();
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [history, historyIndex, currentPoints]);

  // Add to history when selection is created or erased
  const addToHistory = useCallback((action, maskData, selectionData) => {
    const newHistoryItem = {
      id: Date.now(),
      action,
      maskData,
      selectionData,
      timestamp: new Date().toLocaleTimeString(),
      tool: currentTool
    };

    // Remove any history after current index (for branching)
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(newHistoryItem);

    // Limit history to 50 items
    if (newHistory.length > 50) {
      newHistory.shift();
      setHistoryIndex(historyIndex);
    } else {
      setHistoryIndex(historyIndex + 1);
    }

    setHistory(newHistory);
  }, [history, historyIndex, currentTool]);

  const handleUndo = useCallback(() => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      setHistoryIndex(newIndex);
      const previousState = history[newIndex];

      // Restore previous state
      if (previousState && onSelectionCreated) {
        const restoredSelection = {
          ...previousState.selectionData,
          maskData: previousState.maskData,
          previewData: previousState.maskData
        };
        onSelectionCreated(restoredSelection);
        toast.info('Undo: ' + previousState.action);
      }
    } else if (historyIndex === 0) {
      // Go back to no selection
      setHistoryIndex(-1);
      if (onSelectionCreated) {
        onSelectionCreated(null);
      }
      toast.info('Undo: Back to start');
    } else {
      toast.warning('Nothing to undo');
    }
  }, [history, historyIndex, onSelectionCreated]);

  const handleRedo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const newIndex = historyIndex + 1;
      setHistoryIndex(newIndex);
      const nextState = history[newIndex];

      // Restore next state
      if (nextState && onSelectionCreated) {
        const restoredSelection = {
          ...nextState.selectionData,
          maskData: nextState.maskData,
          previewData: nextState.maskData
        };
        onSelectionCreated(restoredSelection);
        toast.info('Redo: ' + nextState.action);
      }
    } else {
      toast.warning('Nothing to redo');
    }
  }, [history, historyIndex, onSelectionCreated]);

  const clearAllHistory = useCallback(() => {
    setHistory([]);
    setHistoryIndex(-1);
    setCurrentPoints([]);
    setEraserPoints([]);
    if (onSelectionCreated) {
      onSelectionCreated(null);
    }
    toast.success('All history cleared');
  }, [onSelectionCreated]);

  const handleMouseDown = (e) => {
    if (!image || isCreating || isApplying) return;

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
      case TOOLS.ERASE:
        // Polygon-style click to add points
        setEraserPoints(prev => [...prev, coords]);
        break;
    }
  };

  const handleMouseMove = (e) => {
    if (!isDrawing || !image || isCreating || isApplying) return;

    const coords = screenToImageCoords(e.clientX, e.clientY);

    switch (currentTool) {
      case TOOLS.FREEHAND:
        setCurrentPoints(prev => [...prev, coords]);
        break;
      case TOOLS.RECTANGLE:
      case TOOLS.CIRCLE:
        setCurrentPoints(prev => [prev[0], coords]);
        break;
      // No case for ERASE - it uses polygon-style click points, no dragging
    }
  };

  const handleMouseUp = () => {
    // In full mode, don't auto-finish - let user click "Add to Mask" button
    // Only auto-finish in erase-only mode (not applicable since erase is polygon-style)
    setIsDrawing(false);
  };

  const handleDoubleClick = () => {
    if (currentTool === TOOLS.POLYGON && currentPoints.length >= 3) {
      finishSelection();
    } else if (currentTool === TOOLS.FREEHAND && currentPoints.length >= 2) {
      finishSelection();
    } else if (currentTool === TOOLS.RECTANGLE && currentPoints.length >= 2) {
      finishSelection();
    } else if (currentTool === TOOLS.CIRCLE && currentPoints.length >= 2) {
      finishSelection();
    } else if (currentTool === TOOLS.ERASE && eraserPoints.length >= 3) {
      applyErase();
    }
  };

  // Convert File to base64
  const fileToBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const finishSelection = async () => {
    if (currentPoints.length === 0 || isCreating) return;

    try {
      setIsCreating(true);

      // Get image data - prefer imageFile, fallback to image blob URL
      let imageData;
      if (imageFile) {
        imageData = await fileToBase64(imageFile);
      } else {
        // Fallback to blob URL (convert to base64)
        const response = await fetch(image);
        const blob = await response.blob();
        imageData = await fileToBase64(blob);
      }

      let response;

      switch (currentTool) {
        case TOOLS.POLYGON:
          if (currentPoints.length < 3) {
            toast.error('Polygon needs at least 3 points');
            return;
          }
          response = await createPolygonSelection(
            imageData,
            currentPoints,
            { ...toolSettings, previewColor: previewSettings.color, opacity: previewSettings.opacity }
          );
          break;
        case TOOLS.FREEHAND:
          response = await createFreehandSelection(
            imageData,
            currentPoints,
            { ...toolSettings, lineThickness: toolSettings.lineThickness }
          );
          break;
        case TOOLS.RECTANGLE:
          response = await createRectangleSelection(
            imageData,
            currentPoints[0],
            currentPoints[1],
            toolSettings
          );
          break;
        case TOOLS.CIRCLE:
          const radius = Math.sqrt(
            Math.pow(currentPoints[1][0] - currentPoints[0][0], 2) +
            Math.pow(currentPoints[1][1] - currentPoints[0][1], 2)
          );
          response = await createCircleSelection(
            imageData,
            currentPoints[0],
            radius,
            toolSettings
          );
          break;
        default:
          throw new Error('Unknown selection type');
      }

      let finalMaskData = response.mask_data;
      let finalPreviewData = response.preview_data;
      let finalArea = response.selection_info?.area_pixels || 0;

      // If there's an existing mask, combine the new shape with it
      if (currentMask) {
        toast.info('Adding to existing mask...');
        const combinedResult = await combineMasks(currentMask, response.mask_data);
        finalMaskData = combinedResult.maskUrl;
        finalPreviewData = combinedResult.maskUrl;
        finalArea = combinedResult.area;
      }

      const selection = {
        id: editingSelection?.id || Date.now(),
        type: currentTool,
        points: currentPoints,
        maskData: finalMaskData,
        previewData: finalPreviewData,
        selectionInfo: {
          ...response.selection_info,
          area_pixels: finalArea
        }
      };

      onSelectionCreated(selection);
      setCurrentPoints([]);

      // Add to history
      addToHistory(
        currentMask ? `Added ${currentTool}` : `Created ${currentTool}`,
        finalMaskData,
        selection
      );

      if (currentMask) {
        toast.success(`Shape added to mask!`);
      } else {
        toast.success(`${currentTool} selection created successfully`);
      }

    } catch (error) {
      console.error('Selection creation failed:', error);
      toast.error(`Failed to create ${currentTool} selection`);
    } finally {
      setIsCreating(false);
    }
  };

  const applyErase = async () => {
    if (eraserPoints.length < 3) {
      toast.warning('Draw at least 3 points for the erase polygon');
      return;
    }

    if (!currentSelection || !currentSelection.maskData) {
      toast.error('No selection to erase from');
      return;
    }

    try {
      setIsApplying(true);
      toast.info('Erasing polygon area...');

      console.log('Applying polygon erase:', {
        maskDataType: typeof currentSelection.maskData,
        eraserPolygonPoints: eraserPoints.length,
        points: eraserPoints
      });

      // Use client-side polygon erase (fills the polygon area)
      const result = await erasePolygonFromMask(
        currentSelection.maskData,
        eraserPoints
      );

      if (onEraseApplied) {
        onEraseApplied({
          ...currentSelection,
          maskData: result.maskUrl,
          previewData: result.maskUrl,
          selectionInfo: {
            ...currentSelection.selectionInfo,
            area_pixels: result.area
          }
        });
      }

      setEraserPoints([]);

      // Add to history
      addToHistory(
        'Erased polygon area',
        result.maskUrl,
        {
          ...currentSelection,
          maskData: result.maskUrl,
          previewData: result.maskUrl
        }
      );

      toast.success('Polygon area erased successfully!');
    } catch (error) {
      console.error('Erase failed:', error);
      toast.error(`Failed to erase polygon: ${error.message || 'Please try again'}`);
    } finally {
      setIsApplying(false);
    }
  };

  const clearEraser = () => {
    setEraserPoints([]);
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  const cancelSelection = () => {
    setCurrentPoints([]);
    setEraserPoints([]);
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  const getCursorStyle = () => {
    if (isCreating || isApplying) return 'wait';
    switch (currentTool) {
      case TOOLS.POLYGON: return 'crosshair';
      case TOOLS.FREEHAND: return 'crosshair';
      case TOOLS.RECTANGLE: return 'nw-resize';
      case TOOLS.CIRCLE: return 'crosshair';
      case TOOLS.ERASE: return 'crosshair';  // Polygon-style erase
      default: return 'default';
    }
  };

  if (!isVisible) return null;

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <span className="w-2 h-2 bg-[#a57b4f] rounded-full animate-pulse"></span>
            Professional Drawing Editor
          </h2>
          <div className="flex items-center gap-2">
            {currentMask && (
              <div className="flex items-center gap-2 text-xs bg-green-50 text-green-700 px-3 py-1 rounded-full border border-green-200">
                <span className="w-1.5 h-1.5 bg-green-500 rounded-full"></span>
                Active Mask
              </div>
            )}
            <button
              onClick={() => setShowHistory(!showHistory)}
              className="flex items-center gap-2 text-xs bg-blue-50 text-blue-700 px-3 py-1 rounded-full border border-blue-200 hover:bg-blue-100 transition-colors"
              title="Toggle history panel"
            >
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              History ({history.length})
            </button>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="mb-4 p-3 bg-gradient-to-r from-gray-50 to-gray-100 rounded-xl border-2 border-gray-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {/* Undo */}
              <motion.button
                onClick={handleUndo}
                disabled={historyIndex < 0}
                whileHover={{ scale: historyIndex >= 0 ? 1.05 : 1 }}
                whileTap={{ scale: historyIndex >= 0 ? 0.95 : 1 }}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border-2 transition-all ${
                  historyIndex >= 0
                    ? 'bg-white border-gray-300 hover:border-blue-400 hover:bg-blue-50 text-gray-700 cursor-pointer'
                    : 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
                }`}
                title="Undo (Ctrl+Z)"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                </svg>
                <span className="text-sm font-medium">Undo</span>
              </motion.button>

              {/* Redo */}
              <motion.button
                onClick={handleRedo}
                disabled={historyIndex >= history.length - 1}
                whileHover={{ scale: historyIndex < history.length - 1 ? 1.05 : 1 }}
                whileTap={{ scale: historyIndex < history.length - 1 ? 0.95 : 1 }}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border-2 transition-all ${
                  historyIndex < history.length - 1
                    ? 'bg-white border-gray-300 hover:border-blue-400 hover:bg-blue-50 text-gray-700 cursor-pointer'
                    : 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
                }`}
                title="Redo (Ctrl+Y)"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 10h-10a8 8 0 00-8 8v2M21 10l-6 6m6-6l-6-6" />
                </svg>
                <span className="text-sm font-medium">Redo</span>
              </motion.button>

              {/* Clear All */}
              <motion.button
                onClick={() => {
                  if (window.confirm('Clear all history and start fresh?')) {
                    clearAllHistory();
                  }
                }}
                disabled={history.length === 0}
                whileHover={{ scale: history.length > 0 ? 1.05 : 1 }}
                whileTap={{ scale: history.length > 0 ? 0.95 : 1 }}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border-2 transition-all ${
                  history.length > 0
                    ? 'bg-white border-gray-300 hover:border-red-400 hover:bg-red-50 text-gray-700 cursor-pointer'
                    : 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
                }`}
                title="Clear all history"
              >
                <FiTrash2 className="w-4 h-4" />
                <span className="text-sm font-medium">Clear All</span>
              </motion.button>
            </div>

            {/* History Info */}
            <div className="text-xs text-gray-600 bg-white px-3 py-1.5 rounded-lg border border-gray-200">
              <span className="font-semibold">{history.length}</span> action{history.length !== 1 ? 's' : ''} •
              <span className="font-semibold ml-1">{historyIndex + 1}</span>/{history.length}
            </div>
          </div>
        </div>

        {/* History Panel */}
        {showHistory && history.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-4 p-3 bg-blue-50 rounded-xl border-2 border-blue-200 max-h-48 overflow-y-auto"
          >
            <div className="text-sm font-semibold text-blue-900 mb-2 flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              Action History
            </div>
            <div className="space-y-1">
              {history.map((item, index) => (
                <div
                  key={item.id}
                  className={`flex items-center justify-between p-2 rounded-lg transition-all ${
                    index === historyIndex
                      ? 'bg-blue-200 border-2 border-blue-400'
                      : index < historyIndex
                      ? 'bg-blue-100'
                      : 'bg-white opacity-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-blue-700">{index + 1}</span>
                    <span className="text-xs font-medium text-blue-900">{item.action}</span>
                    <span className="text-xs text-blue-600">({item.tool})</span>
                  </div>
                  <span className="text-xs text-blue-600">{item.timestamp}</span>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Mode Banner */}
        {toolMode === 'erase-only' ? (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-3 p-3 bg-red-50 rounded-lg border-2 border-red-200"
          >
            <div className="flex items-center gap-2">
              <FiTrash2 className="w-4 h-4 text-red-600" />
              <div>
                <p className="text-sm font-semibold text-red-700">Remove Mode Active</p>
                <p className="text-xs text-red-600">Only erase tool is available. Switch to "Manual Draw" mode to use all drawing tools.</p>
              </div>
            </div>
          </motion.div>
        ) : toolMode === 'full' && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-3 p-3 bg-green-50 rounded-lg border-2 border-green-200"
          >
            <div className="flex items-center gap-2">
              <FiEdit3 className="w-4 h-4 text-green-600" />
              <div>
                <p className="text-sm font-semibold text-green-700">Manual Draw Mode - All Tools Available</p>
                <p className="text-xs text-green-600">Use any tool to build your custom wall. Each shape adds to the same mask. Use erase tool to remove areas. Click "Add to Mask" after drawing each shape.</p>
              </div>
            </div>
          </motion.div>
        )}

        {/* Keyboard Shortcuts Hint */}
        <div className="mb-3 p-2 bg-purple-50 rounded-lg border border-purple-200">
          <div className="text-xs text-purple-800 flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-white border border-purple-300 rounded text-xs font-mono">Ctrl+Z</kbd>
              <span>Undo</span>
            </div>
            <div className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-white border border-purple-300 rounded text-xs font-mono">Ctrl+Y</kbd>
              <span>Redo</span>
            </div>
            <div className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-white border border-purple-300 rounded text-xs font-mono">Esc</kbd>
              <span>Cancel</span>
            </div>
            <div className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-white border border-purple-300 rounded text-xs font-mono">Del</kbd>
              <span>Clear</span>
            </div>
          </div>
        </div>
        
        {/* Tool Selection */}
        <div className="mb-4">
          <h3 className="font-semibold mb-3 text-gray-800 flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.121 14.121L19 19m-7-7l7-7m-7 7l-2.879 2.879M12 12L9.121 9.121m0 5.758a3 3 0 10-4.243 4.243 3 3 0 004.243-4.243zm0-5.758a3 3 0 10-4.243-4.243 3 3 0 004.243 4.243z" />
            </svg>
            {toolMode === 'erase-only' ? 'Remove Tool' : 'Drawing & Editing Tools'}
          </h3>
          <div className={`grid gap-2 max-w-2xl ${toolMode === 'erase-only' ? 'grid-cols-1' : 'grid-cols-5'}`}>
          {[
            { tool: TOOLS.POLYGON, icon: FiEdit3, label: 'Polygon', color: '#a57b4f', desc: 'Multi-point' },
            { tool: TOOLS.FREEHAND, icon: FiEdit3, label: 'Freehand', color: '#a57b4f', desc: 'Free draw' },
            { tool: TOOLS.RECTANGLE, icon: FiSquare, label: 'Rectangle', color: '#a57b4f', desc: 'Box shape' },
            { tool: TOOLS.CIRCLE, icon: FiCircle, label: 'Circle', color: '#a57b4f', desc: 'Round shape' },
            { tool: TOOLS.ERASE, icon: FiTrash2, label: 'Erase', color: '#ef4444', desc: 'Remove area' }
          ].filter(({ tool }) => toolMode === 'erase-only' ? tool === TOOLS.ERASE : true).map(({ tool, icon: Icon, label, color, desc }) => (
            <motion.button
              key={tool}
              onClick={() => {
                setCurrentTool(tool);
                setCurrentPoints([]);
                setEraserPoints([]);
              }}
              disabled={isCreating || isApplying || (tool === TOOLS.ERASE && !currentMask)}
              whileHover={{ scale: (isCreating || isApplying || (tool === TOOLS.ERASE && !currentMask)) ? 1 : 1.05 }}
              whileTap={{ scale: (isCreating || isApplying || (tool === TOOLS.ERASE && !currentMask)) ? 1 : 0.95 }}
              className={`relative flex flex-col items-center gap-1 p-3 rounded-xl border-2 transition-all duration-200 ${
                currentTool === tool
                  ? tool === TOOLS.ERASE
                    ? 'border-red-500 bg-red-50 text-red-600 shadow-lg shadow-red-200'
                    : 'border-[#a57b4f] bg-[#a57b4f]/10 text-[#a57b4f] shadow-lg shadow-[#a57b4f]/20'
                  : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50 hover:shadow-md'
              } ${(isCreating || isApplying || (tool === TOOLS.ERASE && !currentMask)) ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
              title={tool === TOOLS.ERASE && !currentMask ? 'Create a selection first to use erase tool' : desc}
            >
              {currentTool === tool && (
                <motion.div
                  layoutId="tool-indicator"
                  className="absolute inset-0 rounded-xl border-2 border-current"
                  initial={false}
                  transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                />
              )}
              <Icon className="w-5 h-5 relative z-10" />
              <span className="text-xs font-medium relative z-10">{label}</span>
              {tool === TOOLS.ERASE && !currentMask && (
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-gray-400 rounded-full flex items-center justify-center">
                  <svg className="w-2 h-2 text-white" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M13.477 14.89A6 6 0 015.11 6.524l8.367 8.368zm1.414-1.414L6.524 5.11a6 6 0 018.367 8.367zM18 10a8 8 0 11-16 0 8 8 0 0116 0z" clipRule="evenodd" />
                  </svg>
                </span>
              )}
            </motion.button>
          ))}
          </div>
        </div>

        {/* Eraser Edge Width Control */}
        {currentTool === TOOLS.ERASE && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-4 p-4 bg-gradient-to-r from-red-50 to-orange-50 rounded-xl border-2 border-red-200 shadow-sm"
          >
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-semibold text-red-700 flex items-center gap-2">
                <FiTrash2 className="w-4 h-4" />
                Polygon Edge Feather
              </label>
              <div className="bg-white px-2 py-1 rounded-lg border border-red-200">
                <span className="text-sm font-bold text-red-600">{eraserSize}px</span>
              </div>
            </div>
            <input
              type="range"
              min="5"
              max="100"
              value={eraserSize}
              onChange={(e) => setEraserSize(parseInt(e.target.value))}
              className="w-full h-2 bg-red-200 rounded-lg appearance-none cursor-pointer accent-red-500"
            />
            <div className="flex justify-between text-xs text-red-600 mt-1">
              <span>Sharp (5px)</span>
              <span>Soft (100px)</span>
            </div>
          </motion.div>
        )}

        {/* Mask Visibility Controls */}
        {currentMask && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-4 p-4 bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl border-2 border-green-200 shadow-sm"
          >
            <div className="flex items-center justify-between mb-3">
              <label className="text-sm font-semibold text-green-700 flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
                Mask Overlay
              </label>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={showMask}
                  onChange={(e) => setShowMask(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-green-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-500"></div>
              </label>
            </div>
            {showMask && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
              >
                <label className="block text-sm font-medium mb-2 text-green-700">Opacity Level</label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={maskOpacity}
                  onChange={(e) => setMaskOpacity(parseFloat(e.target.value))}
                  className="w-full h-2 bg-green-200 rounded-lg appearance-none cursor-pointer accent-green-500"
                />
                <div className="flex justify-between items-center mt-1">
                  <span className="text-xs text-green-600">Transparent</span>
                  <div className="bg-white px-2 py-1 rounded-lg border border-green-200">
                    <span className="text-xs font-bold text-green-600">{Math.round(maskOpacity * 100)}%</span>
                  </div>
                  <span className="text-xs text-green-600">Opaque</span>
                </div>
              </motion.div>
            )}
          </motion.div>
        )}
      </div>

      {/* Drawing Area */}
      <div className="relative bg-gradient-to-br from-gray-50 to-gray-100 rounded-2xl overflow-hidden mb-4 flex-1 border-2 border-gray-200 shadow-inner">
        {image && (
          <>
            <img
              ref={imageRef}
              src={image}
              alt="Selection canvas"
              className="w-full h-full object-contain"
              draggable={false}
            />
            {/* Mask overlay canvas - shows existing mask */}
            <canvas
              ref={maskOverlayRef}
              className="absolute inset-0 pointer-events-none"
            />
            {/* Drawing canvas - for new shapes */}
            <canvas
              ref={canvasRef}
              className="absolute inset-0 pointer-events-auto"
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onDoubleClick={handleDoubleClick}
              style={{ cursor: getCursorStyle() }}
            />

            {/* Corner indicators */}
            <div className="absolute top-2 left-2 w-3 h-3 border-t-2 border-l-2 border-gray-400 rounded-tl"></div>
            <div className="absolute top-2 right-2 w-3 h-3 border-t-2 border-r-2 border-gray-400 rounded-tr"></div>
            <div className="absolute bottom-2 left-2 w-3 h-3 border-b-2 border-l-2 border-gray-400 rounded-bl"></div>
            <div className="absolute bottom-2 right-2 w-3 h-3 border-b-2 border-r-2 border-gray-400 rounded-br"></div>
          </>
        )}

        {/* Tool Status */}
        {currentPoints.length > 0 && currentTool !== TOOLS.ERASE && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="absolute top-6 left-6 bg-gradient-to-r from-[#a57b4f] to-[#8d6a42] backdrop-blur-md px-4 py-3 rounded-xl text-white text-sm shadow-lg border border-white/20"
          >
            <div className="flex items-center gap-3">
              <motion.div
                animate={{ scale: [1, 1.3, 1], opacity: [1, 0.5, 1] }}
                transition={{ duration: 1.5, repeat: Infinity }}
                className="w-2.5 h-2.5 bg-white rounded-full shadow-lg shadow-white/50"
              />
              <div className="font-medium">
                {currentTool === TOOLS.POLYGON && `${currentPoints.length} point${currentPoints.length !== 1 ? 's' : ''} • Click "Add to Mask" to finalize`}
                {currentTool === TOOLS.FREEHAND && `Drawing complete • Click "Add to Mask" to finalize`}
                {currentTool === TOOLS.RECTANGLE && `Rectangle drawn • Click "Add to Mask" to finalize`}
                {currentTool === TOOLS.CIRCLE && `Circle drawn • Click "Add to Mask" to finalize`}
              </div>
            </div>
          </motion.div>
        )}

        {/* Eraser Status */}
        {eraserPoints.length > 0 && currentTool === TOOLS.ERASE && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="absolute top-6 left-6 bg-gradient-to-r from-red-500 to-orange-500 backdrop-blur-md px-4 py-3 rounded-xl text-white text-sm shadow-lg border border-white/20"
          >
            <div className="flex items-center gap-3">
              <motion.div
                animate={{ scale: [1, 1.3, 1], opacity: [1, 0.5, 1] }}
                transition={{ duration: 1.5, repeat: Infinity }}
                className="w-2.5 h-2.5 bg-white rounded-full shadow-lg shadow-white/50"
              />
              <div className="font-medium">
                Erase Polygon • {eraserPoints.length} point{eraserPoints.length !== 1 ? 's' : ''} • Double-click to apply
              </div>
            </div>
          </motion.div>
        )}

        {/* Mask info */}
        {currentMask && showMask && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="absolute top-6 right-6 bg-gradient-to-r from-green-500 to-emerald-500 backdrop-blur-md px-4 py-3 rounded-xl text-white text-sm shadow-lg border border-white/20"
          >
            <div className="flex items-center gap-2">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <span className="font-medium">Mask Overlay Active</span>
            </div>
          </motion.div>
        )}
      </div>

      {/* Controls for Drawing Tools */}
      {currentPoints.length > 0 && currentTool !== TOOLS.ERASE && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3"
        >
          <motion.button
            onClick={finishSelection}
            disabled={
              isCreating ||
              (currentTool === TOOLS.POLYGON && currentPoints.length < 3) ||
              (currentTool !== TOOLS.POLYGON && currentPoints.length < 2)
            }
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 disabled:from-gray-300 disabled:to-gray-400 text-white px-4 py-3 rounded-xl text-sm font-semibold transition-all shadow-lg hover:shadow-xl disabled:shadow-none"
          >
            {isCreating ? (
              <>
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                  className="w-4 h-4 border-2 border-white border-t-transparent rounded-full"
                />
                {currentMask ? 'Adding to Mask...' : 'Creating Selection...'}
              </>
            ) : (
              <>
                <FiCheck className="w-4 h-4" />
                {currentMask ? 'Add to Mask' : 'Complete Selection'}
              </>
            )}
          </motion.button>
          <motion.button
            onClick={cancelSelection}
            disabled={isCreating}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="flex items-center justify-center gap-2 bg-gray-500 hover:bg-gray-600 disabled:bg-gray-300 text-white px-4 py-3 rounded-xl text-sm font-semibold transition-all shadow-lg hover:shadow-xl disabled:shadow-none"
          >
            <FiX className="w-4 h-4" />
            Cancel
          </motion.button>
        </motion.div>
      )}

      {/* Controls for Erase Tool */}
      {currentTool === TOOLS.ERASE && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3"
        >
          <motion.button
            onClick={applyErase}
            disabled={eraserPoints.length < 3 || isApplying}
            whileHover={{ scale: eraserPoints.length < 3 || isApplying ? 1 : 1.02 }}
            whileTap={{ scale: eraserPoints.length < 3 || isApplying ? 1 : 0.98 }}
            className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 disabled:from-gray-300 disabled:to-gray-400 text-white px-4 py-3 rounded-xl text-sm font-semibold transition-all shadow-lg hover:shadow-xl disabled:shadow-none"
          >
            {isApplying ? (
              <>
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                  className="w-4 h-4 border-2 border-white border-t-transparent rounded-full"
                />
                Applying Polygon Erase...
              </>
            ) : (
              <>
                <FiCheck className="w-4 h-4" />
                Apply Polygon Erase
              </>
            )}
          </motion.button>
          <motion.button
            onClick={clearEraser}
            disabled={eraserPoints.length === 0 || isApplying}
            whileHover={{ scale: eraserPoints.length === 0 || isApplying ? 1 : 1.02 }}
            whileTap={{ scale: eraserPoints.length === 0 || isApplying ? 1 : 0.98 }}
            className="flex items-center justify-center gap-2 bg-gray-500 hover:bg-gray-600 disabled:bg-gray-300 text-white px-4 py-3 rounded-xl text-sm font-semibold transition-all shadow-lg hover:shadow-xl disabled:shadow-none"
          >
            <FiX className="w-4 h-4" />
            Clear
          </motion.button>
        </motion.div>
      )}

      {/* Instructions */}
      <motion.div
        key={currentTool}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mt-4 p-4 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-50 border-2 border-blue-200 shadow-sm"
      >
        <div className="text-sm text-blue-900">
          <div className="font-semibold mb-2 flex items-center gap-2">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
            How to use {currentTool}:
          </div>
          <div className="text-xs space-y-1 text-blue-800">
            {currentTool === TOOLS.POLYGON && (
              <>
                <div>• Click to add points to your polygon</div>
                <div>• Double-click OR click "Add to Mask" button</div>
              </>
            )}
            {currentTool === TOOLS.FREEHAND && (
              <>
                <div>• Click and drag to draw freely</div>
                <div>• Release, then click "Add to Mask" button</div>
              </>
            )}
            {currentTool === TOOLS.RECTANGLE && (
              <>
                <div>• Click starting corner and drag to opposite corner</div>
                <div>• Release, then click "Add to Mask" button</div>
              </>
            )}
            {currentTool === TOOLS.CIRCLE && (
              <>
                <div>• Click center point and drag outward</div>
                <div>• Release, then click "Add to Mask" button</div>
              </>
            )}
            {currentTool === TOOLS.ERASE && (
              <>
                <div>• Click to add points to your erase polygon</div>
                <div>• Double-click to apply the erase operation</div>
                <div>• Or click "Apply Polygon Erase" button</div>
              </>
            )}
          </div>
          {currentMask && currentTool !== TOOLS.ERASE && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mt-3 pt-3 border-t border-green-300 text-xs text-green-700 font-semibold flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              Each new shape will be added to your existing mask
            </motion.div>
          )}
          {currentTool === TOOLS.ERASE && currentMask && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mt-3 pt-3 border-t border-red-300 text-xs text-red-700 font-semibold flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              Draw red strokes to mark areas for removal
            </motion.div>
          )}
        </div>
      </motion.div>
    </div>
  );
}