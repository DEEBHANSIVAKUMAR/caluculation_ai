import cv2
import numpy as np
import torch
from segment_anything import sam_model_registry, SamPredictor
from typing import List, Dict, Any, Optional, Tuple
import logging
from app.config import settings

logger = logging.getLogger(__name__)


class SAMService:
    def __init__(self):
        self.predictor: Optional[SamPredictor] = None
        self.model = None
        self._load_model()

    def _load_model(self):
        try:
            logger.info(f"Loading SAM model ({settings.SAM_MODEL_TYPE}) on {settings.DEVICE}...")
            self.model = sam_model_registry[settings.SAM_MODEL_TYPE](checkpoint=settings.SAM_CHECKPOINT_PATH)
            self.model.to(device=settings.DEVICE)
            self.predictor = SamPredictor(self.model)
            logger.info("SAM model loaded successfully")
        except Exception as e:
            logger.error(f"Failed to load SAM model: {e}")
            raise

    def set_image(self, image: np.ndarray) -> None:
        self.predictor.set_image(image)

    def predict_from_points(
        self,
        points: List[List[float]],
        labels: List[int],
        multimask_output: bool = True
    ) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
        masks, scores, logits = self.predictor.predict(
            point_coords=np.array(points),
            point_labels=np.array(labels),
            multimask_output=multimask_output,
        )
        return masks, scores, logits

    def predict_from_box(self, box: List[float], multimask_output: bool = False) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
        masks, scores, logits = self.predictor.predict(
            box=np.array(box),
            multimask_output=multimask_output,
        )
        return masks, scores, logits

    def predict_automatic(self, image: np.ndarray) -> List[Dict[str, Any]]:
        from segment_anything import SamAutomaticMaskGenerator
        is_cpu = settings.DEVICE == "cpu"
        mask_generator = SamAutomaticMaskGenerator(
            model=self.model,
            points_per_side=16 if is_cpu else 32,
            pred_iou_thresh=0.80 if is_cpu else 0.84,
            stability_score_thresh=0.85 if is_cpu else 0.88,
            crop_n_layers=0 if is_cpu else 1,
            crop_n_points_downscale_factor=2,
            min_mask_region_area=500,
        )
        masks = mask_generator.generate(image)
        return masks

    def extract_largest_contour(self, mask: np.ndarray) -> List[Dict[str, float]]:
        contours, _ = cv2.findContours(mask.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        if not contours:
            return []

        largest_contour = max(contours, key=cv2.contourArea)
        epsilon = 0.001 * cv2.arcLength(largest_contour, True)
        approx = cv2.approxPolyDP(largest_contour, epsilon, True)

        vertices = []
        for point in approx:
            x, y = point[0]
            vertices.append({"x": float(x), "y": float(y)})

        return vertices

    def extract_all_contours(self, mask: np.ndarray, min_area: float = 100) -> List[List[Dict[str, float]]]:
        contours, _ = cv2.findContours(mask.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        contours = sorted(contours, key=cv2.contourArea, reverse=True)
        all_vertices = []

        for contour in contours:
            area = cv2.contourArea(contour)
            if area < min_area:
                continue

            epsilon = 0.005 * cv2.arcLength(contour, True)
            approx = cv2.approxPolyDP(contour, epsilon, True)

            vertices = []
            for point in approx:
                x, y = point[0]
                vertices.append({"x": float(x), "y": float(y)})

            if len(vertices) >= 3:
                all_vertices.append(vertices)

        return all_vertices

    def process_image_for_boundary(
        self,
        image: np.ndarray,
        prompt_type: str = "auto",
        points: Optional[List[List[float]]] = None,
        labels: Optional[List[int]] = None,
        box: Optional[List[float]] = None
    ) -> Dict[str, Any]:
        if prompt_type == "auto":
            h, w = image.shape[:2]
            max_dim = max(h, w)
            scale_back = 1.0
            proc_image = image
            if max_dim > 1024:
                scale_back = max_dim / 1024.0
                new_w = int(round(w / scale_back))
                new_h = int(round(h / scale_back))
                proc_image = cv2.resize(image, (new_w, new_h), interpolation=cv2.INTER_AREA)

            masks_data = self.predict_automatic(proc_image)
            ph, pw = proc_image.shape[:2]
            img_area = float(ph * pw)

            # Also sample center foreground with SamPredictor in case auto-mask fragments textured land
            self.set_image(proc_image)
            center_masks, center_scores, _ = self.predict_from_points(
                [[pw * 0.5, ph * 0.5]],
                [1],
                multimask_output=True,
            )
            for cm, cs in zip(center_masks, center_scores):
                c_area = float(np.sum(cm))
                if c_area > 0:
                    masks_data.append({
                        "segmentation": cm,
                        "area": c_area,
                        "bbox": [0, 0, pw, ph],
                        "stability_score": float(cs),
                    })

            if not masks_data:
                return {"success": False, "error": "No objects detected", "boundaries": []}

            # Prefer large central region (5% - 92% of image) over tiny edge objects or full-frame background
            valid_masks = [m for m in masks_data if 0.05 * img_area <= m["area"] <= 0.92 * img_area]
            pool = valid_masks if valid_masks else masks_data
            best_mask = max(pool, key=lambda m: m["area"])
            mask = best_mask["segmentation"]
            boundaries = self.extract_all_contours(mask)
            if scale_back != 1.0:
                boundaries = [
                    [{"x": pt["x"] * scale_back, "y": pt["y"] * scale_back} for pt in b]
                    for b in boundaries
                ]
            return {
                "success": True,
                "boundaries": boundaries,
                "best_boundary": boundaries[0] if boundaries else [],
                "mask_area": float(best_mask["area"]) * (scale_back ** 2),
                "bbox": [v * scale_back for v in best_mask["bbox"]],
                "stability_score": best_mask["stability_score"],
            }

        self.set_image(image)

        if prompt_type == "points":
            if not points or not labels:
                return {"success": False, "error": "Points and labels required for point prompt", "boundaries": []}
            masks, scores, _ = self.predict_from_points(points, labels)
            best_idx = np.argmax(scores)
            mask = masks[best_idx]
            boundaries = self.extract_all_contours(mask)
            return {
                "success": True,
                "boundaries": boundaries,
                "best_boundary": boundaries[0] if boundaries else [],
                "mask_area": float(np.sum(mask)),
                "score": float(scores[best_idx]),
            }

        elif prompt_type == "box":
            if not box:
                return {"success": False, "error": "Box required for box prompt", "boundaries": []}
            masks, scores, _ = self.predict_from_box(box)
            best_idx = np.argmax(scores)
            mask = masks[best_idx]
            boundaries = self.extract_all_contours(mask)
            return {
                "success": True,
                "boundaries": boundaries,
                "best_boundary": boundaries[0] if boundaries else [],
                "mask_area": float(np.sum(mask)),
                "score": float(scores[best_idx]),
            }

        return {"success": False, "error": f"Unknown prompt type: {prompt_type}", "boundaries": []}


sam_service = SAMService()