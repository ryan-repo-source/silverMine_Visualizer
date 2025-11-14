/**
 * Client-Side Mask Processing Utility
 * Handles all mask manipulation without backend calls
 */

/**
 * Load image from URL to Canvas
 */
export const loadImageToCanvas = (imageUrl) => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      resolve({ canvas, ctx, img });
    };
    img.onerror = reject;
    img.src = imageUrl;
  });
};

/**
 * Erase from mask using eraser paths (for freehand strokes)
 */
export const eraseFromMask = async (maskUrl, eraserPaths, eraserSize) => {
  try {
    // Load mask to canvas
    const { canvas, ctx } = await loadImageToCanvas(maskUrl);

    // Set composite operation to erase
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = eraserSize;

    // Draw eraser paths (this will erase from the mask)
    eraserPaths.forEach(path => {
      if (path.length > 1) {
        ctx.beginPath();
        ctx.moveTo(path[0][0], path[0][1]);
        path.forEach(([x, y]) => {
          ctx.lineTo(x, y);
        });
        ctx.stroke();
      }
    });

    // Convert canvas back to blob URL
    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        const url = URL.createObjectURL(blob);
        resolve({
          maskUrl: url,
          canvas,
          area: calculateMaskArea(canvas)
        });
      });
    });
  } catch (error) {
    console.error('Error erasing from mask:', error);
    throw error;
  }
};

/**
 * Erase polygon area from mask (filled polygon, not just outline)
 */
export const erasePolygonFromMask = async (maskUrl, polygonPoints) => {
  try {
    // Load mask to canvas
    const { canvas, ctx } = await loadImageToCanvas(maskUrl);

    // Set composite operation to erase (removes pixels)
    ctx.globalCompositeOperation = 'destination-out';

    // Draw filled polygon to erase the area
    if (polygonPoints.length >= 3) {
      ctx.beginPath();
      ctx.moveTo(polygonPoints[0][0], polygonPoints[0][1]);
      polygonPoints.forEach(([x, y]) => {
        ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fill();  // Fill the polygon to erase the entire area
    }

    // Convert canvas back to blob URL
    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        const url = URL.createObjectURL(blob);
        resolve({
          maskUrl: url,
          canvas,
          area: calculateMaskArea(canvas)
        });
      });
    });
  } catch (error) {
    console.error('Error erasing polygon from mask:', error);
    throw error;
  }
};

/**
 * Calculate mask area (count non-transparent pixels)
 */
const calculateMaskArea = (canvas) => {
  const ctx = canvas.getContext('2d');
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  let count = 0;
  // Count non-transparent pixels (alpha > 0)
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] > 0) count++;
  }

  return count;
};

/**
 * Convert AI mask to polygon points
 */
export const convertMaskToPolygon = async (maskUrl, simplificationFactor = 5) => {
  try {
    const { canvas, ctx } = await loadImageToCanvas(maskUrl);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

    // Find contour points (edge detection)
    const contourPoints = findContourPoints(imageData);

    // Simplify the contour
    const simplifiedPoints = simplifyPolygon(contourPoints, simplificationFactor);

    return {
      points: simplifiedPoints,
      area: calculateMaskArea(canvas)
    };
  } catch (error) {
    console.error('Error converting mask to polygon:', error);
    throw error;
  }
};

/**
 * Find contour points from image data
 */
const findContourPoints = (imageData) => {
  const width = imageData.width;
  const height = imageData.height;
  const data = imageData.data;
  const points = [];

  // Create a binary mask
  const binary = new Uint8Array(width * height);
  for (let i = 0; i < data.length; i += 4) {
    const idx = i / 4;
    binary[idx] = data[i + 3] > 128 ? 1 : 0; // Check alpha channel
  }

  // Find edges using simple edge detection
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;

      if (binary[idx] === 1) {
        // Check if this is an edge pixel (has at least one non-mask neighbor)
        const isEdge =
          binary[idx - 1] === 0 || // left
          binary[idx + 1] === 0 || // right
          binary[idx - width] === 0 || // top
          binary[idx + width] === 0; // bottom

        if (isEdge) {
          points.push([x, y]);
        }
      }
    }
  }

  // Sort points to form a proper contour (clockwise from top-left)
  if (points.length > 0) {
    return orderContourPoints(points);
  }

  return points;
};

/**
 * Order contour points in a clockwise direction
 */
const orderContourPoints = (points) => {
  if (points.length === 0) return points;

  // Find centroid
  const centroid = points.reduce((acc, p) => {
    acc[0] += p[0];
    acc[1] += p[1];
    return acc;
  }, [0, 0]).map(v => v / points.length);

  // Sort by angle from centroid
  return points.sort((a, b) => {
    const angleA = Math.atan2(a[1] - centroid[1], a[0] - centroid[0]);
    const angleB = Math.atan2(b[1] - centroid[1], b[0] - centroid[0]);
    return angleA - angleB;
  });
};

/**
 * Simplify polygon using Douglas-Peucker algorithm
 */
const simplifyPolygon = (points, tolerance) => {
  if (points.length <= 2) return points;

  // Find the point with maximum distance
  let maxDist = 0;
  let maxIndex = 0;

  const first = points[0];
  const last = points[points.length - 1];

  for (let i = 1; i < points.length - 1; i++) {
    const dist = perpendicularDistance(points[i], first, last);
    if (dist > maxDist) {
      maxDist = dist;
      maxIndex = i;
    }
  }

  // If max distance is greater than tolerance, recursively simplify
  if (maxDist > tolerance) {
    const left = simplifyPolygon(points.slice(0, maxIndex + 1), tolerance);
    const right = simplifyPolygon(points.slice(maxIndex), tolerance);

    // Combine results
    return left.slice(0, -1).concat(right);
  } else {
    return [first, last];
  }
};

/**
 * Calculate perpendicular distance from point to line
 */
const perpendicularDistance = (point, lineStart, lineEnd) => {
  const [px, py] = point;
  const [x1, y1] = lineStart;
  const [x2, y2] = lineEnd;

  const dx = x2 - x1;
  const dy = y2 - y1;

  const norm = Math.sqrt(dx * dx + dy * dy);
  if (norm === 0) return Math.sqrt((px - x1) ** 2 + (py - y1) ** 2);

  return Math.abs(dy * px - dx * py + x2 * y1 - y2 * x1) / norm;
};

/**
 * Create a preview overlay for a mask
 */
export const createMaskPreview = async (imageUrl, maskUrl, color = [0, 255, 0], opacity = 0.3) => {
  try {
    const { canvas: imgCanvas, ctx: imgCtx } = await loadImageToCanvas(imageUrl);
    const { canvas: maskCanvas } = await loadImageToCanvas(maskUrl);

    const width = imgCanvas.width;
    const height = imgCanvas.height;

    // Get image data
    const imgData = imgCtx.getImageData(0, 0, width, height);
    const maskCtx = maskCanvas.getContext('2d');
    const maskData = maskCtx.getImageData(0, 0, width, height);

    // Overlay colored mask on image
    for (let i = 0; i < imgData.data.length; i += 4) {
      const maskAlpha = maskData.data[i + 3];

      if (maskAlpha > 0) {
        // Blend the color
        const alpha = (maskAlpha / 255) * opacity;
        imgData.data[i] = imgData.data[i] * (1 - alpha) + color[0] * alpha;
        imgData.data[i + 1] = imgData.data[i + 1] * (1 - alpha) + color[1] * alpha;
        imgData.data[i + 2] = imgData.data[i + 2] * (1 - alpha) + color[2] * alpha;
      }
    }

    // Put the blended data back
    imgCtx.putImageData(imgData, 0, 0);

    return new Promise((resolve) => {
      imgCanvas.toBlob((blob) => {
        resolve(URL.createObjectURL(blob));
      });
    });
  } catch (error) {
    console.error('Error creating mask preview:', error);
    throw error;
  }
};

/**
 * Combine two masks - add new mask to existing mask
 */
export const combineMasks = async (existingMaskUrl, newMaskUrl) => {
  try {
    // Load both masks
    const { canvas: canvas1, ctx: ctx1 } = await loadImageToCanvas(existingMaskUrl);
    const { canvas: canvas2 } = await loadImageToCanvas(newMaskUrl);

    // Draw the new mask on top of the existing one using 'lighter' blend mode
    ctx1.globalCompositeOperation = 'lighter';
    ctx1.drawImage(canvas2, 0, 0);

    // Convert to blob URL
    return new Promise((resolve) => {
      canvas1.toBlob((blob) => {
        const url = URL.createObjectURL(blob);
        resolve({
          maskUrl: url,
          area: calculateMaskArea(canvas1)
        });
      });
    });
  } catch (error) {
    console.error('Error combining masks:', error);
    throw error;
  }
};

/**
 * Create an empty mask canvas
 */
export const createEmptyMask = (width, height) => {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    // Fill with transparent
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);

    canvas.toBlob((blob) => {
      resolve(URL.createObjectURL(blob));
    });
  });
};
