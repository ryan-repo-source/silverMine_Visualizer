import axios from 'axios';

const API_BASE = 'http://194.34.247.71:5000';

// Convert image to base64
const imageToBase64 = async (imageUrlOrData) => {
  // Check if already base64
  if (typeof imageUrlOrData === 'string' && imageUrlOrData.startsWith('data:')) {
    return imageUrlOrData;
  }

  const response = await fetch(imageUrlOrData);
  const blob = await response.blob();
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.readAsDataURL(blob);
  });
};

// Create polygon selection
export const createPolygonSelection = async (imageUrlOrData, polygonPoints, settings = {}) => {
  try {
    const imageData = await imageToBase64(imageUrlOrData);
    const response = await axios.post(`${API_BASE}/api/manual-selection/polygon`, {
      image_data: imageData,
      polygon_points: polygonPoints,
      improve_quality: settings.improveQuality || true,
      preview_color: settings.previewColor || [0, 255, 0],
      opacity: settings.opacity || 0.3
    });
    return response.data;
  } catch (error) {
    console.error('Error creating polygon selection:', error);
    throw error;
  }
};

// Create freehand selection
export const createFreehandSelection = async (imageUrlOrData, pathPoints, settings = {}) => {
  try {
    const imageData = await imageToBase64(imageUrlOrData);
    const response = await axios.post(`${API_BASE}/api/manual-selection/freehand`, {
      image_data: imageData,
      path_points: pathPoints,
      line_thickness: settings.lineThickness || 10,
      improve_quality: settings.improveQuality || true
    });
    return response.data;
  } catch (error) {
    console.error('Error creating freehand selection:', error);
    throw error;
  }
};

// Create rectangle selection
export const createRectangleSelection = async (imageUrlOrData, startPoint, endPoint, settings = {}) => {
  try {
    const imageData = await imageToBase64(imageUrlOrData);
    const response = await axios.post(`${API_BASE}/api/manual-selection/rectangle`, {
      image_data: imageData,
      start_point: startPoint,
      end_point: endPoint,
      improve_quality: settings.improveQuality || true
    });
    return response.data;
  } catch (error) {
    console.error('Error creating rectangle selection:', error);
    throw error;
  }
};

// Create circle selection
export const createCircleSelection = async (imageUrlOrData, centerPoint, radius, settings = {}) => {
  try {
    const imageData = await imageToBase64(imageUrlOrData);
    const response = await axios.post(`${API_BASE}/api/manual-selection/circle`, {
      image_data: imageData,
      center_point: centerPoint,
      radius: radius,
      improve_quality: settings.improveQuality || true
    });
    return response.data;
  } catch (error) {
    console.error('Error creating circle selection:', error);
    throw error;
  }
};

// Apply texture to manual selection
export const applyTextureToSelection = async (imageData, maskData, texture, settings = {}) => {
  try {
    const response = await axios.post(`${API_BASE}/api/manual-selection/apply-texture`, {
      image_data: imageData,
      mask_data: maskData,
      texture,
      wall_height: settings.wallHeight || 96.0,
      wall_width: settings.wallWidth || 144.0,
      coverage_width: settings.coverageWidth || 12.0,
      coverage_height: settings.coverageHeight || 12.0
    }, { responseType: 'blob' });
    return response.data;
  } catch (error) {
    console.error('Error applying texture to selection:', error);
    throw error;
  }
};

// Convert AI-detected wall to editable manual selection
export const convertAIWallToManual = async (sessionId, wallIndex) => {
  try {
    const response = await axios.post(`${API_BASE}/api/ai-wall/convert-to-manual`, {
      session_id: sessionId,
      wall_index: wallIndex
    });
    return response.data;
  } catch (error) {
    console.error('Error converting AI wall to manual selection:', error);
    throw error;
  }
};

// Get AI wall mask data
export const getAIWallMask = async (sessionId, wallIndex) => {
  try {
    const response = await axios.get(`${API_BASE}/api/ai-wall/mask`, {
      params: {
        session_id: sessionId,
        wall_index: wallIndex
      }
    });
    return response.data;
  } catch (error) {
    console.error('Error getting AI wall mask:', error);
    throw error;
  }
};

// Erase from existing selection
export const eraseFromSelection = async (maskData, eraserPaths, eraserSize, imageUrlOrData = null, previewSettings = {}) => {
  try {
    const requestData = {
      mask_data: maskData,
      eraser_paths: eraserPaths,
      eraser_size: eraserSize
    };

    // Optionally include image for preview generation
    if (imageUrlOrData) {
      const imageData = await imageToBase64(imageUrlOrData);
      requestData.image_data = imageData;
      requestData.preview_color = previewSettings.color || [0, 255, 0];
      requestData.opacity = previewSettings.opacity || 0.3;
    }

    const response = await axios.post(`${API_BASE}/api/manual-selection/erase`, requestData);
    return response.data;
  } catch (error) {
    console.error('Error erasing from selection:', error);
    throw error;
  }
};

