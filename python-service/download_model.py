#!/usr/bin/env python3
"""
Download SAM (Segment Anything Model) checkpoints.
Run this script to download the required model weights.
"""

import os
import sys
import urllib.request
from pathlib import Path

MODELS = {
    "vit_h": {
        "url": "https://dl.fbaipublicfiles.com/segment_anything/sam_vit_h_4b8939.pth",
        "filename": "sam_vit_h_4b8939.pth",
        "size_mb": 2560,
    },
    "vit_l": {
        "url": "https://dl.fbaipublicfiles.com/segment_anything/sam_vit_l_0b3195.pth",
        "filename": "sam_vit_l_0b3195.pth",
        "size_mb": 1250,
    },
    "vit_b": {
        "url": "https://dl.fbaipublicfiles.com/segment_anything/sam_vit_b_01ec64.pth",
        "filename": "sam_vit_b_01ec64.pth",
        "size_mb": 375,
    },
}


def download_file(url: str, filepath: Path, expected_size_mb: int = None):
    """Download file with progress bar."""
    def progress_hook(block_num, block_size, total_size):
        downloaded = block_num * block_size
        if total_size > 0:
            percent = min(100, downloaded * 100 / total_size)
            mb_downloaded = downloaded / (1024 * 1024)
            mb_total = total_size / (1024 * 1024)
            bar_length = 40
            filled = int(bar_length * percent / 100)
            bar = '#' * filled + '-' * (bar_length - filled)
            sys.stdout.write(f'\r  [{bar}] {percent:.1f}% ({mb_downloaded:.1f}/{mb_total:.1f} MB)')
            sys.stdout.flush()

    print(f"Downloading {filepath.name} ({expected_size_mb} MB)...")
    try:
        urllib.request.urlretrieve(url, filepath, progress_hook)
        print(f"\n  [OK] Saved to {filepath}")
        return True
    except Exception as e:
        print(f"\n  [FAIL] Failed: {e}")
        return False


def main():
    print("=" * 60)
    print("SAM Model Downloader")
    print("=" * 60)

    models_dir = Path(__file__).parent / "models"
    models_dir.mkdir(exist_ok=True)

    print("\nAvailable models:")
    for key, info in MODELS.items():
        print(f"  {key}: {info['filename']} (~{info['size_mb']} MB)")

    # Default to vit_h for best accuracy
    model_type = sys.argv[1] if len(sys.argv) > 1 else "vit_h"

    if model_type not in MODELS:
        print(f"\nUnknown model type: {model_type}")
        print(f"Available: {', '.join(MODELS.keys())}")
        sys.exit(1)

    model_info = MODELS[model_type]
    filepath = models_dir / model_info["filename"]

    if filepath.exists():
        print(f"\nModel already exists: {filepath}")
        if not sys.stdin.isatty():
            print("Skipping download.")
            return
        response = input("Re-download? (y/N): ").strip().lower()
        if response != 'y':
            print("Skipping download.")
            return

    success = download_file(model_info["url"], filepath, model_info["size_mb"])

    if success:
        print("\n" + "=" * 60)
        print("Download complete!")
        print(f"Model saved to: {filepath}")
        print("\nUpdate python-service/.env with:")
        print(f"  SAM_MODEL_TYPE={model_type}")
        print(f"  SAM_CHECKPOINT_PATH=./models/{model_info['filename']}")
        print("=" * 60)
    else:
        print("\nDownload failed. Please check your internet connection and try again.")
        sys.exit(1)


if __name__ == "__main__":
    main()