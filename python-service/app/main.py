from fastapi import FastAPI, File, UploadFile, HTTPException, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
import cv2
import numpy as np
from PIL import Image
import io
import base64
import logging
import time

from app.config import settings
from app.services.sam_service import sam_service

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.VERSION,
    debug=settings.DEBUG,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class PointPrompt(BaseModel):
    points: List[List[float]]
    labels: List[int]


class BoxPrompt(BaseModel):
    box: List[float]


class JsonDetectRequest(BaseModel):
    image_base64: str
    prompt_type: str = "auto"
    points: Optional[List[List[float]]] = None
    labels: Optional[List[int]] = None
    box: Optional[List[float]] = None


class BoundaryResponse(BaseModel):
    success: bool
    boundaries: List[List[Dict[str, float]]]
    best_boundary: List[Dict[str, float]]
    mask_area: Optional[float] = None
    bbox: Optional[List[float]] = None
    stability_score: Optional[float] = None
    score: Optional[float] = None
    error: Optional[str] = None
    processing_time_ms: float


def read_image(file: UploadFile) -> np.ndarray:
    contents = file.file.read()
    nparr = np.frombuffer(contents, np.uint8)
    image = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    if image is None:
        raise HTTPException(status_code=400, detail="Invalid image file")
    return cv2.cvtColor(image, cv2.COLOR_BGR2RGB)


@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "service": settings.APP_NAME,
        "version": settings.VERSION,
        "device": settings.DEVICE,
        "model_loaded": sam_service.model is not None,
    }


@app.post("/sam/detect", response_model=BoundaryResponse)
async def detect_boundary_json(req: JsonDetectRequest):
    start_time = time.time()
    try:
        b64 = req.image_base64.split(",", 1)[1] if "," in req.image_base64 else req.image_base64
        contents = base64.b64decode(b64)
        nparr = np.frombuffer(contents, np.uint8)
        bgr = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if bgr is None:
            raise HTTPException(status_code=400, detail="Invalid image data")
        image = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        result = sam_service.process_image_for_boundary(
            image,
            prompt_type=req.prompt_type,
            points=req.points,
            labels=req.labels,
            box=req.box,
        )
        result["processing_time_ms"] = (time.time() - start_time) * 1000
        return result
    except Exception as e:
        logger.error(f"JSON boundary detection failed: {e}")
        return BoundaryResponse(
            success=False,
            boundaries=[],
            best_boundary=[],
            error=str(e),
            processing_time_ms=(time.time() - start_time) * 1000,
        )


@app.post("/detect-boundary/auto", response_model=BoundaryResponse)
async def detect_boundary_auto(file: UploadFile = File(...)):
    start_time = time.time()
    try:
        image = read_image(file)
        result = sam_service.process_image_for_boundary(image, prompt_type="auto")
        result["processing_time_ms"] = (time.time() - start_time) * 1000
        return result
    except Exception as e:
        logger.error(f"Auto boundary detection failed: {e}")
        return BoundaryResponse(
            success=False,
            boundaries=[],
            best_boundary=[],
            error=str(e),
            processing_time_ms=(time.time() - start_time) * 1000,
        )


@app.post("/detect-boundary/points", response_model=BoundaryResponse)
async def detect_boundary_points(
    file: UploadFile = File(...),
    points: str = Form(...),
    labels: str = Form(...),
):
    start_time = time.time()
    try:
        import json
        points_list = json.loads(points)
        labels_list = json.loads(labels)

        image = read_image(file)
        result = sam_service.process_image_for_boundary(
            image, prompt_type="points", points=points_list, labels=labels_list
        )
        result["processing_time_ms"] = (time.time() - start_time) * 1000
        return result
    except Exception as e:
        logger.error(f"Point boundary detection failed: {e}")
        return BoundaryResponse(
            success=False,
            boundaries=[],
            best_boundary=[],
            error=str(e),
            processing_time_ms=(time.time() - start_time) * 1000,
        )


@app.post("/detect-boundary/box", response_model=BoundaryResponse)
async def detect_boundary_box(
    file: UploadFile = File(...),
    box: str = Form(...),
):
    start_time = time.time()
    try:
        import json
        box_list = json.loads(box)

        image = read_image(file)
        result = sam_service.process_image_for_boundary(image, prompt_type="box", box=box_list)
        result["processing_time_ms"] = (time.time() - start_time) * 1000
        return result
    except Exception as e:
        logger.error(f"Box boundary detection failed: {e}")
        return BoundaryResponse(
            success=False,
            boundaries=[],
            best_boundary=[],
            error=str(e),
            processing_time_ms=(time.time() - start_time) * 1000,
        )


@app.post("/detect-boundary/multi-image", response_model=Dict[str, Any])
async def detect_boundary_multi_image(
    files: List[UploadFile] = File(...),
    prompt_type: str = Form("auto"),
    points: Optional[str] = Form(None),
    labels: Optional[str] = Form(None),
    box: Optional[str] = Form(None),
):
    start_time = time.time()
    try:
        import json

        results = []
        for file in files:
            image = read_image(file)

            kwargs = {"prompt_type": prompt_type}
            if prompt_type == "points" and points and labels:
                kwargs["points"] = json.loads(points)
                kwargs["labels"] = json.loads(labels)
            elif prompt_type == "box" and box:
                kwargs["box"] = json.loads(box)

            result = sam_service.process_image_for_boundary(image, **kwargs)
            result["filename"] = file.filename
            results.append(result)

        return {
            "success": True,
            "results": results,
            "processing_time_ms": (time.time() - start_time) * 1000,
        }
    except Exception as e:
        logger.error(f"Multi-image boundary detection failed: {e}")
        return {
            "success": False,
            "error": str(e),
            "processing_time_ms": (time.time() - start_time) * 1000,
        }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host=settings.HOST, port=settings.PORT)