import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { ToastContainer, toast } from 'react-toastify';
import { motion, AnimatePresence } from 'framer-motion';
import 'react-toastify/dist/ReactToastify.css';

import DropzoneUploader from './components/DropzoneUploader';
import StepIndicator from './components/StepIndicator';
import WallSelector from './components/WallSelector';
import TextureGallery from './components/TextureGallery';
import PreviewCanvas from './components/PreviewCanvas';
import LoadingOverlay from './components/LoadingOverlay';
import WallDimensionsModal from './components/WallDimensionsModal';
import ManualDrawingTool from './components/ManualDrawingTool';
import WallAndSelectionList from './components/WallAndSelectionList';
import { convertMaskToPolygon, createMaskPreview } from './utils/clientSideMaskProcessor';
import { convertAIWallToManual } from './utils/manualSelectionAPI';

const API = 'http://194.34.247.71:5000';

const steps = [
  { id: 'upload', title: 'Upload Image', description: 'Upload your room image' },
  { id: 'detect', title: 'AI Analysis', description: 'Detecting walls automatically' },
  { id: 'select', title: 'Select Wall', description: 'Choose which wall to transform' },
  { id: 'texture', title: 'Choose Texture', description: 'Pick your desired texture' },
  { id: 'result', title: 'AI Texture', description: 'Generating your new design' }
];

export default function WallApp() {
  const [currentStep, setCurrentStep] = useState(0);
  const [image, setImage] = useState(null);
  const [imageFile, setImageFile] = useState(null); // Store original file
  const [filename, setFilename] = useState('');
  const [walls, setWalls] = useState([]);
  const [selectedWall, setSelectedWall] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [maskPreview, setMaskPreview] = useState(null);
  const [allMasks, setAllMasks] = useState({});
  const [allWallMasks, setAllWallMasks] = useState({});
  const [textures, setTextures] = useState([]);
  const [selectedTexture, setSelectedTexture] = useState(null);
  const [results, setResults] = useState({});
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStep, setProcessingStep] = useState('');
  const [progress, setProgress] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showTexturePanel, setShowTexturePanel] = useState(false);
  const [preloadedImages, setPreloadedImages] = useState([]);
  const [showDimensionsModal, setShowDimensionsModal] = useState(false);
  const [wallDimensions, setWallDimensions] = useState({});
  const [showManualSelection, setShowManualSelection] = useState(false);
  const [manualSelections, setManualSelections] = useState([]);
  const [selectionMode, setSelectionMode] = useState('ai'); // 'ai' or 'manual'
  const [toolMode, setToolMode] = useState('full'); // 'full' (all tools) or 'erase-only' (remove mode)
  const [currentTool, setCurrentTool] = useState('polygon');
  const [editingWallIndex, setEditingWallIndex] = useState(null); // Track editing wall

  const previewRef = useRef(null);
  const resultRef = useRef(null);

  const resetProject = () => {
    setImage(null);
    setFilename('');
    setWalls([]);
    setSelectedWall(null);
    setMaskPreview(null);
    setSelectedTexture(null);
    setResults({});
    setCurrentStep(0);
    setIsProcessing(false);
    setProgress(0);
    setShowTexturePanel(false);
    setShowManualSelection(false);
    setManualSelections([]);
    setSelectionMode('ai');
    toast.success('Project reset successfully');
  };

  const simulateProgress = (duration = 3000) => {
    const interval = 50;
    const steps = duration / interval;
    let current = 0;

    const timer = setInterval(() => {
      current += 1;
      setProgress((current / steps) * 100);
      if (current >= steps) {
        clearInterval(timer);
        setProgress(100);
      }
    }, interval);

    return timer;
  };

  const handleUpload = async (file) => {
    try {
      setIsProcessing(true);
      setProcessingStep('Uploading image...');
      setCurrentStep(1);

      const progressTimer = simulateProgress(120000);

      const formData = new FormData();
      formData.append('image', file);
      const res = await axios.post(`${API}/upload`, formData);

      clearInterval(progressTimer);
      setFilename(res.data.filename);
      setImage(URL.createObjectURL(file));
      setImageFile(file); // Store original file for later use

      setProcessingStep('AI analyzing your image...');
      const analysisTimer = simulateProgress(3000);

      const wallList = await axios.get(`${API}/walls?image=${res.data.filename}`);
      // Mask
      const Masks = await axios.post(`${API}/mask-hover`, {
        image: res.data.filename,
      });

      // Load each mask blob from URLs
      const maskData = Masks.data;
      const maskMap = {};

      await Promise.all(
        maskData.map(async ({ wall_index, mask_url }) => {
          const blobRes = await axios.get(`${API}${mask_url}`, { responseType: 'blob' });
          const blobUrl = URL.createObjectURL(blobRes.data);
          maskMap[wall_index] = blobUrl;
        })
      );

      setAllWallMasks(maskMap);
      setAllMasks(maskMap);
      // Mask

      clearInterval(analysisTimer);
      setProgress(100);

      setTimeout(() => {
        setWalls(wallList.data.walls);
        setCurrentStep(2);
        setIsProcessing(false);
        setProgress(0);
        toast.success(`Detected ${wallList.data.walls.length} walls in your image`);
      }, 500);

    } catch (err) {
      setIsProcessing(false);
      setProgress(0);
      toast.error('Upload failed. Please try again.');
      setCurrentStep(0);
    }
  };

  const handleSelectItem = async (item) => {
    try {
      setSelectedItem(item);

      if (item.type === 'ai') {
        setSelectedWall(item.index);
        const wall = allWallMasks[item.index];
        setMaskPreview(wall);
      } else {
        setSelectedWall(null);
        const maskUrl = allMasks[item.id];
        setMaskPreview(maskUrl);
      }

      setShowDimensionsModal(true);
    } catch (err) {
      toast.error('Failed to analyze selection. Please try again.');
    }
  };

  const handleDimensionsSubmit = (dimensions) => {
    const key = selectedItem?.type === 'ai' ? selectedWall : selectedItem?.id;
    setWallDimensions(prev => ({ ...prev, [key]: dimensions }));
    setShowDimensionsModal(false);
    setCurrentStep(3);
    setShowTexturePanel(true);
  };

  const handleDimensionsCancel = () => {
    setShowDimensionsModal(false);
    setSelectedWall(null);
    setSelectedItem(null);
    setMaskPreview(null);
  };

  const handleHoverWall = async (index) => {
    try {
      const wall = allWallMasks[index];
      setMaskPreview(wall);

    } catch (err) {
      toast.error('Failed to analyze wall. Please try again.');
    }
  };

  const handleBackToWalls = () => {
    setShowTexturePanel(false);
    setShowManualSelection(false);
  };

  const handleSwitchToManual = () => {
    setSelectionMode('manual');
    setToolMode('full'); // Enable all drawing tools
    setShowManualSelection(true);
    setShowTexturePanel(false);
    toast.info('Manual draw mode - All tools available');
  };

  const handleSwitchToAI = () => {
    setSelectionMode('ai');
    setShowManualSelection(false);
    setSelectedItem(null);
    setMaskPreview(null);
    setCurrentStep(2);
    toast.info('Switched to AI selection mode');
  };

  const handleSelectionCreate = async (selectionData) => {
    // This will be handled by ManualSelectionPanel
  };

  const handleManualSelectionCreated = (selection) => {
    // Check if we're updating an existing selection or creating a new one
    const existingIndex = manualSelections.findIndex(sel => sel.id === selection.id);

    if (existingIndex >= 0) {
      // Update existing selection
      setManualSelections(prev => prev.map((sel, idx) =>
        idx === existingIndex ? selection : sel
      ));
    } else {
      // Add new selection
      setManualSelections(prev => [...prev, selection]);
    }

    // Update manual selection mask in allMasks and set as selected item
    const maskId = `manual-${selection.id}`;
    if (selection.previewData || selection.maskData) {
      const maskUrl = selection.previewData || selection.maskData;
      setAllMasks(prev => ({ ...prev, [maskId]: maskUrl }));
      setMaskPreview(maskUrl);
    }

    // Auto-select this selection so user can use erase tool and continue drawing
    const newItem = {
      id: maskId,
      type: 'manual',
      selection: selection,
      title: existingIndex >= 0 ? `Manual Selection ${selection.id}` : `${selection.type} Selection`,
      area: selection.selectionInfo?.area_pixels || 0
    };
    setSelectedItem(newItem);

    // Don't automatically switch back to AI mode - stay in manual mode for accumulative drawing
    // setSelectionMode('ai');
    // setShowManualSelection(false);
    // setCurrentStep(2);

    toast.success(existingIndex >= 0 ? 'Mask updated!' : `${selection.type} selection created`);
  };

  const handleDeleteManualSelection = (selectionId) => {
    setManualSelections(prev => prev.filter(sel => sel.id !== selectionId));
    setAllMasks(prev => {
      const newMasks = { ...prev };
      delete newMasks[`manual-${selectionId}`];
      return newMasks;
    });

    if (selectedItem?.id === `manual-${selectionId}`) {
      setSelectedItem(null);
      setMaskPreview(null);
    }

    toast.success('Manual selection deleted');
  };

  const handleEraseApplied = (updatedSelection) => {
    // Update the manual selection with the new mask data
    setManualSelections(prev => prev.map(sel =>
      sel.id === updatedSelection.id ? updatedSelection : sel
    ));

    // Update the mask in allMasks
    const maskId = `manual-${updatedSelection.id}`;
    const maskUrl = updatedSelection.previewData || updatedSelection.maskData;
    setAllMasks(prev => ({
      ...prev,
      [maskId]: maskUrl
    }));

    // Update mask preview
    setMaskPreview(maskUrl);

    // Update selectedItem so user can continue drawing/erasing
    const updatedItem = {
      id: maskId,
      type: 'manual',
      selection: updatedSelection,
      title: `Manual Selection ${updatedSelection.id}`,
      area: updatedSelection.selectionInfo?.area_pixels || 0
    };
    setSelectedItem(updatedItem);

    toast.success('Selection updated with eraser changes');
  };

  const handleRemoveFromAIWall = async (item) => {
    try {
      setEditingWallIndex(item.index);
      setLoading(true);
      toast.info('Loading AI wall for removal...');

      // Use professional backend endpoint to convert AI wall
      const response = await convertAIWallToManual(filename, item.index);

      if (!response.success) {
        throw new Error(response.error || 'Conversion failed');
      }

      // Create a new manual selection from the backend response
      const newSelection = {
        id: Date.now(),
        type: 'converted_ai_wall',
        points: response.polygon_points,
        maskData: response.mask_data,
        previewData: response.preview_data || response.mask_data,
        selectionInfo: {
          ...response.selection_info,
          original_wall_index: item.index
        },
        originalWallIndex: item.index
      };

      // Add to manual selections
      setManualSelections(prev => [...prev, newSelection]);

      // Create mask ID for preview
      const maskId = `manual-${newSelection.id}`;

      setAllMasks(prev => ({
        ...prev,
        [maskId]: response.mask_data
      }));

      // Switch to manual selection mode with ERASE-ONLY mode
      setSelectionMode('manual');
      setToolMode('erase-only'); // Only show erase tool
      setShowManualSelection(true);

      // Select the newly created selection
      const newItem = {
        id: maskId,
        type: 'manual',
        selection: newSelection,
        title: `AI Wall ${item.index + 1} (Remove Mode)`,
        area: response.selection_info.area_pixels
      };

      setSelectedItem(newItem);
      setMaskPreview(response.mask_data);

      toast.success('Remove mode active! Use the erase tool to remove areas from this wall.');
    } catch (error) {
      console.error('Error loading AI wall for removal:', error);
      toast.error(`Failed to load AI wall: ${error.message || 'Please try again'}`);
    } finally {
      setLoading(false);
      setEditingWallIndex(null);
    }
  };

  const handleEditAIWall = async (item) => {
    try {
      setEditingWallIndex(item.index);
      setLoading(true);
      toast.info('Converting AI wall to editable selection...');

      // Use professional backend endpoint to convert AI wall
      const response = await convertAIWallToManual(filename, item.index);

      if (!response.success) {
        throw new Error(response.error || 'Conversion failed');
      }

      // Create a new manual selection from the backend response
      const newSelection = {
        id: Date.now(),
        type: 'converted_ai_wall',
        points: response.polygon_points,
        maskData: response.mask_data,
        previewData: response.preview_data || response.mask_data,
        selectionInfo: {
          ...response.selection_info,
          original_wall_index: item.index
        },
        originalWallIndex: item.index
      };

      // Add to manual selections
      setManualSelections(prev => [...prev, newSelection]);

      // Create mask ID for preview
      const maskId = `manual-${newSelection.id}`;

      setAllMasks(prev => ({
        ...prev,
        [maskId]: response.mask_data
      }));

      // Switch to manual selection mode with FULL mode (all tools)
      setSelectionMode('manual');
      setToolMode('full'); // Show all drawing tools
      setShowManualSelection(true);

      // Select the newly created selection
      const newItem = {
        id: maskId,
        type: 'manual',
        selection: newSelection,
        title: `Edited AI Wall ${item.index + 1}`,
        area: response.selection_info.area_pixels
      };

      setSelectedItem(newItem);
      setMaskPreview(response.mask_data);

      toast.success('AI wall converted to editable selection! You can now use all drawing tools to refine it.');
    } catch (error) {
      console.error('Error editing AI wall:', error);
      toast.error(`Failed to convert AI wall: ${error.message || 'Please try again'}`);
    } finally {
      setLoading(false);
      setEditingWallIndex(null);
    }
  };

  const handleEditManualSelection = (item) => {
    try {
      // Switch to manual selection mode
      setSelectionMode('manual');
      setShowManualSelection(true);
      setShowTexturePanel(false);

      // Set this selection as the selected item
      setSelectedItem(item);
      setMaskPreview(item.selection.maskData || item.selection.previewData);

      toast.success('Manual selection loaded! You can continue drawing or use the erase tool.');
    } catch (error) {
      console.error('Error editing manual selection:', error);
      toast.error('Failed to load manual selection for editing');
    }
  };

  const handleHoverItem = async (item) => {
    try {
      if (item.type === 'ai') {
        const wall = allWallMasks[item.index];
        setMaskPreview(wall);
      } else {
        const maskUrl = allMasks[item.id];
        setMaskPreview(maskUrl);
      }
    } catch (err) {
      toast.error('Failed to analyze selection. Please try again.');
    }
  };

  // Helper function to convert blob URL or data URL to base64
  const convertToBase64 = async (urlOrData) => {
    // If already base64, return as-is
    if (typeof urlOrData === 'string' && urlOrData.startsWith('data:')) {
      return urlOrData;
    }

    // If it's a blob URL, fetch and convert
    if (typeof urlOrData === 'string' && urlOrData.startsWith('blob:')) {
      const response = await fetch(urlOrData);
      const blob = await response.blob();
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.readAsDataURL(blob);
      });
    }

    // Otherwise, return as-is
    return urlOrData;
  };

  const handleApplyTexture = async () => {
    if (!selectedTexture) {
      toast.warning('Please select a texture first');
      return;
    }

    if (!selectedItem) {
      toast.warning('Please select a wall or manual selection first');
      return;
    }

    try {
      setIsProcessing(true);
      setProcessingStep('Applying texture...');
      setCurrentStep(4);

      const progressTimer = simulateProgress(4000);
      const key = selectedItem.type === 'ai' ? selectedWall : selectedItem.id;
      const dimensions = wallDimensions[key];

      let res;

      if (selectedItem.type === 'ai') {
        // AI wall texture application
        res = await axios.post(`${API}/apply`, {
          filename,
          wall_index: selectedWall,
          texture: selectedTexture,
          height: dimensions?.height,
          width: dimensions?.width
        }, { responseType: 'blob' });
      } else {
        // Manual selection texture application

        // Extract the selection ID correctly
        const selectionId = selectedItem.id.replace('manual-', '');
        const selectedManualSelection = manualSelections.find(sel => sel.id == selectionId);
        console.log('Selected manual selection:', selectedManualSelection, 'Selection ID:', selectionId);

        if (!selectedManualSelection) {
          throw new Error('Manual selection not found');
        }

        // Convert image to base64 (handle both blob URLs and data URLs)
        const imageData = await convertToBase64(image);

        // Convert mask to base64 (handle both blob URLs and data URLs)
        const maskData = await convertToBase64(selectedManualSelection.maskData);

        console.log('Sending to backend:', {
          imageDataType: typeof imageData,
          imageDataPrefix: imageData?.substring(0, 30),
          maskDataType: typeof maskData,
          maskDataPrefix: maskData?.substring(0, 30)
        });

        res = await axios.post(`${API}/api/manual-selection/apply-texture`, {
          image_data: imageData,
          mask_data: maskData,
          texture: selectedTexture,
          wall_height: dimensions?.height || 96.0,
          wall_width: dimensions?.width || 144.0,
          coverage_width: 12.0,
          coverage_height: 12.0
        }, { responseType: 'blob' });
      }

      clearInterval(progressTimer);
      setProgress(100);

      setTimeout(() => {
        const resultURL = URL.createObjectURL(res.data);
        setResults(prev => ({ ...prev, [key]: resultURL }));
        setIsProcessing(false);
        setProgress(0);
        toast.success('🎉 Texture application complete!');
        setTimeout(() => {
          resultRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 500);
      }, 1000);

    } catch (err) {
      console.error('Texture application error:', err);
      setIsProcessing(false);
      setProgress(0);
      toast.error('Texture application failed. Please try again.');
    }
  };

  const handleSelectTexture = (textureName) => {
    setSelectedTexture(textureName);
    toast.info('Texture selected. Click "Apply Texture" to transform your wall!');
  };



  const handlePreloadSelect = async (url) => {
    try {
      const response = await fetch(`${API}${url}`);
      const blob = await response.blob();
      const file = new File([blob], 'preload.jpg', { type: blob.type });
      await handleUpload(file);
    } catch (err) {
      toast.error('Failed to load selected preload image.');
    }
  };

  useEffect(() => {
    setTextures(['t1.png', 't2.png', 't3.png', 't4.png', 't5.png', 't6.png', 't7.png', 't8.png']);
    const fetchPreloads = async () => {
      try {
        const res = await axios.get(`${API}/preloads`);
        setPreloadedImages(res.data.images || []);
      } catch (err) {
        console.error("Failed to fetch preloads");
      }
    };
    fetchPreloads();
  }, []);

  return (
    <div className="min-h-screen text-black relative overflow-hidden">
      <LoadingOverlay isVisible={isProcessing} message={processingStep} progress={progress} />

      <main className="relative z-10 mx-auto px-20">
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="mb-2">
          <StepIndicator steps={steps} currentStep={currentStep} />
        </motion.div>

        <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
          <motion.div className="xl:col-span-1 space-y-6" initial={{ opacity: 0, x: -50 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }}>
            {!image && (
              <div className="bg-white backdrop-blur-sm border border-gray-200 rounded-2xl p-6">
                <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                  <span className="w-2 h-2 bg-[#a57b4f] rounded-full"></span>
                  Upload Your Image
                </h2>
                <DropzoneUploader onUpload={handleUpload} loading={isProcessing && currentStep <= 1} image={image} />
              </div>
            )}

            <AnimatePresence mode="wait">
              {walls.length > 0 && currentStep >= 2 && !showTexturePanel && !showManualSelection && (
                <motion.div key="wallSelector" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="bg-white border border-gray-200 rounded-2xl p-6">
                  {/* Selection Mode Toggle */}

                  <div className="mt-6 pt-4 border-t border-gray-200 mb-3">
                    <h3 className="text-sm font-semibold mb-3 text-gray-700">Selection Mode</h3>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={handleSwitchToAI}
                        className={`flex items-center justify-center gap-2 p-3 rounded-lg border transition-all ${selectionMode === 'ai'
                          ? 'border-[#a57b4f] bg-[#a57b4f]/10 text-[#a57b4f]'
                          : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                          }`}
                      >
                        <span className="text-sm font-medium">AI Detection</span>
                      </button>
                      <button
                        onClick={handleSwitchToManual}
                        className={`flex items-center justify-center gap-2 p-3 rounded-lg border transition-all ${selectionMode === 'manual'
                          ? 'border-[#a57b4f] bg-[#a57b4f]/10 text-[#a57b4f]'
                          : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                          }`}
                      >
                        <span className="text-sm font-medium">Manual Draw</span>
                      </button>
                    </div>
                    <p className="text-xs text-gray-500 mt-2">
                      {selectionMode === 'ai'
                        ? 'Use AI-detected wall boundaries'
                        : 'Draw custom selection areas manually'
                      }
                    </p>
                  </div>
                  <WallAndSelectionList
                    walls={walls}
                    manualSelections={manualSelections}
                    selectedItem={selectedItem}
                    onSelectItem={handleSelectItem}
                    onDeleteManualSelection={handleDeleteManualSelection}
                    onRemoveFromAIWall={handleRemoveFromAIWall}
                    onEditManualSelection={handleEditManualSelection}
                    loading={loading}
                    onHoverItem={handleHoverItem}
                    editingWallIndex={editingWallIndex}
                  />
                </motion.div>
              )}

              {showManualSelection && (
                <motion.div key="manualSelection" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
                  <div className="bg-white border border-gray-200 rounded-2xl p-6">
                    <button
                      onClick={handleSwitchToAI}
                      className="w-full flex items-center justify-center gap-2 border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-2 rounded-lg font-medium transition-colors mb-4"
                    >
                      ← Back to Wall List
                    </button>
                    <p className="text-sm text-gray-600 text-center">
                      Manual drawing is active in the main area →
                    </p>
                  </div>
                </motion.div>
              )}

              {currentStep >= 3 && showTexturePanel && (
                <motion.div key="textureGallery" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
                  <div className="flex items-center justify-between mb-4">
                    <button onClick={handleBackToWalls} className="text-sm text-[#a57b4f] hover:underline flex items-center gap-1 font-medium">
                      ← Back to Selection
                    </button>
                    {selectionMode === 'manual' && (
                      <div className="flex items-center gap-2 text-sm text-green-600 bg-green-50 px-3 py-1 rounded-full">
                        <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                        Manual Mode Active
                      </div>
                    )}
                  </div>
                  <TextureGallery
                    textures={textures}
                    selectedTexture={selectedTexture}
                    onSelectTexture={handleSelectTexture}
                    onApplyTexture={handleApplyTexture}
                    loading={isProcessing}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          <motion.div className="xl:col-span-3" initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 }}>
            <div className="bg-white border border-gray-200 rounded-2xl p-6 min-h-[600px]">
              {showManualSelection ? (
                <ManualDrawingTool
                  image={image}
                  imageFile={imageFile}
                  filename={filename}
                  onSelectionCreated={handleManualSelectionCreated}
                  onEraseApplied={handleEraseApplied}
                  editingSelection={selectedItem?.type === 'manual' ? selectedItem.selection : null}
                  currentMask={selectedItem?.type === 'manual' ? selectedItem.selection?.maskData : null}
                  currentSelection={selectedItem?.type === 'manual' ? selectedItem.selection : null}
                  isVisible={showManualSelection}
                  toolMode={toolMode}
                />
              ) : !image && preloadedImages.length > 0 ? (
                <>
                  <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                    <span className="w-2 h-2 bg-[#a57b4f] rounded-full"></span>
                    Or Choose Sample
                  </h2>
                  <div className="grid grid-cols-4 gap-4 w-full">
                    {preloadedImages.map((img, i) => (
                      <img
                        key={i}
                        src={`${API}${img.url}`}
                        alt={`Preload ${i + 1}`}
                        className="h-auto rounded-lg cursor-pointer border hover:scale-105 transition"
                        onClick={() => handlePreloadSelect(img.url)}
                      />
                    ))}
                  </div>
                </>
              ) : (
                <PreviewCanvas
                  image={image}
                  maskPreview={maskPreview}
                  result={selectedItem ? results[selectedItem.type === 'ai' ? selectedWall : selectedItem.id] : null}
                  allResults={results}
                  currentStep={currentStep}
                  refPreview={previewRef}
                  refResult={resultRef}
                />
              )}
            </div>
          </motion.div>
        </div>
      </main>

      <WallDimensionsModal
        isOpen={showDimensionsModal}
        onClose={handleDimensionsCancel}
        onSubmit={handleDimensionsSubmit}
        wallIndex={selectedWall}
      />

      <ToastContainer position="top-right" autoClose={4000} hideProgressBar={false} newestOnTop closeOnClick rtl={false} pauseOnFocusLoss draggable pauseOnHover theme="dark" toastStyle={{ background: 'rgba(30, 41, 59, 0.95)', backdropFilter: 'blur(10px)', border: '1px solid rgba(148, 163, 184, 0.2)' }} />
    </div>
  );
}
