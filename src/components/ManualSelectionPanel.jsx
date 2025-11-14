import React, { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FiEdit3, FiSquare, FiCircle, FiMousePointer, FiTrash2, 
  FiEye, FiCheck, FiX, FiLayers, FiSettings, FiZap, FiInfo
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { 
  createPolygonSelection, 
  createFreehandSelection, 
  createRectangleSelection, 
  createCircleSelection 
} from '../utils/manualSelectionAPI';

const TOOLS = {
  POLYGON: 'polygon',
  FREEHAND: 'freehand',
  RECTANGLE: 'rectangle',
  CIRCLE: 'circle',
  ERASE: 'erase'
};

export default function ManualSelectionPanel({ 
  image, 
  onSelectionComplete,
  onBack,
  isVisible = false 
}) {
  const [currentTool, setCurrentTool] = useState(TOOLS.POLYGON);
  const [selections, setSelections] = useState([]);
  const [isCreating, setIsCreating] = useState(false);
  const [previewSettings, setPreviewSettings] = useState({
    color: [0, 255, 0],
    opacity: 0.3,
    showPreview: true
  });
  const [toolSettings, setToolSettings] = useState({
    lineThickness: 10,
    autoClose: true,
    improveQuality: true
  });

  const canvasRef = useRef(null);

  const createSelection = async (selectionData) => {
    try {
      setIsCreating(true);
      let response;

      switch (selectionData.type) {
        case TOOLS.POLYGON:
          response = await createPolygonSelection(
            image, 
            selectionData.points, 
            { ...toolSettings, previewColor: previewSettings.color, opacity: previewSettings.opacity }
          );
          break;
        case TOOLS.FREEHAND:
          response = await createFreehandSelection(
            image,
            selectionData.points,
            { ...toolSettings, lineThickness: toolSettings.lineThickness }
          );
          break;
        case TOOLS.RECTANGLE:
          response = await createRectangleSelection(
            image,
            selectionData.points[0],
            selectionData.points[1],
            toolSettings
          );
          break;
        case TOOLS.CIRCLE:
          const radius = Math.sqrt(
            Math.pow(selectionData.points[1][0] - selectionData.points[0][0], 2) + 
            Math.pow(selectionData.points[1][1] - selectionData.points[0][1], 2)
          );
          response = await createCircleSelection(
            image,
            selectionData.points[0],
            radius,
            toolSettings
          );
          break;
        default:
          throw new Error('Unknown selection type');
      }

      const selection = {
        ...selectionData,
        id: Date.now(),
        maskData: response.mask_data,
        previewData: response.preview_data,
        selectionInfo: response.selection_info
      };

      setSelections(prev => [...prev, selection]);
      toast.success(`${selectionData.type} selection created successfully`);
      
    } catch (error) {
      console.error('Selection creation failed:', error);
      toast.error(`Failed to create ${selectionData.type} selection`);
    } finally {
      setIsCreating(false);
    }
  };

  const deleteSelection = (id) => {
    setSelections(prev => prev.filter(sel => sel.id !== id));
    toast.success('Selection deleted');
  };

  const clearAllSelections = () => {
    setSelections([]);
    toast.success('All selections cleared');
  };

  const handleProceedToTexture = () => {
    if (selections.length === 0) {
      toast.warning('Please create at least one selection');
      return;
    }

    const selectionData = {
      selections: selections.map(selection => ({
        type: selection.type,
        points: selection.points,
        maskData: selection.maskData,
        selectionInfo: selection.selectionInfo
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
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="bg-white border border-gray-200 rounded-2xl p-6 h-full overflow-y-auto"
    >
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 bg-[#a57b4f] rounded-full"></span>
            <h2 className="text-xl font-semibold">Manual Selection</h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">
              {selections.length} selection{selections.length !== 1 ? 's' : ''}
            </span>
          </div>
        </div>
        <p className="text-sm text-gray-600">Draw custom areas for precise texture application</p>
      </div>

      {/* Tool Selection */}
      <div className="mb-6">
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
              disabled={isCreating}
              className={`flex items-center gap-2 p-3 rounded-lg border transition-all ${
                currentTool === tool
                  ? 'border-[#a57b4f] bg-[#a57b4f]/10 text-[#a57b4f]'
                  : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
              } ${isCreating ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-sm font-medium">{label}</span>
            </button>
          ))}
        </div>
        <button
          onClick={() => setCurrentTool(TOOLS.ERASE)}
          disabled={isCreating}
          className={`mt-2 w-full flex items-center justify-center gap-2 p-3 rounded-lg border transition-all ${
            currentTool === TOOLS.ERASE
              ? 'border-red-500 bg-red-500/10 text-red-500'
              : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
          } ${isCreating ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          <FiTrash2 className="w-4 h-4" />
          <span className="text-sm font-medium">Erase Tool</span>
        </button>
      </div>

      {/* Tool Settings */}
      <div className="mb-6">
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
          {currentTool === TOOLS.ERASE && (
            <div className="p-3 bg-red-50 rounded-lg border border-red-200">
              <label className="block text-sm font-medium mb-2 text-red-700">Eraser Size</label>
              <input
                type="range"
                min="5"
                max="50"
                value={toolSettings.eraserSize || 20}
                onChange={(e) => setToolSettings(prev => ({ ...prev, eraserSize: parseInt(e.target.value) }))}
                className="w-full"
              />
              <span className="text-xs text-red-600">{toolSettings.eraserSize || 20}px</span>
              <p className="text-xs text-red-600 mt-2">Draw on existing selections to erase areas</p>
            </div>
          )}
          {currentTool !== TOOLS.ERASE && (
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={toolSettings.improveQuality}
                onChange={(e) => setToolSettings(prev => ({ ...prev, improveQuality: e.target.checked }))}
                className="rounded"
              />
              <span className="text-sm">Improve quality</span>
            </label>
          )}
        </div>
      </div>

      {/* Preview Settings */}
      <div className="mb-6">
        <h3 className="font-semibold mb-3 flex items-center gap-2">
          <FiEye className="w-4 h-4" />
          Preview Settings
        </h3>
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium mb-1">Overlay Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={`#${previewSettings.color.map(c => c.toString(16).padStart(2, '0')).join('')}`}
                onChange={(e) => {
                  const hex = e.target.value.slice(1);
                  const r = parseInt(hex.slice(0, 2), 16);
                  const g = parseInt(hex.slice(2, 4), 16);
                  const b = parseInt(hex.slice(4, 6), 16);
                  setPreviewSettings(prev => ({ ...prev, color: [r, g, b] }));
                }}
                className="w-8 h-8 rounded border border-gray-300"
              />
              <span className="text-sm text-gray-600">
                RGB({previewSettings.color.join(', ')})
              </span>
            </div>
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
      <div className="mb-6">
        <h3 className="font-semibold mb-3 flex items-center gap-2">
          <FiLayers className="w-4 h-4" />
          Selections ({selections.length})
        </h3>
        <div className="space-y-2 max-h-40 overflow-y-auto">
          {selections.map((selection) => (
            <div key={selection.id} className="flex items-center justify-between p-2 bg-gray-50 rounded-lg">
              <div>
                <div className="text-sm font-medium capitalize">{selection.type}</div>
                <div className="text-xs text-gray-500">
                  {selection.selectionInfo?.area_pixels || 0} px²
                </div>
              </div>
              <button
                onClick={() => deleteSelection(selection.id)}
                className="p-1 text-red-500 hover:bg-red-50 rounded"
              >
                <FiTrash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          {selections.length === 0 && (
            <div className="text-center text-gray-500 text-sm py-4">
              No selections yet. Use the tools above to create selections.
            </div>
          )}
        </div>
      </div>

      {/* Instructions */}
      <div className={`mb-6 p-3 rounded-lg ${currentTool === TOOLS.ERASE ? 'bg-red-50' : 'bg-blue-50'}`}>
        <div className="flex items-start gap-2">
          <FiInfo className={`w-4 h-4 mt-0.5 ${currentTool === TOOLS.ERASE ? 'text-red-600' : 'text-blue-600'}`} />
          <div className={`text-sm ${currentTool === TOOLS.ERASE ? 'text-red-800' : 'text-blue-800'}`}>
            <div className="font-medium mb-1">How to use:</div>
            <div className="text-xs space-y-1">
              {currentTool === TOOLS.POLYGON && (
                <div>• Click on the image to add points<br/>• Double-click to complete polygon</div>
              )}
              {currentTool === TOOLS.FREEHAND && (
                <div>• Click and drag to draw<br/>• Release to finish drawing</div>
              )}
              {currentTool === TOOLS.RECTANGLE && (
                <div>• Click and drag to create rectangle<br/>• Release to complete</div>
              )}
              {currentTool === TOOLS.CIRCLE && (
                <div>• Click center point<br/>• Drag to set radius</div>
              )}
              {currentTool === TOOLS.ERASE && (
                <div>• Click and drag on your drawing to erase areas<br/>• Adjust eraser size above<br/>• Works on manual selections only</div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="space-y-2">
        <button
          onClick={handleProceedToTexture}
          disabled={selections.length === 0 || isCreating}
          className="w-full flex items-center justify-center gap-2 bg-green-500 hover:bg-green-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white px-4 py-3 rounded-lg font-medium transition-colors"
        >
          {isCreating ? (
            <>
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                className="w-4 h-4 border-2 border-white border-t-transparent rounded-full"
              />
              Creating...
            </>
          ) : (
            <>
              <FiCheck className="w-4 h-4" />
              Continue to Texture Selection
            </>
          )}
        </button>
        <button
          onClick={clearAllSelections}
          disabled={selections.length === 0 || isCreating}
          className="w-full flex items-center justify-center gap-2 bg-gray-500 hover:bg-gray-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg font-medium transition-colors"
        >
          <FiTrash2 className="w-4 h-4" />
          Clear All
        </button>
        {onBack && (
          <button
            onClick={onBack}
            disabled={isCreating}
            className="w-full flex items-center justify-center gap-2 border border-gray-300 hover:bg-gray-50 disabled:bg-gray-100 disabled:cursor-not-allowed text-gray-700 px-4 py-2 rounded-lg font-medium transition-colors"
          >
            <FiX className="w-4 h-4" />
            Back to AI Mode
          </button>
        )}
      </div>
    </motion.div>
  );
}