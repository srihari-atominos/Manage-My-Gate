import os
from dataclasses import dataclass
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_MODELS_DIR = BASE_DIR / "models"


@dataclass(frozen=True)
class Settings:
    """Environment-driven configuration for the internal face recognition service."""

    host: str = os.getenv("HOST", "0.0.0.0")
    port: int = int(os.getenv("PORT", "8000"))
    log_level: str = os.getenv("LOG_LEVEL", "info")

    # Shared secret required on /embed (empty allowed only in non-production local dev/tests)
    internal_secret: str = os.getenv("FACE_SERVICE_SECRET", "")
    node_env: str = os.getenv("NODE_ENV", "production")

    # ONNX model paths
    yunet_model_path: str = os.getenv(
        "YUNET_MODEL_PATH",
        str(DEFAULT_MODELS_DIR / "face_detection_yunet_2023mar.onnx"),
    )
    sface_model_path: str = os.getenv(
        "SFACE_MODEL_PATH",
        str(DEFAULT_MODELS_DIR / "face_recognition_sface_2021dec.onnx"),
    )

    # Passive liveness (anti-spoofing) model: MiniFASNetV2, 80x80 input, crop scale 2.7.
    antispoof_model_path: str = os.getenv(
        "ANTISPOOF_MODEL_PATH",
        str(DEFAULT_MODELS_DIR / "minifasnet_v2.onnx"),
    )
    antispoof_crop_scale: float = float(os.getenv("ANTISPOOF_CROP_SCALE", "2.7"))
    # Minimum "real face" probability for a frame to count as a live person.
    liveness_threshold: float = float(os.getenv("LIVENESS_THRESHOLD", "0.75"))

    # Image & quality thresholds
    max_image_bytes: int = int(os.getenv("MAX_IMAGE_BYTES", str(2 * 1024 * 1024)))
    max_image_dim: int = int(os.getenv("MAX_IMAGE_DIM", "1600"))
    yunet_score_threshold: float = float(os.getenv("YUNET_SCORE_THRESHOLD", "0.65"))
    yunet_nms_threshold: float = float(os.getenv("YUNET_NMS_THRESHOLD", "0.3"))
    min_face_size_px: int = int(os.getenv("MIN_FACE_SIZE_PX", "48"))
    min_blur_variance: float = float(os.getenv("MIN_BLUR_VARIANCE", "6.5"))
    min_brightness: float = float(os.getenv("MIN_BRIGHTNESS", "25.0"))
    max_brightness: float = float(os.getenv("MAX_BRIGHTNESS", "242.0"))


settings = Settings()
