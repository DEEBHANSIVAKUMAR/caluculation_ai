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
import uvicorn
from app.main import app as fastapi_app

with gr.Blocks(title="SAM Boundary Detection Service") as demo:
    gr.Markdown(
        "# SAM Boundary Detection Service\n"
        "FastAPI + Segment Anything Model (`vit_b`) is running.\n\n"
        "- Health check: `/health`\n"
        "- Auto detection: `POST /detect-boundary/auto`\n"
        "- Point detection: `POST /detect-boundary/points`\n"
        "- Box detection: `POST /detect-boundary/box`"
    )

app = gr.mount_gradio_app(fastapi_app, demo, path="/")

if __name__ == "__main__":
    port = int(os.getenv("PORT", "7860"))
    uvicorn.run(app, host="0.0.0.0", port=port)
