from pydantic_settings import BaseSettings
from typing import Optional
import os


class Settings(BaseSettings):
    APP_NAME: str = "SAM Boundary Detection Service"
    VERSION: str = "1.0.0"
    DEBUG: bool = True

    HOST: str = "0.0.0.0"
    PORT: int = 8000

    SAM_MODEL_TYPE: str = "vit_h"
    SAM_CHECKPOINT_PATH: str = os.getenv("SAM_CHECKPOINT_PATH", "./models/sam_vit_h_4b8939.pth")
    DEVICE: str = "cuda" if os.getenv("CUDA_VISIBLE_DEVICES") else "cpu"

    MAX_IMAGE_SIZE: int = 10 * 1024 * 1024
    ALLOWED_EXTENSIONS: set = {".jpg", ".jpeg", ".png", ".webp"}

    CORS_ORIGINS: list = ["http://localhost:5173", "http://localhost:5000"]

    class Config:
        env_file = ".env"


settings = Settings()