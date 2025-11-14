# work.py
import cv2
import numpy as np
import torch
import gc
import logging
import os
from typing import Optional, Tuple, List, Dict
from ultralytics import YOLO
from segment_anything import sam_model_registry, SamPredictor
from scipy.ndimage import binary_fill_holes, binary_erosion, binary_dilation
from sklearn.cluster import KMeans
import pickle
import hashlib
from enum import Enum
import random

logger = logging.getLogger(__name__)

class BlendMode(Enum):
    REPLACE = 'replace'
    MULTIPLY = 'multiply'
    OVERLAY = 'overlay'
    COLOR = 'color'
    SOFT_LIGHT = 'soft_light'

class WallProcessor:
    def __init__(self, yolo_path: str, sam_path: str, device: Optional[str] = None, cache_size: int = 100):
        """
        Initialize WallProcessor with CPU optimizations and caching
        
        Args:
            yolo_path: Path to YOLO model
            sam_path: Path to SAM model
            device: Device to use ('cpu' or 'cuda')
            cache_size: Maximum number of embeddings to cache
        """
        self.device = device or ("cuda" if torch.cuda.is_available() else "cpu")
        self.cache_size = cache_size
        
        # Initialize models with CPU optimizations
        self._init_models(yolo_path, sam_path)
        
        # Caching system
        self.embedding_cache: Dict[str, Dict] = {}
        self.mask_cache: Dict[str, np.ndarray] = {}
        self.cache_order: List[str] = []
        
        # State management for undo/redo
        self.state_history: Dict[str, List[Dict]] = {}
        
        logger.info(f"WallProcessor initialized on {self.device}")

    def _init_models(self, yolo_path: str, sam_path: str):
        """Initialize models with memory optimization"""
        try:
            # Load YOLO with CPU optimizations
            self.yolo = YOLO(yolo_path)
            if self.device == "cpu":
                torch.set_num_threads(4)  # Adjust based on your CPU cores
                
            # Load SAM model
            self.sam = sam_model_registry["vit_h"](checkpoint=sam_path)
            self.sam.to(self.device)
            self.sam.eval()
            
            self.predictor = SamPredictor(self.sam)
            
            if hasattr(self.sam, 'use_checkpoint'):
                self.sam.use_checkpoint = True
                
        except Exception as e:
            logger.error(f"Failed to initialize models: {e}")
            raise

    def _get_image_hash(self, image_rgb: np.ndarray) -> str:
        """Generate hash for image to use as cache key"""
        return hashlib.md5(image_rgb.tobytes()).hexdigest()

    def _manage_cache(self, key: str):
        """Manage cache size by removing oldest entries"""
        if len(self.cache_order) >= self.cache_size:
            oldest_key = self.cache_order.pop(0)
            self.embedding_cache.pop(oldest_key, None)
            self.mask_cache.pop(oldest_key, None)
        
        if key not in self.cache_order:
            self.cache_order.append(key)

    def detect_walls(self, image_path: str) -> Tuple[np.ndarray, np.ndarray]:
        """
        Detect walls in image with improved error handling
        
        Args:
            image_path: Path to input image
            
        Returns:
            Tuple of (image_rgb, boxes)
        """
        try:
            image_bgr = cv2.imread(image_path)
            if image_bgr is None:
                raise FileNotFoundError(f"Failed to load image at {image_path}")
            
            image_rgb = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2RGB)
            
            if image_rgb.shape[0] < 100 or image_rgb.shape[1] < 100:
                raise ValueError("Image too small for processing (minimum 100x100)")
            
            img_hash = self._get_image_hash(image_rgb)
            
            if img_hash not in self.embedding_cache:
                logger.info("Computing SAM embeddings...")
                with torch.no_grad():
                    self.predictor.set_image(image_rgb)
                    self.embedding_cache[img_hash] = {
                        'features': self.predictor.features,
                        'original_size': self.predictor.original_size,
                        'input_size': self.predictor.input_size
                    }
                self._manage_cache(img_hash)
                
                if self.device == "cpu":
                    gc.collect()
            else:
                logger.info("Using cached SAM embeddings")
                cached_data = self.embedding_cache[img_hash]
                self.predictor.features = cached_data['features']
                self.predictor.original_size = cached_data['original_size']
                self.predictor.input_size = cached_data['input_size']
                self.predictor.is_image_set = True

            with torch.no_grad():
                results = self.yolo.predict(
                    image_path, 
                    conf=0.4, 
                    save=False,
                    verbose=False,
                    device=self.device
                )[0]
            
            if len(results.boxes) == 0:
                logger.warning("No walls detected in image")
                return image_rgb, np.array([])
            
            boxes = results.boxes.xyxy.cpu().numpy()
            
            min_area = 1000
            valid_boxes = []
            for box in boxes:
                width = box[2] - box[0]
                height = box[3] - box[1]
                if width * height > min_area:
                    valid_boxes.append(box)
            
            boxes = np.array(valid_boxes) if valid_boxes else np.array([])
            
            logger.info(f"Detected {len(boxes)} valid walls")
            return image_rgb, boxes
            
        except Exception as e:
            logger.error(f"Error in wall detection: {e}")
            raise

    def get_wall_mask(self, box_index: int, image_rgb: np.ndarray, boxes: np.ndarray, 
                      improve_quality: bool = True) -> np.ndarray:
        """
        Generate improved wall mask with quality enhancements
        
        Args:
            box_index: Index of the wall box
            image_rgb: RGB image array
            boxes: Array of bounding boxes
            improve_quality: Whether to apply mask improvements
            
        Returns:
            Binary mask (0-255)
        """
        try:
            if box_index >= len(boxes):
                raise IndexError(f"Box index {box_index} out of range (0-{len(boxes)-1})")
            
            img_hash = self._get_image_hash(image_rgb)
            cache_key = f"{img_hash}_{box_index}"
            
            if cache_key in self.mask_cache:
                logger.info(f"Using cached mask for wall {box_index}")
                return self.mask_cache[cache_key]
            
            input_box = np.array(boxes[box_index]).astype(np.int32)
            
            with torch.no_grad():
                masks, scores, _ = self.predictor.predict(
                    box=input_box, 
                    multimask_output=True
                )
            
            best_mask_idx = 0
            best_score = float(scores[0])
            
            for i, (mask, score) in enumerate(zip(masks, scores)):
                box_area = (input_box[2] - input_box[0]) * (input_box[3] - input_box[1])
                mask_area = np.sum(mask)
                coverage_ratio = mask_area / max(1.0, box_area)
                
                combined_score = float(score) * min(coverage_ratio, 1.0)
                if combined_score > best_score:
                    best_score = combined_score
                    best_mask_idx = i
            
            mask = masks[best_mask_idx].astype(np.uint8)
            
            if improve_quality:
                mask = self._improve_mask_quality(mask, input_box)
            
            final_mask = mask * 255
            
            self.mask_cache[cache_key] = final_mask
            self._manage_cache(cache_key)
            
            logger.info(f"Generated mask for wall {box_index} with score {best_score:.3f}")
            return final_mask
            
        except Exception as e:
            logger.error(f"Error generating mask for wall {box_index}: {e}")
            raise

    def _improve_mask_quality(self, mask: np.ndarray, box: np.ndarray) -> np.ndarray:
        """Apply morphological operations to improve mask quality"""
        try:
            mask_filled = binary_fill_holes(mask).astype(np.uint8)
            
            kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
            mask_closed = cv2.morphologyEx(mask_filled, cv2.MORPH_CLOSE, kernel)
            
            mask_smooth = binary_erosion(mask_closed, iterations=1)
            mask_smooth = binary_dilation(mask_smooth, iterations=2)
            
            refined_mask = np.zeros_like(mask)
            x1, y1, x2, y2 = box.astype(int)
            refined_mask[y1:y2, x1:x2] = mask_smooth[y1:y2, x1:x2]
            
            return refined_mask.astype(np.uint8)
            
        except Exception as e:
            logger.warning(f"Failed to improve mask quality: {e}")
            return mask

    def _estimate_wall_depth(self, mask: np.ndarray, image_shape: Tuple[int, int]) -> float:
        """Estimate wall depth based on position and size in image"""
        mask_coords = np.where(mask > 0)
        if len(mask_coords[0]) == 0:
            return 1.0
        
        # Calculate wall position and size metrics
        y_center = np.mean(mask_coords[0]) / image_shape[0]  # Vertical center (0=top, 1=bottom)
        wall_area = np.sum(mask > 0)
        image_area = image_shape[0] * image_shape[1]
        area_ratio = wall_area / max(1.0, image_area)
        
        # Walls higher in image (lower y_center) appear farther
        # Smaller walls appear farther
        depth_factor = (1 - y_center * 0.3) * (1 - area_ratio * 2)
        return max(0.5, min(2.0, depth_factor))  # Clamp between 0.5x and 2x

    def _get_texture_brick_size(self, texture_name: str) -> Tuple[float, float]:
        """Get brick dimensions for specific textures (length, height in inches)"""
        texture_sizes = {
            't1.png': (12, 2.5),   # white/grey uniform cut
            't2.png': (9, 4),      # mixed grey/beige natural cut  
            't3.png': (14, 5),     # dark grey heavy relief
            't4.png': (8, 3.5),    # multi-color mix
            't5.png': (10, 5),     # grey/tan/purple blocky
            't6.png': (11, 4)      # tan/cream/grey mix
        }
        return texture_sizes.get(texture_name, (12, 4))  # default size

    # ---------- NEW HELPERS FOR INCH-BASED SCALING ----------
    def _mask_bbox(self, mask: np.ndarray) -> Tuple[int, int, int, int]:
        """Return (x_min, y_min, x_max, y_max) for mask>0; fallback to image bounds if empty."""
        ys, xs = np.where(mask > 0)
        if ys.size == 0 or xs.size == 0:
            return 0, 0, mask.shape[1]-1, mask.shape[0]-1
        return int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())

    def _get_texture_grid(self, texture_name: str) -> Tuple[int, int]:
        """
        How many bricks across/down are visible in this texture image.
        Tune these to your actual source images.
        """
        defaults = {
            't1.png': (6, 4),
            't2.png': (6, 4),
            't3.png': (5, 4),
            't4.png': (6, 4),
            't5.png': (5, 3),
            't6.png': (6, 4),
        }
        return defaults.get(texture_name, (6, 4))  # sensible default

    def apply_texture(
        self,
        image_rgb: np.ndarray,
        mask: np.ndarray,
        texture_path: str,
        repeat_factor: int = 2,
        blend_mode: BlendMode = BlendMode.REPLACE,
        existing_result: Optional[np.ndarray] = None,
        wall_height: Optional[float] = None,   # inches
        wall_width: Optional[float] = None,    # inches
        texture_coverage_in: Optional[Tuple[float, float]] = None,  # (width_in, height_in) real-world coverage for ONE texture image
        texture_grid: Optional[Tuple[int, int]] = None              # (bricks_across, bricks_down) override
    ) -> np.ndarray:
        """
        Apply texture with *physical* scaling when wall_height/width (inches) are provided.
        If texture_coverage_in is given, that takes precedence.
        Otherwise we compute coverage from brick size (inches) × bricks grid.
        """
        try:
            texture = cv2.imread(texture_path)
            if texture is None:
                raise FileNotFoundError(f"Texture not found at {texture_path}")
            
            texture_rgb = cv2.cvtColor(texture, cv2.COLOR_BGR2RGB)
            base_image = existing_result if existing_result is not None else image_rgb.copy()
            
            img_h, img_w = base_image.shape[:2]
            tex_h, tex_w = texture_rgb.shape[:2]
            texture_name = os.path.basename(texture_path)

            # --- Compute pixels-per-inch from the mask (using mask bbox) ---
            x1, y1, x2, y2 = self._mask_bbox(mask)
            mask_width_px = max(1, x2 - x1 + 1)
            mask_height_px = max(1, y2 - y1 + 1)

            use_physical_scaling = (wall_height is not None) or (wall_width is not None)

            if use_physical_scaling:
                # Pixels per inch along each axis (use whichever dimension(s) you provided)
                ppi_w = None
                ppi_h = None
                if wall_width and wall_width > 0:
                    ppi_w = mask_width_px / float(wall_width)
                if wall_height and wall_height > 0:
                    ppi_h = mask_height_px / float(wall_height)

                # If only one PPI known, reuse it for the other axis
                if ppi_w is None and ppi_h is not None:
                    ppi_w = ppi_h
                if ppi_h is None and ppi_w is not None:
                    ppi_h = ppi_w
                if ppi_w is None or ppi_h is None:
                    raise ValueError("wall_height or wall_width must be > 0 to use physical scaling.")

                # --- Determine real-world coverage (inches) for ONE texture tile ---
                if texture_coverage_in is not None:
                    tile_w_in, tile_h_in = texture_coverage_in
                else:
                    # Derive from brick size × bricks grid
                    brick_length_in, brick_height_in = self._get_texture_brick_size(texture_name)
                    if texture_grid is None:
                        bricks_across, bricks_down = self._get_texture_grid(texture_name)
                    else:
                        bricks_across, bricks_down = texture_grid

                    tile_w_in = max(1e-3, bricks_across * float(brick_length_in))
                    tile_h_in = max(1e-3, bricks_down * float(brick_height_in))

                # --- Convert inches -> pixels for the resized texture tile ---
                new_tex_w = int(max(32, min(img_w, round(tile_w_in * ppi_w))))
                new_tex_h = int(max(32, min(img_h, round(tile_h_in * ppi_h))))

                # Optional: avoid extreme anisotropic distortion
                if new_tex_w < 16 or new_tex_h < 16:
                    aspect = tex_w / max(1, tex_h)
                    if new_tex_w < 16:
                        new_tex_w = 64
                        new_tex_h = max(16, int(round(new_tex_w / aspect)))
                    if new_tex_h < 16:
                        new_tex_h = 64
                        new_tex_w = max(16, int(round(new_tex_h * aspect)))

                scaled_texture = cv2.resize(
                    texture_rgb, (new_tex_w, new_tex_h), interpolation=cv2.INTER_LANCZOS4
                )

            else:
                # --- Legacy heuristic branch (no physical inches provided) ---
                # Estimate wall depth for perspective adjustment
                depth_factor = self._estimate_wall_depth(mask, (img_h, img_w))

                # Area-based scaling
                mask_area = float(np.sum(mask > 0))
                scale_factor = max(
                    1.1,
                    np.sqrt(mask_area / max(1.0, tex_w * tex_h)) * (1 / (repeat_factor * 3.5)) * depth_factor
                )
                new_tex_w = max(50, int(tex_w * scale_factor))
                new_tex_h = max(50, int(tex_h * scale_factor))

                scaled_texture = cv2.resize(
                    texture_rgb, (new_tex_w, new_tex_h), interpolation=cv2.INTER_LANCZOS4
                )

            # --- Create tiled texture to the image size, then color-match and blend ---
            tiled_texture = self._create_seamless_tile(scaled_texture, img_h, img_w)
            tiled_texture = self._match_texture_color(tiled_texture, base_image, mask)
            smooth_mask = self._create_smooth_mask(mask)
            result = self._blend_texture(base_image, tiled_texture, smooth_mask, blend_mode)

            logger.info(
                f"Applied texture with {'PHYSICAL' if use_physical_scaling else 'HEURISTIC'} scaling "
                f"({scaled_texture.shape[1]}x{scaled_texture.shape[0]} px tile) and {blend_mode.value} blending"
            )
            return result

        except Exception as e:
            logger.error(f"Error applying texture: {e}")
            raise

    def _match_texture_color(self, texture: np.ndarray, image: np.ndarray, mask: np.ndarray) -> np.ndarray:
        """
        Adjust texture color to match the original wall color
        """
        # Get average color of original wall
        masked_image = image * (mask[:, :, np.newaxis] > 127)
        avg_color = cv2.mean(masked_image, mask=mask)[:3]
        
        # Get average color of texture (in wall area)
        texture_masked = texture * (mask[:, :, np.newaxis] > 127)
        texture_avg = cv2.mean(texture_masked, mask=mask)[:3]
        
        # Avoid division by zero
        texture_avg = np.array(texture_avg) + 1e-6
        
        # Calculate color ratios
        ratios = np.array(avg_color) / texture_avg
        
        # Apply color correction while preserving texture details
        corrected = texture.astype(np.float32) * ratios
        corrected = np.clip(corrected, 0, 255).astype(np.uint8)
        
        # Blend original and corrected texture to preserve details
        alpha = 0.7  # How much to preserve original texture details
        result = cv2.addWeighted(texture, alpha, corrected, 1-alpha, 0)
        
        return result

    def _create_seamless_tile(self, texture: np.ndarray, target_h: int, target_w: int) -> np.ndarray:
        try:
            tex_h, tex_w = texture.shape[:2]
            tiles_x = (target_w // tex_w) + 2
            tiles_y = (target_h // tex_h) + 2

            # Build tile grid with random flips and offsets
            tile_grid = []

            for y in range(tiles_y):
                row = []
                for x in range(tiles_x):
                    tile = texture.copy()

                    # Random flip
                    if random.choice([True, False]):
                        tile = cv2.flip(tile, 0)  # vertical flip
                    if random.choice([True, False]):
                        tile = cv2.flip(tile, 1)  # horizontal flip

                    # Random crop to jitter tile edges slightly
                    crop_x = random.randint(0, max(1, tex_w // 8))
                    crop_y = random.randint(0, max(1, tex_h // 8))
                    crop_tile = tile[crop_y:tex_h, crop_x:tex_w]
                    crop_tile = cv2.resize(crop_tile, (tex_w, tex_h), interpolation=cv2.INTER_LANCZOS4)

                    row.append(crop_tile)
                tile_grid.append(np.hstack(row))
            
            tiled_texture = np.vstack(tile_grid)

            # Crop to final size
            final_texture = tiled_texture[:target_h, :target_w]

            return final_texture

        except Exception as e:
            logger.error(f"Failed to create seamless tile: {e}")
            # Safe, deterministic fallback (no random jitter) – avoids NameError on tiles_x/y
            tex_h, tex_w = texture.shape[:2]
            reps_y = max(1, (target_h // tex_h) + 2)
            reps_x = max(1, (target_w // tex_w) + 2)
            tiled = np.tile(texture, (reps_y, reps_x, 1))
            return tiled[:target_h, :target_w]

    def _create_smooth_mask(self, mask: np.ndarray, blur_size: int = 7) -> np.ndarray:
        """Create smooth mask with edge feathering"""
        mask_float = mask.astype(np.float32) / 255.0
        
        # Apply Gaussian blur
        if blur_size > 0:
            mask_float = cv2.GaussianBlur(mask_float, (blur_size, blur_size), 0)
        
        # Enhance edges with morphological operations
        kernel = np.ones((3,3), np.uint8)
        mask_float = cv2.erode(mask_float, kernel, iterations=1)
        mask_float = cv2.dilate(mask_float, kernel, iterations=2)
        
        return np.clip(mask_float, 0, 1)

    def _blend_texture(self, base: np.ndarray, texture: np.ndarray, 
                       mask: np.ndarray, blend_mode: BlendMode) -> np.ndarray:
        """Advanced texture blending with color preservation"""
        base_f = base.astype(np.float32) / 255.0
        texture_f = texture.astype(np.float32) / 255.0
        mask_3d = np.stack([mask] * 3, axis=2)
        
        if blend_mode == BlendMode.REPLACE:
            blended = texture_f
        elif blend_mode == BlendMode.MULTIPLY:
            blended = base_f * texture_f
        elif blend_mode == BlendMode.OVERLAY:
            blended = np.where(base_f < 0.5, 
                               2 * base_f * texture_f,
                               1 - 2 * (1 - base_f) * (1 - texture_f))
        elif blend_mode == BlendMode.COLOR:
            # Preserve luminance of original, use hue/saturation from texture
            base_lab = cv2.cvtColor((base_f * 255).astype(np.uint8), cv2.COLOR_RGB2LAB)
            texture_lab = cv2.cvtColor((texture_f * 255).astype(np.uint8), cv2.COLOR_RGB2LAB)
            
            # Keep luminance from original
            result_lab = np.zeros_like(base_lab)
            result_lab[..., 0] = base_lab[..., 0]  # L channel
            result_lab[..., 1:] = texture_lab[..., 1:]  # A and B channels
            
            blended = cv2.cvtColor(result_lab, cv2.COLOR_LAB2RGB).astype(np.float32) / 255.0
        elif blend_mode == BlendMode.SOFT_LIGHT:
            blended = np.where(texture_f < 0.5,
                               base_f - (1 - 2 * texture_f) * base_f * (1 - base_f),
                               base_f + (2 * texture_f - 1) * (self._soft_light_fn(base_f) - base_f))
        else:
            blended = texture_f
        
        # Apply blending with mask
        result = base_f * (1 - mask_3d) + blended * mask_3d
        return (np.clip(result, 0, 1) * 255).astype(np.uint8)

    def _soft_light_fn(self, x: np.ndarray) -> np.ndarray:
        """Soft light blend mode helper function"""
        return np.where(x < 0.25,
                        ((16 * x - 12) * x + 4) * x,
                        np.sqrt(x))

    def save_state(self, session_id: str, image: np.ndarray, operation: str):
        """Save current state for undo/redo functionality"""
        try:
            if session_id not in self.state_history:
                self.state_history[session_id] = []
            
            max_history = 10
            if len(self.state_history[session_id]) >= max_history:
                self.state_history[session_id].pop(0)
            
            state = {
                'image': image.copy(),
                'operation': operation,
                'timestamp': np.datetime64('now')
            }
            
            self.state_history[session_id].append(state)
            logger.info(f"Saved state for session {session_id}: {operation}")
            
        except Exception as e:
            logger.error(f"Failed to save state: {e}")

    def get_previous_state(self, session_id: str) -> Optional[np.ndarray]:
        """Get previous state for undo functionality"""
        try:
            if session_id not in self.state_history or len(self.state_history[session_id]) < 2:
                return None
            
            self.state_history[session_id].pop()
            if self.state_history[session_id]:
                return self.state_history[session_id][-1]['image'].copy()
            
            return None
            
        except Exception as e:
            logger.error(f"Failed to get previous state: {e}")
            return None

    def clear_cache(self):
        """Clear all caches to free memory"""
        self.embedding_cache.clear()
        self.mask_cache.clear()
        self.cache_order.clear()
        self.state_history.clear()
        
        gc.collect()
        if torch.cuda.is_available():
            torch.cuda.empty_cache()
        
        logger.info("Cleared all caches")

    def get_memory_usage(self) -> Dict[str, int]:
        """Get current memory usage statistics"""
        return {
            'embedding_cache_size': len(self.embedding_cache),
            'mask_cache_size': len(self.mask_cache),
            'state_history_sessions': len(self.state_history),
            'total_states': sum(len(states) for states in self.state_history.values())
        }
