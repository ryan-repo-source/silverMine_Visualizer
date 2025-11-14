# Manual Selection Feature

## Overview
The Manual Selection feature allows users to draw custom shapes on images to create precise masks for texture application, providing an alternative to AI-detected wall boundaries.

## Features Implemented

### 1. Selection Tools
- **Polygon Tool**: Click to add points, creating precise polygon shapes
- **Freehand Tool**: Click and drag to draw organic, curved selections
- **Rectangle Tool**: Click and drag to create rectangular selections
- **Circle Tool**: Click center point, drag to set radius

### 2. User Interface
- Tool selection buttons with visual feedback
- Real-time preview with customizable overlay color and opacity
- Selection list showing all created selections with area calculations
- Tool-specific settings (line thickness, auto-close, quality improvement)

### 3. Selection Management
- Multiple selections support
- Individual selection deletion
- Clear all selections option
- Real-time area calculation for each selection

### 4. Integration
- Seamless integration with existing AI wall detection workflow
- Mode switching between AI detection and manual selection
- Texture application support for manual selections

## Usage Flow

### Basic Workflow
1. Upload an image
2. AI detects walls automatically
3. Select a wall and choose dimensions
4. Switch to "Manual Draw" mode (optional)
5. Use selection tools to draw custom areas
6. Proceed to texture selection
7. Apply texture to selected areas

### Selection Tools Usage

#### Polygon Tool
- Click to start polygon
- Click to add each point
- Double-click or click "Complete Polygon" to finish
- Minimum 3 points required

#### Freehand Tool
- Click and hold to start drawing
- Drag mouse to draw path
- Release mouse to finish
- Auto-close option available in settings

#### Rectangle Tool
- Click to set first corner
- Drag to size rectangle
- Release to complete

#### Circle Tool
- Click to set center point
- Drag to set radius
- Release to complete

## Technical Implementation

### Components
- `ManualSelectionTool.jsx`: Main selection interface
- `ManualSelectionDemo.jsx`: Help/tutorial component
- `manualSelectionAPI.js`: API utilities for backend communication

### Key Features
- HTML5 Canvas for drawing interface
- Real-time coordinate conversion between display and image coordinates
- Responsive design with zoom and pan support
- Custom cursor styles for different tools
- Smooth animations and visual feedback

### API Integration
The component is designed to work with backend endpoints:
- `/api/manual-selection/polygon`
- `/api/manual-selection/freehand`
- `/api/manual-selection/rectangle`
- `/api/manual-selection/circle`
- `/api/manual-selection/apply-texture`

## Customization Options

### Preview Settings
- Overlay color picker
- Opacity slider (0-100%)
- Show/hide preview toggle

### Tool Settings
- Line thickness for freehand tool (5-30px)
- Auto-close option for freehand selections
- Quality improvement toggle

## Browser Support
- Modern browsers with HTML5 Canvas support
- Touch device optimization
- High-DPI display support

## Performance Considerations
- Efficient canvas rendering
- Debounced API calls
- Progressive loading for large images
- Optimized coordinate calculations

## Accessibility
- Keyboard navigation support
- Screen reader compatibility
- High contrast mode support
- Responsive design for different screen sizes

## Future Enhancements
- Undo/redo functionality
- Selection editing (move, resize points)
- Import/export selection data
- Advanced selection operations (union, subtract, intersect)
- Batch texture application
- Selection templates/presets