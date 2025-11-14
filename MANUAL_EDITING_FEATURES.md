# Manual Wall Editing Features Documentation

## Overview

This document describes the professional manual wall editing features added to the wall texture application. The system allows users to:

1. **Edit AI-detected walls** - Convert AI wall boundaries to editable polygon points
2. **Draw accumulative selections** - Add multiple shapes together to build complex masks
3. **Erase from selections** - Refine selections by erasing unwanted areas
4. **Apply textures to manual selections** - Full texture application support for manually drawn walls

---

## Architecture

### Frontend Components

#### 1. ManualDrawingTool.jsx
**Location:** `src/components/ManualDrawingTool.jsx`

**Purpose:** Main drawing interface for creating manual wall selections

**Features:**
- 4 drawing tools: Polygon, Freehand, Rectangle, Circle
- Real-time mask overlay visualization
- Accumulative drawing (multiple shapes combine into one mask)
- Adjustable mask opacity for better visibility
- Professional UI with tool selection and status indicators

**Key Props:**
```javascript
{
  image: string,              // Base64 or blob URL of the image
  onSelectionCreated: func,   // Callback when selection is created
  onEraseApplied: func,       // Callback when erase is applied
  editingSelection: object,   // Selection being edited
  currentMask: string,        // Current accumulated mask URL
  isVisible: boolean          // Panel visibility
}
```

**Usage Flow:**
1. User selects a drawing tool (polygon, freehand, rectangle, or circle)
2. User draws on the canvas
3. On completion, shape is sent to backend for mask generation
4. If `currentMask` exists, new shape is combined with existing mask
5. Updated selection is passed to parent via `onSelectionCreated`

---

#### 2. EraseToolPanel.jsx
**Location:** `src/components/EraseToolPanel.jsx`

**Purpose:** Standalone eraser tool for refining selections

**Features:**
- Adjustable eraser size (5-100px)
- Real-time stroke visualization with red color
- Shows current mask with 50% opacity overlay
- Apply/Clear buttons for eraser strokes
- Professional backend integration

**Key Props:**
```javascript
{
  image: string,              // Base64 or blob URL of the image
  currentSelection: object,   // Selection to erase from
  onEraseApplied: func,       // Callback when erase is applied
  isVisible: boolean          // Panel visibility
}
```

**Usage Flow:**
1. User clicks and drags to create eraser strokes
2. Strokes are visualized in red on canvas
3. On "Apply Erase", strokes are sent to backend
4. Backend processes erasure and returns updated mask
5. Updated selection is passed to parent via `onEraseApplied`

---

#### 3. WallAndSelectionList.jsx
**Location:** `src/components/WallAndSelectionList.jsx`

**Purpose:** Unified list displaying both AI walls and manual selections

**Features:**
- Shows AI-detected walls with indices
- Shows manual selections with type icons
- Edit button for AI walls (converts to manual)
- Delete button for manual selections
- Hover preview functionality

**Key Addition:**
```javascript
// Edit button for AI walls
{item.type === 'ai' && onEditAIWall && (
  <button onClick={(e) => {
    e.stopPropagation();
    onEditAIWall(item);
  }}>
    <FiEdit3 className="w-3.5 h-3.5" />
  </button>
)}
```

---

### Backend Endpoints

#### Endpoint 1: Convert AI Wall to Manual Selection
**Route:** `POST /api/ai-wall/convert-to-manual`

**Purpose:** Convert an AI-detected wall into an editable manual selection with polygon points

**Request Body:**
```json
{
  "session_id": "string",    // Session ID from image upload
  "wall_index": 0            // Index of the wall to convert
}
```

**Response:**
```json
{
  "success": true,
  "mask_data": "data:image/png;base64,...",
  "preview_data": "data:image/png;base64,...",
  "polygon_points": [[x1, y1], [x2, y2], ...],
  "selection_info": {
    "type": "converted_ai_wall",
    "area_pixels": 123456,
    "original_wall_index": 0
  }
}
```

**Implementation Details:**
- Uses OpenCV `cv2.findContours()` to detect mask boundary
- Applies Douglas-Peucker algorithm (`cv2.approxPolyDP`) for polygon simplification
- Epsilon = 0.5% of contour perimeter for optimal simplification
- Returns both mask and editable polygon points

**Location in Code:** `backend/app.py` lines 776-888

**Error Handling:**
- 400: Missing or invalid parameters
- 404: Session or wall not found
- 500: Processing errors with detailed stack traces

---

#### Endpoint 2: Get AI Wall Mask
**Route:** `GET /api/ai-wall/mask`

**Purpose:** Retrieve the mask data for a specific AI-detected wall

**Query Parameters:**
```
session_id: string    // Session ID from image upload
wall_index: integer   // Index of the wall
```

**Response:**
```json
{
  "success": true,
  "mask_data": "data:image/png;base64,...",
  "selection_info": {
    "area_pixels": 123456,
    "type": "ai_wall",
    "wall_index": 0
  }
}
```

**Implementation Details:**
- Generates high-quality mask using `processor.get_wall_mask()`
- Uses `improve_quality=True` for better mask edges
- Calculates area in pixels from mask

**Location in Code:** `backend/app.py` lines 891-972

**Error Handling:**
- 400: Missing parameters
- 404: Session or wall not found
- 500: Mask generation failures

---

#### Endpoint 3: Erase from Selection
**Route:** `POST /api/manual-selection/erase`

**Purpose:** Remove areas from an existing mask using eraser stroke paths

**Request Body:**
```json
{
  "mask_data": "data:image/png;base64,...",
  "eraser_paths": [
    [[x1, y1], [x2, y2], ...],
    [[x3, y3], [x4, y4], ...]
  ],
  "eraser_size": 20,
  "image_data": "data:image/png;base64,...",  // Optional for preview
  "preview_color": [255, 0, 0],                // Optional
  "opacity": 0.3                                // Optional
}
```

**Response:**
```json
{
  "success": true,
  "mask_data": "data:image/png;base64,...",
  "preview_data": "data:image/png;base64,...",  // If image_data provided
  "selection_info": {
    "area_pixels": 98765,
    "type": "erased_selection"
  }
}
```

**Implementation Details:**
- Decodes base64 mask data
- Draws eraser paths as black lines on mask (0 value = erased)
- Uses `cv2.LINE_AA` for anti-aliased smooth edges
- Optionally generates preview overlay if image provided
- Recalculates area after erasure

**Location in Code:** `backend/app.py` lines 975-1095

**Error Handling:**
- 400: Missing required fields or invalid data
- 500: Image processing failures

---

### API Client Functions

**Location:** `src/utils/manualSelectionAPI.js`

#### convertAIWallToManual(sessionId, wallIndex)
```javascript
const response = await convertAIWallToManual('session123', 0);
// Returns: { success, mask_data, preview_data, polygon_points, selection_info }
```

#### getAIWallMask(sessionId, wallIndex)
```javascript
const response = await getAIWallMask('session123', 0);
// Returns: { success, mask_data, selection_info }
```

#### eraseFromSelection(maskData, eraserPaths, eraserSize, imageUrl, previewSettings)
```javascript
const response = await eraseFromSelection(
  maskDataUrl,
  [[[10, 20], [30, 40]], [[50, 60], [70, 80]]],
  20,
  imageUrl,
  { color: [255, 0, 0], opacity: 0.3 }
);
// Returns: { success, mask_data, preview_data, selection_info }
```

---

## User Workflows

### Workflow 1: Edit AI-Detected Wall

1. **Upload Image** - User uploads room image
2. **AI Detection** - System detects walls automatically
3. **Select Wall** - User hovers and views AI-detected wall
4. **Click Edit** - User clicks blue edit button on AI wall
5. **Backend Conversion** - System calls `/api/ai-wall/convert-to-manual`
   - AI mask is converted to polygon points
   - New manual selection is created
6. **Switch to Manual Mode** - UI switches to manual drawing interface
7. **Refine Selection** - User can:
   - Add more shapes using drawing tools
   - Erase unwanted areas using erase tool
8. **Apply Texture** - User selects texture and applies to refined selection

---

### Workflow 2: Create Custom Selection from Scratch

1. **Upload Image** - User uploads room image
2. **Switch to Manual Mode** - User clicks "Manual Draw" button
3. **Select Tool** - User selects polygon/freehand/rectangle/circle
4. **Draw First Shape** - User creates initial shape
   - Backend generates mask via appropriate endpoint
5. **Add More Shapes** - User draws additional shapes
   - Each new shape is combined with existing mask
   - Mask overlay shows accumulated selection
6. **Refine with Eraser** - User switches to erase tool
   - Removes unwanted areas
   - Backend processes erasure
7. **Apply Texture** - User applies texture to final selection

---

### Workflow 3: Accumulative Mask Building

1. **Start Manual Selection** - User in manual drawing mode
2. **Draw First Shape** - Creates polygon/freehand/rectangle/circle
   - `ManualDrawingTool` calls backend endpoint
   - Receives mask_data and preview_data
3. **Set currentMask** - First shape becomes currentMask
4. **Draw Second Shape** - User draws another shape
   - `finishSelection()` detects existing `currentMask`
   - New shape sent to backend for mask generation
   - Client-side: `combineMasks()` merges masks using canvas
5. **Repeat** - User continues adding shapes
   - Each shape adds to accumulated mask
   - Mask overlay shows complete selection
6. **Finalize** - User proceeds to texture application

**Key Code:**
```javascript
// In ManualDrawingTool.jsx finishSelection()
if (currentMask) {
  toast.info('Adding to existing mask...');
  const combinedResult = await combineMasks(currentMask, response.mask_data);
  finalMaskData = combinedResult.maskUrl;
  finalArea = combinedResult.area;
}
```

---

## Technical Implementation Details

### Image Processing Pipeline

#### AI Wall to Manual Conversion
```python
# In backend/app.py
def convert_ai_wall_to_manual():
    # 1. Load session and image
    session = sessions.get(session_id)
    image_rgb = cv2.imread(image_path)

    # 2. Generate high-quality mask
    mask = processor.get_wall_mask(wall_index, image_rgb, session.boxes, improve_quality=True)

    # 3. Find contours
    contours, _ = cv2.findContours(mask.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    largest_contour = max(contours, key=cv2.contourArea)

    # 4. Simplify to polygon (Douglas-Peucker)
    epsilon = 0.005 * cv2.arcLength(largest_contour, True)
    approx_polygon = cv2.approxPolyDP(largest_contour, epsilon, True)

    # 5. Extract points
    polygon_points = [[int(point[0][0]), int(point[0][1])] for point in approx_polygon]

    # 6. Generate preview overlay
    preview_overlay = processor.create_preview_overlay(image_rgb, mask)

    # 7. Return mask, preview, and polygon points
    return {
        'mask_data': base64_mask,
        'preview_data': base64_preview,
        'polygon_points': polygon_points
    }
```

#### Eraser Processing
```python
# In backend/app.py
def erase_from_selection():
    # 1. Decode mask from base64
    mask = decode_image_from_request(mask_data)

    # 2. Copy mask for editing
    erased_mask = mask.copy()

    # 3. Apply each eraser path
    for path in eraser_paths:
        points = np.array(path, dtype=np.int32)
        # Draw path as black line (erases)
        for i in range(len(points) - 1):
            cv2.line(erased_mask,
                    tuple(points[i]),
                    tuple(points[i + 1]),
                    0,  # Black = erase
                    thickness=int(eraser_size),
                    lineType=cv2.LINE_AA)

    # 4. Calculate new area
    area = np.sum(erased_mask > 0)

    # 5. Optionally generate preview
    if image_data:
        preview = processor.create_preview_overlay(image, erased_mask)

    # 6. Return updated mask
    return {
        'mask_data': base64_mask,
        'preview_data': base64_preview,
        'area_pixels': area
    }
```

---

### State Management

#### App.js State Variables
```javascript
const [selectionMode, setSelectionMode] = useState('ai');  // 'ai' or 'manual'
const [manualSelections, setManualSelections] = useState([]);
const [showManualSelection, setShowManualSelection] = useState(false);
const [selectedItem, setSelectedItem] = useState(null);
const [allMasks, setAllMasks] = useState({});  // Both AI and manual masks
```

#### Selection Object Structure
```javascript
{
  id: 1234567890,                    // Timestamp or unique ID
  type: 'polygon',                   // Tool type or 'converted_ai_wall'
  points: [[x1, y1], [x2, y2], ...], // Drawing points
  maskData: 'data:image/...',        // Base64 mask
  previewData: 'data:image/...',     // Base64 preview overlay
  selectionInfo: {
    area_pixels: 123456,
    type: 'polygon',
    original_wall_index: 0  // If converted from AI wall
  },
  originalWallIndex: 0  // If converted from AI wall
}
```

---

## Error Handling

### Frontend Error Handling
```javascript
try {
  const response = await convertAIWallToManual(filename, item.index);

  if (!response.success) {
    throw new Error(response.error || 'Conversion failed');
  }

  // Process response...

} catch (error) {
  console.error('Error editing AI wall:', error);
  toast.error(`Failed to convert AI wall: ${error.message || 'Please try again'}`);
}
```

### Backend Error Handling
```python
try:
    # Validate input
    if not session_id or wall_index is None:
        return jsonify({'success': False, 'error': 'Missing required parameters'}), 400

    # Check session exists
    if session_id not in sessions:
        return jsonify({'success': False, 'error': 'Session not found'}), 404

    # Process request...

except Exception as e:
    logger.error(f"Error in convert_ai_wall_to_manual: {str(e)}")
    logger.error(traceback.format_exc())
    return jsonify({'success': False, 'error': str(e)}), 500
```

---

## Performance Considerations

### Image Processing Optimization
- **High-quality masks**: Uses `improve_quality=True` for better edge detection
- **Polygon simplification**: Douglas-Peucker reduces point count by ~95%
- **Anti-aliasing**: Smooth eraser edges with `cv2.LINE_AA`
- **Efficient contour detection**: `cv2.RETR_EXTERNAL` for outer boundaries only

### Frontend Optimization
- **Canvas compositing**: Uses `globalCompositeOperation` for fast mask combining
- **Lazy loading**: Mask overlay only rendered when `showMask=true`
- **Debounced rendering**: Canvas redraws throttled during mouse movement
- **Memory management**: Blob URLs properly released with `URL.revokeObjectURL()`

---

## Testing Recommendations

### Unit Tests
```javascript
// Test mask combination
describe('combineMasks', () => {
  it('should combine two masks additively', async () => {
    const result = await combineMasks(maskUrl1, maskUrl2);
    expect(result.area).toBeGreaterThan(0);
    expect(result.maskUrl).toMatch(/^data:image/);
  });
});

// Test AI wall conversion
describe('convertAIWallToManual', () => {
  it('should convert AI wall to polygon points', async () => {
    const result = await convertAIWallToManual('session123', 0);
    expect(result.success).toBe(true);
    expect(result.polygon_points.length).toBeGreaterThan(2);
  });
});
```

### Integration Tests
1. **Full edit workflow**: Upload → Detect → Edit AI wall → Refine → Apply texture
2. **Accumulative drawing**: Create multiple shapes, verify combination
3. **Eraser functionality**: Draw selection → Erase areas → Verify area reduction
4. **Error recovery**: Test with invalid sessions, malformed data

---

## Deployment Notes

### Environment Variables
```bash
API_BASE_URL=http://194.34.247.71:5000  # Backend API URL
```

### Dependencies
**Backend:**
- OpenCV (`cv2`) - Image processing
- NumPy - Array operations
- Flask - Web framework
- Pillow (PIL) - Image encoding

**Frontend:**
- React - UI framework
- Axios - HTTP client
- Framer Motion - Animations
- React Toastify - Notifications
- React Icons - UI icons

### CORS Configuration
```python
# In backend/app.py
from flask_cors import CORS
CORS(app, resources={r"/*": {"origins": "*"}})
```

---

## Future Enhancements

### Potential Improvements
1. **Undo/Redo** - History stack for drawing operations
2. **Layer Management** - Separate layers for complex selections
3. **Magic Wand Tool** - Select similar colors/regions automatically
4. **Zoom and Pan** - Better precision for detailed work
5. **Keyboard Shortcuts** - Faster tool switching
6. **Export Masks** - Save masks as separate files
7. **Batch Processing** - Edit multiple walls simultaneously
8. **AI-Assisted Refinement** - Suggest improvements to manual selections

### Code Optimization
1. **Backend mask combining** - Add `/api/manual-selection/combine-masks` endpoint
2. **WebSocket support** - Real-time collaborative editing
3. **Caching** - Cache converted AI walls to avoid reprocessing
4. **Compression** - Compress base64 images for faster transfer

---

## Support and Troubleshooting

### Common Issues

**Issue:** Eraser not working
- **Solution:** Ensure `currentSelection.maskData` exists and is valid base64

**Issue:** Shapes not combining
- **Solution:** Verify `currentMask` prop is passed to `ManualDrawingTool`

**Issue:** Backend errors on conversion
- **Solution:** Check session is still active, image file exists, wall_index is valid

**Issue:** Texture not applying to manual selection
- **Solution:** Ensure selection has valid `maskData` and dimensions are provided

### Debug Mode
Enable detailed logging:
```javascript
// In App.js
console.log('Current selection:', selectedItem);
console.log('Manual selections:', manualSelections);
console.log('All masks:', allMasks);
```

```python
# In app.py
import logging
logging.basicConfig(level=logging.DEBUG)
```

---

## Changelog

### Version 1.0 (Current)
- ✅ AI wall to manual conversion
- ✅ Accumulative mask drawing
- ✅ Separate eraser tool
- ✅ Backend endpoints for all operations
- ✅ Professional UI with mask overlay
- ✅ Full error handling and validation

---

## Contact

For questions or issues, please contact the development team or create an issue in the project repository.
