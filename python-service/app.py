import os
import sys
import types
import subprocess
from pathlib import Path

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

@spaces.GPU
def check_service_status():
    return "SAM Boundary Detection Service is ready."

with gr.Blocks(title="SAM Boundary Detection Service") as demo:
    gr.Markdown(
        "# SAM Boundary Detection Service\n"
        "FastAPI + Segment Anything Model (`vit_b`) is running.\n\n"
        "- Health check: `/health`\n"
        "- Auto detection: `POST /detect-boundary/auto`\n"
        "- Point detection: `POST /detect-boundary/points`\n"
        "- Box detection: `POST /detect-boundary/box`"
    )
    status_btn = gr.Button("Check Service Status")
    status_out = gr.Textbox(label="Status")
    status_btn.click(fn=check_service_status, outputs=status_out)

if __name__ == "__main__":
    demo.launch(prevent_thread_lock=True)
    # Attach FastAPI SAM routes directly onto Gradio's FastAPI server (before Gradio catch-all)
    for route in fastapi_app.routes:
        if getattr(route, "path", None) in {
            "/health",
            "/sam/detect",
            "/detect-boundary/auto",
            "/detect-boundary/points",
            "/detect-boundary/box",
            "/detect-boundary/multi-image",
        }:
            demo.app.router.routes.insert(0, route)
    demo.block_thread()
