# Quick Reference Guide - Manual Wall Editing

## Backend API Endpoints

### 1. Convert AI Wall to Manual
```bash
POST /api/ai-wall/convert-to-manual
Content-Type: application/json

{
  "session_id": "your_session_id",
  "wall_index": 0
}
```

**Returns:** `{ success, mask_data, preview_data, polygon_points, selection_info }`

---

### 2. Get AI Wall Mask
```bash
GET /api/ai-wall/mask?session_id=your_session_id&wall_index=0
```

**Returns:** `{ success, mask_data, selection_info }`

---

### 3. Erase from Selection
```bash
POST /api/manual-selection/erase
Content-Type: application/json

{
  "mask_data": "data:image/png;base64,...",
  "eraser_paths": [[[x1, y1], [x2, y2]], ...],
  "eraser_size": 20,
  "image_data": "data:image/png;base64,...",  // optional
  "preview_color": [255, 0, 0],               // optional
  "opacity": 0.3                               // optional
}
```

**Returns:** `{ success, mask_data, preview_data, selection_info }`

---

## Frontend Components

### ManualDrawingTool.jsx
```javascript
<ManualDrawingTool
  image={imageUrl}
  onSelectionCreated={(selection) => {...}}
  onEraseApplied={(selection) => {...}}
  editingSelection={existingSelection}
  currentMask={currentMaskUrl}
  isVisible={true}
/>
```

**Features:**
- 4 drawing tools: Polygon, Freehand, Rectangle, Circle
- Accumulative drawing (shapes combine)
- Mask overlay visualization
- Adjustable mask opacity

---

### EraseToolPanel.jsx
```javascript
<EraseToolPanel
  image={imageUrl}
  currentSelection={selection}
  onEraseApplied={(updatedSelection) => {...}}
  isVisible={true}
/>
```

**Features:**
- Adjustable eraser size (5-100px)
- Real-time stroke visualization
- Backend-powered erasing
- Apply/Clear controls

---

## API Client Functions

### Convert AI Wall
```javascript
import { convertAIWallToManual } from './utils/manualSelectionAPI';

const result = await convertAIWallToManual(sessionId, wallIndex);
// { success, mask_data, preview_data, polygon_points, selection_info }
```

### Get AI Wall Mask
```javascript
import { getAIWallMask } from './utils/manualSelectionAPI';

const result = await getAIWallMask(sessionId, wallIndex);
// { success, mask_data, selection_info }
```

### Erase from Selection
```javascript
import { eraseFromSelection } from './utils/manualSelectionAPI';

const result = await eraseFromSelection(
  maskData,
  eraserPaths,
  eraserSize,
  imageUrl,
  { color: [255, 0, 0], opacity: 0.3 }
);
// { success, mask_data, preview_data, selection_info }
```

---

## Code Locations

### Backend Files
- **app.py** - Lines 776-1095
  - `/api/ai-wall/convert-to-manual` (776-888)
  - `/api/ai-wall/mask` (891-972)
  - `/api/manual-selection/erase` (975-1095)

### Frontend Files
- **App.js** - Main state management
  - `handleEditAIWall()` (291-351) - Converts AI wall to manual
  - `handleManualSelectionCreated()` (222-253) - Handles new/updated selections
  - `handleEraseApplied()` (271-288) - Handles eraser updates

- **ManualDrawingTool.jsx** - Drawing interface
  - Full component (529 lines)
  - `finishSelection()` (235-325) - Creates selections and combines masks

- **EraseToolPanel.jsx** - Eraser tool
  - Full component (300+ lines)
  - `applyErase()` (132-183) - Applies eraser to mask

- **WallAndSelectionList.jsx** - Wall/selection list
  - Edit button for AI walls (blue icon)
  - Delete button for manual selections

- **manualSelectionAPI.js** - API client
  - `convertAIWallToManual()` (105-116)
  - `getAIWallMask()` (119-132)
  - `eraseFromSelection()` (135-157)

---

## User Workflows

### Edit AI Wall
1. Upload image → AI detects walls
2. Click blue edit icon on AI wall
3. System converts to editable polygon
4. User refines with drawing/eraser tools
5. Apply texture

### Create Custom Selection
1. Upload image
2. Click "Manual Draw" button
3. Select tool (polygon/freehand/rectangle/circle)
4. Draw shapes (accumulative)
5. Refine with eraser
6. Apply texture

### Accumulative Drawing
1. Draw first shape → Creates mask
2. Draw second shape → Adds to mask
3. Repeat as needed
4. Mask overlay shows complete selection

---

## Key Features

### Accumulative Mask Building
- Each new shape adds to existing mask
- Mask overlay shows current selection
- Client-side combining via canvas API
- Real-time area calculation

### Backend Integration
- All major operations use backend endpoints
- Professional error handling
- Detailed logging for debugging
- Base64 image encoding for transport

### UI/UX Improvements
- Separate erase tool (not mixed with drawing)
- Mask visibility toggle
- Adjustable mask opacity
- Real-time stroke visualization
- Professional status indicators

---

## Configuration

### API Base URL
```javascript
// In App.js and manualSelectionAPI.js
const API_BASE = 'http://194.34.247.71:5000';
```

### Default Settings
```javascript
// Mask overlay
maskOpacity: 0.5        // 50% opacity

// Eraser
eraserSize: 20          // 20px default
eraserSizeRange: 5-100  // Min-max range

// Preview
previewColor: [0, 255, 0]  // Green overlay
previewOpacity: 0.3         // 30% opacity

// Freehand
lineThickness: 10       // 10px stroke width

// Polygon simplification
epsilon: 0.005          // 0.5% of perimeter
```

---

## Error Messages

### Frontend Errors
- "No eraser strokes to apply" - No strokes drawn
- "No selection to erase from" - Missing currentSelection
- "Failed to convert AI wall" - Backend conversion failed
- "Failed to apply eraser" - Backend erase failed

### Backend Errors
- 400: Missing required parameters
- 404: Session or wall not found
- 500: Processing errors

---

## Performance Tips

1. **Use polygon simplification** - Reduces points by ~95%
2. **Enable quality improvement** - Better mask edges
3. **Batch operations** - Combine multiple shapes before texture
4. **Clear unused masks** - Free memory with URL.revokeObjectURL()

---

## Debugging

### Enable Console Logs
```javascript
// In App.js
console.log('Selection:', selectedItem);
console.log('Masks:', allMasks);
console.log('Manual selections:', manualSelections);
```

### Check Backend Logs
```python
# In app.py
logger.debug(f"Converting wall {wall_index}")
logger.error(f"Error: {str(e)}")
logger.error(traceback.format_exc())
```

### Network Tab
- Check request payloads
- Verify response status codes
- Inspect base64 data sizes

---

## Common Patterns

### Create Selection
```javascript
const selection = {
  id: Date.now(),
  type: 'polygon',
  points: [[x1, y1], [x2, y2]],
  maskData: 'data:image/...',
  previewData: 'data:image/...',
  selectionInfo: {
    area_pixels: 123456,
    type: 'polygon'
  }
};
```

### Update Selection
```javascript
const updated = {
  ...existingSelection,
  maskData: newMaskData,
  previewData: newPreviewData,
  selectionInfo: {
    ...existingSelection.selectionInfo,
    area_pixels: newArea
  }
};
```

### Handle Backend Response
```javascript
const response = await apiFunction(...args);

if (!response.success) {
  throw new Error(response.error || 'Operation failed');
}

// Use response.mask_data, response.preview_data, etc.
```

---

## Dependencies

### Backend
```python
opencv-python==4.x
numpy
flask
flask-cors
pillow
```

### Frontend
```json
{
  "react": "^18.x",
  "axios": "^1.x",
  "framer-motion": "^10.x",
  "react-toastify": "^9.x",
  "react-icons": "^4.x"
}
```

---

## File Sizes

### Typical Base64 Image Sizes
- 1920x1080 PNG mask: ~500KB base64
- 1920x1080 JPEG preview: ~200KB base64
- Eraser paths (100 points): ~2KB JSON

### Optimization
- Use JPEG for previews (smaller)
- Use PNG for masks (lossless)
- Compress eraser paths (simplify)

---

## Security Considerations

1. **Session validation** - All endpoints check session exists
2. **Input validation** - Parameters validated before processing
3. **Error sanitization** - Stack traces not exposed in production
4. **CORS policy** - Configure allowed origins
5. **File size limits** - Set maximum upload sizes

---

## Testing Checklist

- [ ] Upload image and detect walls
- [ ] Click edit on AI wall - converts to manual
- [ ] Draw polygon - creates selection
- [ ] Draw second shape - combines with first
- [ ] Erase from selection - updates mask
- [ ] Apply texture to manual selection - works correctly
- [ ] Delete manual selection - removes from list
- [ ] Switch between AI and manual modes - UI updates
- [ ] Error handling - graceful degradation
- [ ] Mobile responsiveness - touch events work

---

## Version Info

**Current Version:** 1.0
**Last Updated:** 2025-10-23
**Backend Endpoints Added:** 3
**Frontend Components Modified:** 4
**Lines of Code Changed:** ~500+

---

## Quick Links

- Full Documentation: `MANUAL_EDITING_FEATURES.md`
- Backend Code: `backend/app.py` (lines 776-1095)
- Frontend Main: `src/App.js`
- Drawing Tool: `src/components/ManualDrawingTool.jsx`
- Eraser Tool: `src/components/EraseToolPanel.jsx`
- API Client: `src/utils/manualSelectionAPI.js`
