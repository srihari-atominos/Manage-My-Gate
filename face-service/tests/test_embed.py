from unittest.mock import patch

import cv2
import numpy as np
from fastapi.testclient import TestClient

from app.config import settings
from app.detector import FaceEmbeddingResult, FaceProcessingError, face_engine
from app.main import app


client = TestClient(app)


def _make_blank_jpeg(width: int = 320, height: int = 320) -> bytes:
    img = np.full((height, width, 3), 180, dtype=np.uint8)
    ok, buf = cv2.imencode(".jpg", img)
    assert ok
    return buf.tobytes()


def test_health_unhealthy_when_models_not_loaded():
    with patch.object(type(face_engine), "is_ready", new=property(lambda self: False)):
        res = client.get("/health")
    assert res.status_code == 503
    assert res.json()["status"] == "unhealthy"


def test_health_ok_when_models_loaded():
    with patch.object(type(face_engine), "is_ready", new=property(lambda self: True)):
        res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["modelsLoaded"] is True


def test_embed_rejects_unauthorized_secret():
    with patch.object(settings, "internal_secret", "super-secret-value"):
        res = client.post(
            "/embed",
            files={"photo": ("face.jpg", _make_blank_jpeg(), "image/jpeg")},
            headers={"X-Internal-Secret": "wrong-secret"},
        )
    assert res.status_code == 401


def test_embed_rejects_empty_and_invalid_image():
    with patch.object(settings, "internal_secret", ""), patch.object(
        type(face_engine), "is_ready", new=property(lambda self: True)
    ):
        # Empty file
        res_empty = client.post("/embed", files={"photo": ("empty.jpg", b"", "image/jpeg")})
        assert res_empty.status_code == 400
        assert res_empty.json()["code"] == "EMPTY_IMAGE"

        # Corrupt bytes
        res_bad = client.post("/embed", files={"photo": ("bad.jpg", b"not-an-image", "image/jpeg")})
        assert res_bad.status_code == 400
        assert res_bad.json()["code"] == "INVALID_IMAGE"


def test_embed_rejects_oversized_image():
    with patch.object(settings, "internal_secret", ""), patch.object(
        settings, "max_image_bytes", 100
    ):
        res = client.post(
            "/embed",
            files={"photo": ("big.jpg", b"x" * 101, "image/jpeg")},
        )
    assert res.status_code == 413


def test_embed_propagates_no_face_and_multi_face_errors():
    with patch.object(settings, "internal_secret", ""):
        with patch.object(
            face_engine,
            "extract_embedding",
            side_effect=FaceProcessingError(400, "NO_FACE_DETECTED", "No face detected in the image."),
        ):
            res_none = client.post("/embed", files={"photo": ("face.jpg", _make_blank_jpeg(), "image/jpeg")})
            assert res_none.status_code == 400
            assert res_none.json()["code"] == "NO_FACE_DETECTED"

        with patch.object(
            face_engine,
            "extract_embedding",
            side_effect=FaceProcessingError(400, "MULTIPLE_FACES_DETECTED", "Expected exactly 1 face."),
        ):
            res_multi = client.post("/embed", files={"photo": ("face.jpg", _make_blank_jpeg(), "image/jpeg")})
            assert res_multi.status_code == 400
            assert res_multi.json()["code"] == "MULTIPLE_FACES_DETECTED"


def test_embed_returns_128d_normalized_embedding_on_success():
    fake_vec = [1.0 / (128.0 ** 0.5)] * 128
    mock_result = FaceEmbeddingResult(
        embedding=fake_vec,
        dimension=128,
        det_score=0.9512,
        blur_variance=120.5,
        bbox=[40, 40, 140, 140],
        model_version="sface-2021dec-v1",
    )
    with patch.object(settings, "internal_secret", "test-secret"), patch.object(
        face_engine, "extract_embedding", return_value=mock_result
    ):
        res = client.post(
            "/embed",
            files={"photo": ("face.jpg", _make_blank_jpeg(), "image/jpeg")},
            headers={"X-Internal-Secret": "test-secret", "X-Request-ID": "req-123"},
        )
    assert res.status_code == 200
    body = res.json()
    assert body["success"] is True
    assert body["dimension"] == 128
    assert len(body["embedding"]) == 128
    assert body["modelVersion"] == "sface-2021dec-v1"


def test_laplacian_variance_normalizes_crop_and_distinguishes_blur():
    flat = np.full((120, 120, 3), 128, dtype=np.uint8)
    assert face_engine._laplacian_variance(flat) < settings.min_blur_variance

    # High-contrast checkerboard pattern simulates sharp facial edges
    sharp = np.zeros((160, 160, 3), dtype=np.uint8)
    sharp[::2, ::2] = 255
    assert face_engine._laplacian_variance(sharp) >= settings.min_blur_variance


def test_exposure_gate_rejects_dark_and_overexposed_crops():
    import pytest

    dark = np.full((120, 120, 3), 10, dtype=np.uint8)
    with pytest.raises(FaceProcessingError) as exc_dark:
        face_engine._check_exposure(dark)
    assert exc_dark.value.code == "TOO_DARK"

    bright = np.full((120, 120, 3), 250, dtype=np.uint8)
    with pytest.raises(FaceProcessingError) as exc_bright:
        face_engine._check_exposure(bright)
    assert exc_bright.value.code == "TOO_BRIGHT"
