import os
import sys
import json
import time
import base64
import types
import subprocess
from pathlib import Path
import cv2
import numpy as np

BASE_DIR = Path(__file__).resolve().parent
APP_PKG_DIR = BASE_DIR / "app"

# Ensure `import app.*` resolves to the `app/` directory instead of this `app.py` file
if "app" not in sys.modules:
    pkg = types.ModuleType("app")
    pkg.__path__ = [str(APP_PKG_DIR)]
    pkg.__file__ = str(APP_PKG_DIR / "__init__.py")
    sys.modules["app"] = pkg

# Default to vit_b on CPU for Hugging Face Spaces if not set
os.environ.setdefault("SAM_MODEL_TYPE", "vit_b")
os.environ.setdefault("SAM_CHECKPOINT_PATH", "./models/sam_vit_b_01ec64.pth")
os.environ.setdefault("DEVICE", "cpu")

checkpoint_path = BASE_DIR / os.environ["SAM_CHECKPOINT_PATH"]
if not checkpoint_path.exists():
    (BASE_DIR / "models").mkdir(exist_ok=True)
    subprocess.run(
        [sys.executable, str(BASE_DIR / "download_model.py"), os.environ["SAM_MODEL_TYPE"]],
        check=True,
    )

import gradio as gr
try:
    import spaces
except ImportError:
    class _SpacesFallback:
        @staticmethod
        def GPU(fn=None, **_kwargs):
            return fn if fn is not None else (lambda f: f)
    spaces = _SpacesFallback()

from app.main import app as fastapi_app
from app.services.sam_service import sam_service

@spaces.GPU
def check_service_status():
    return "SAM Boundary Detection Service is ready."

@spaces.GPU
def sam_detect_gradio(payload_json: str) -> str:
    start_time = time.time()
    try:
        req = json.loads(payload_json)
        image_base64 = req.get("image_base64", "")
        b64 = image_base64.split(",", 1)[1] if "," in image_base64 else image_base64
        contents = base64.b64decode(b64)
        nparr = np.frombuffer(contents, np.uint8)
        bgr = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if bgr is None:
            raise ValueError("Invalid image data")
        image = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        result = sam_service.process_image_for_boundary(
            image,
            prompt_type=req.get("prompt_type", "auto"),
            points=req.get("points"),
            labels=req.get("labels"),
            box=req.get("box"),
        )
        result["processing_time_ms"] = (time.time() - start_time) * 1000
        return json.dumps(result)
    except Exception as e:
        return json.dumps({
            "success": False,
            "boundaries": [],
            "best_boundary": [],
            "error": str(e),
            "processing_time_ms": (time.time() - start_time) * 1000,
        })

with gr.Blocks(title="SAM Boundary Detection Service") as demo:
    gr.Markdown(
        "# SAM Boundary Detection Service\n"
        "FastAPI + Segment Anything Model (`vit_b`) is running.\n\n"
        "- Gradio API: `sam_detect`\n"
        "- Health check: `/health`"
    )
    status_btn = gr.Button("Check Service Status")
    status_out = gr.Textbox(label="Status")
    status_btn.click(fn=check_service_status, outputs=status_out)

    api_in = gr.Textbox(visible=False)
    api_out = gr.Textbox(visible=False)
    api_btn = gr.Button(visible=False)
    api_btn.click(fn=sam_detect_gradio, inputs=api_in, outputs=api_out, api_name="sam_detect")

if __name__ == "__main__":
    demo.launch()
