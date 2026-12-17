import threading
from dataclasses import dataclass
from pathlib import Path
import logging
from typing import List, Optional

import cv2
import numpy as np

from app.config import Settings, settings


class FaceProcessingError(Exception):
    """Domain error raised when an input image cannot produce a valid single face embedding."""

    def __init__(self, status_code: int, code: str, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


@dataclass
class FaceEmbeddingResult:
    embedding: List[float]
    dimension: int
    det_score: float
    blur_variance: float
    bbox: List[int]
    model_version: str
    # Head turn, from landmarks: nose offset from the eye midpoint over eye distance.
    # Positive = nose toward the right of the (unmirrored) image = the person turned to their left.
    yaw: float = 0.0
    liveness_checked: bool = False
    liveness_score: Optional[float] = None


class FaceEngine:
    """Thread-safe OpenCV YuNet + SFace wrapper for single-face detection and 128-d embedding."""

    MODEL_VERSION = "sface-2021dec-v1"

    def __init__(self, cfg: Settings = settings):
        self.cfg = cfg
        self._lock = threading.Lock()
        self._detector = None
        self._recognizer = None
        self._antispoof = None

    def load(self) -> None:
        yunet_path = Path(self.cfg.yunet_model_path)
        sface_path = Path(self.cfg.sface_model_path)

        if not yunet_path.is_file():
            raise FileNotFoundError(f"YuNet model file not found at {yunet_path}")
        if not sface_path.is_file():
            raise FileNotFoundError(f"SFace model file not found at {sface_path}")

        self._detector = cv2.FaceDetectorYN.create(
            str(yunet_path),
            "",
            (320, 320),
            self.cfg.yunet_score_threshold,
            self.cfg.yunet_nms_threshold,
            5000,
        )
        self._recognizer = cv2.FaceRecognizerSF.create(str(sface_path), "")

        antispoof_path = Path(self.cfg.antispoof_model_path)
        if antispoof_path.is_file():
            self._antispoof = cv2.dnn.readNetFromONNX(str(antispoof_path))
        elif self.cfg.node_env == "production":
            # Without it a printed photo would be accepted at the gate.
            raise FileNotFoundError(f"Anti-spoofing model file not found at {antispoof_path}")
        else:
            logging.getLogger(__name__).warning(
                "Anti-spoofing model not found at %s; liveness checks are skipped (development only).",
                antispoof_path,
            )

    @property
    def liveness_available(self) -> bool:
        return self._antispoof is not None

    def _liveness_score(self, img: np.ndarray, x: int, y: int, fw: int, fh: int) -> float:
        """Probability (0..1) that the face is a live person rather than a photo or a screen."""
        src_h, src_w = img.shape[:2]
        scale = min((src_h - 1) / max(fh, 1), (src_w - 1) / max(fw, 1), self.cfg.antispoof_crop_scale)
        new_w, new_h = fw * scale, fh * scale
        cx, cy = x + fw / 2.0, y + fh / 2.0
        x1 = max(0, int(cx - new_w / 2))
        y1 = max(0, int(cy - new_h / 2))
        x2 = min(src_w - 1, int(cx + new_w / 2))
        y2 = min(src_h - 1, int(cy + new_h / 2))
        crop = img[y1 : y2 + 1, x1 : x2 + 1]
        if crop.size == 0:
            return 0.0
        blob = cv2.resize(crop, (80, 80)).astype(np.float32).transpose(2, 0, 1)[np.newaxis, ...]
        with self._lock:
            self._antispoof.setInput(blob)
            logits = np.array(self._antispoof.forward(), dtype=np.float64).flatten()
        exp = np.exp(logits - np.max(logits))
        probs = exp / exp.sum()
        # Classes: 0 = printed photo, 1 = real face, 2 = screen replay.
        return float(probs[1])

    @staticmethod
    def _yaw(face: np.ndarray) -> float:
        re_x, le_x, nose_x = float(face[4]), float(face[6]), float(face[8])
        eye_dist = max(1.0, abs(le_x - re_x))
        return (nose_x - (re_x + le_x) / 2.0) / eye_dist

    @property
    def is_ready(self) -> bool:
        return self._detector is not None and self._recognizer is not None

    def _decode_and_normalize_image(self, image_bytes: bytes) -> np.ndarray:
        if not image_bytes:
            raise FaceProcessingError(400, "EMPTY_IMAGE", "Uploaded image is empty.")
        if len(image_bytes) > self.cfg.max_image_bytes:
            raise FaceProcessingError(
                413,
                "IMAGE_TOO_LARGE",
                f"Image exceeds maximum size of {self.cfg.max_image_bytes} bytes.",
            )

        arr = np.frombuffer(image_bytes, dtype=np.uint8)
        img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if img is None or img.size == 0:
            raise FaceProcessingError(400, "INVALID_IMAGE", "File is not a valid readable image.")

        h, w = img.shape[:2]
        max_dim = max(h, w)
        if max_dim > self.cfg.max_image_dim:
            scale = self.cfg.max_image_dim / float(max_dim)
            img = cv2.resize(
                img,
                (max(1, int(round(w * scale))), max(1, int(round(h * scale)))),
                interpolation=cv2.INTER_AREA,
            )
        return img

    @staticmethod
    def _laplacian_variance(bgr_crop: np.ndarray) -> float:
        normalized = cv2.resize(bgr_crop, (160, 160), interpolation=cv2.INTER_AREA)
        gray = cv2.cvtColor(normalized, cv2.COLOR_BGR2GRAY)
        return float(cv2.Laplacian(gray, cv2.CV_64F).var())

    @staticmethod
    def _check_frontal_landmarks(face: np.ndarray) -> None:
        # YuNet landmarks: [x,y,w,h, re_x,re_y, le_x,le_y, nose_x,nose_y, rcm_x,rcm_y, lcm_x,lcm_y, score]
        re_x, le_x, nose_x = float(face[4]), float(face[6]), float(face[8])
        eye_dist = abs(le_x - re_x)
        if eye_dist < 16.0:
            raise FaceProcessingError(
                400,
                "FACE_TOO_SMALL",
                "Move closer to the camera so the face is clearly visible.",
            )
        min_eye = min(re_x, le_x) - 0.35 * eye_dist
        max_eye = max(re_x, le_x) + 0.35 * eye_dist
        if nose_x < min_eye or nose_x > max_eye:
            raise FaceProcessingError(
                400,
                "POSE_NOT_FRONTAL",
                "Please look straight at the camera for accurate recognition.",
            )

    @staticmethod
    def _normalize_lighting(aligned_bgr: np.ndarray) -> np.ndarray:
        lab = cv2.cvtColor(aligned_bgr, cv2.COLOR_BGR2LAB)
        l_chan, a_chan, b_chan = cv2.split(lab)
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        l_norm = clahe.apply(l_chan)
        return cv2.cvtColor(cv2.merge((l_norm, a_chan, b_chan)), cv2.COLOR_LAB2BGR)

    def _check_exposure(self, bgr_crop: np.ndarray) -> float:
        gray = cv2.cvtColor(bgr_crop, cv2.COLOR_BGR2GRAY)
        mean_luma = float(np.mean(gray))
        if mean_luma < self.cfg.min_brightness:
            raise FaceProcessingError(
                400,
                "TOO_DARK",
                "Image is too dark. Please move to better lighting or enable flash.",
            )
        if mean_luma > self.cfg.max_brightness:
            raise FaceProcessingError(
                400,
                "TOO_BRIGHT",
                "Image is overexposed. Avoid direct bright backlight behind the face.",
            )
        return mean_luma

    def extract_embedding(self, image_bytes: bytes, check_liveness: bool = False) -> FaceEmbeddingResult:
        if not self.is_ready:
            raise FaceProcessingError(503, "MODEL_NOT_READY", "Face recognition models are not loaded.")

        img = self._decode_and_normalize_image(image_bytes)
        h, w = img.shape[:2]

        # OpenCV FaceDetectorYN mutates input size per frame; guard with a lock.
        with self._lock:
            self._detector.setInputSize((w, h))
            _, faces = self._detector.detect(img)

        if faces is None or len(faces) == 0:
            raise FaceProcessingError(400, "NO_FACE_DETECTED", "No face detected in the image.")
        if len(faces) > 1:
            ranked = sorted(
                faces,
                key=lambda f: max(0.0, float(f[2])) * max(0.0, float(f[3])) * float(f[14]),
                reverse=True,
            )
            primary = ranked[0]
            secondary = ranked[1]
            area1 = max(1.0, float(primary[2]) * float(primary[3]))
            area2 = max(1.0, float(secondary[2]) * float(secondary[3]))
            if area1 < 2.2 * area2 or float(primary[14]) < 0.75:
                raise FaceProcessingError(
                    400,
                    "MULTIPLE_FACES_DETECTED",
                    f"Expected 1 primary face, but detected {len(faces)} faces of similar size.",
                )
            face = primary
        else:
            face = faces[0]
        x, y, fw, fh = [int(round(v)) for v in face[:4]]
        det_score = float(face[14])

        if fw < self.cfg.min_face_size_px or fh < self.cfg.min_face_size_px:
            raise FaceProcessingError(
                400,
                "FACE_TOO_SMALL",
                "Detected face is too small or too far from the camera.",
            )

        x1 = max(0, x)
        y1 = max(0, y)
        x2 = min(w, x + fw)
        y2 = min(h, y + fh)
        face_crop = img[y1:y2, x1:x2]
        if face_crop.size == 0:
            raise FaceProcessingError(400, "LOW_QUALITY_FACE", "Detected face region is out of bounds.")

        self._check_exposure(face_crop)

        blur_var = self._laplacian_variance(face_crop)
        if blur_var < self.cfg.min_blur_variance:
            raise FaceProcessingError(
                400,
                "BLURRY_IMAGE",
                "Image is too blurry for reliable face recognition.",
            )

        self._check_frontal_landmarks(face)

        liveness_score: Optional[float] = None
        if check_liveness and self._antispoof is not None:
            liveness_score = self._liveness_score(img, x, y, fw, fh)
            if liveness_score < self.cfg.liveness_threshold:
                raise FaceProcessingError(
                    400,
                    "SPOOF_DETECTED",
                    "This looks like a photo or a screen. Please scan the person's real face.",
                )

        # OpenCV DNN objects are not thread-safe, and requests run on a thread pool.
        with self._lock:
            aligned = self._recognizer.alignCrop(img, face)
        aligned_norm = self._normalize_lighting(aligned)
        aligned_flip = cv2.flip(aligned_norm, 1)

        # feature() may return a view of the network's output buffer, so copy before the next forward pass.
        with self._lock:
            vec1 = np.array(self._recognizer.feature(aligned_norm), dtype=np.float32).flatten()
            vec2 = np.array(self._recognizer.feature(aligned_flip), dtype=np.float32).flatten()
        n1 = float(np.linalg.norm(vec1))
        n2 = float(np.linalg.norm(vec2))
        if n1 <= 0.0 or n2 <= 0.0 or not (np.isfinite(n1) and np.isfinite(n2)):
            raise FaceProcessingError(500, "EMBEDDING_FAILED", "Failed to compute normalized face embedding.")

        combined = (vec1 / n1) + (vec2 / n2)
        norm = float(np.linalg.norm(combined))
        if norm <= 0.0 or not np.isfinite(norm):
            raise FaceProcessingError(500, "EMBEDDING_FAILED", "Failed to compute normalized face embedding.")

        normalized_vec = (combined / norm).astype(np.float32)

        return FaceEmbeddingResult(
            embedding=normalized_vec.tolist(),
            dimension=int(normalized_vec.shape[0]),
            det_score=round(det_score, 4),
            blur_variance=round(blur_var, 2),
            bbox=[x1, y1, max(0, x2 - x1), max(0, y2 - y1)],
            model_version=self.MODEL_VERSION,
            yaw=round(self._yaw(face), 4),
            liveness_checked=liveness_score is not None,
            liveness_score=round(liveness_score, 4) if liveness_score is not None else None,
        )


face_engine = FaceEngine()
