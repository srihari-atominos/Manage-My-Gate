import hmac
import logging
import time
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse

from app.config import settings
from app.detector import FaceProcessingError, face_engine

logging.basicConfig(
    level=getattr(logging, settings.log_level.upper(), logging.INFO),
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("face-service")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        face_engine.load()
        logger.info("YuNet and SFace models loaded successfully.")
    except Exception as exc:
        logger.error("Failed to load face models on startup: %s", exc)
    yield


app = FastAPI(
    title="NAHOM Internal Face Recognition Service",
    version="1.0.0",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
    lifespan=lifespan,
)


def verify_internal_secret(
    x_internal_secret: Optional[str] = Header(default=None, alias="X-Internal-Secret"),
) -> None:
    expected = settings.internal_secret
    if not expected:
        if settings.node_env == "production":
            raise HTTPException(status_code=500, detail="FACE_SERVICE_SECRET is not configured.")
        return

    if not x_internal_secret or not hmac.compare_digest(
        x_internal_secret.encode("utf-8"), expected.encode("utf-8")
    ):
        raise HTTPException(status_code=401, detail="Unauthorized internal service request.")


@app.get("/health")
async def health():
    if not face_engine.is_ready:
        return JSONResponse(
            status_code=503,
            content={"status": "unhealthy", "modelsLoaded": False},
        )
    return {
        "status": "ok",
        "modelsLoaded": True,
        "modelVersion": face_engine.MODEL_VERSION,
        "livenessAvailable": face_engine.liveness_available,
    }


@app.post("/embed", dependencies=[Depends(verify_internal_secret)])
async def embed_face(
    request: Request,
    photo: UploadFile = File(...),
    liveness: Optional[str] = Form(default=None),
    x_request_id: Optional[str] = Header(default=None, alias="X-Request-ID"),
):
    start = time.perf_counter()
    req_id = x_request_id or "-"

    # Read up to max_image_bytes + 1 so oversized payloads fail fast without buffering huge files
    raw_bytes = await photo.read(settings.max_image_bytes + 1)
    if len(raw_bytes) > settings.max_image_bytes:
        raise HTTPException(
            status_code=413,
            detail={"code": "IMAGE_TOO_LARGE", "message": "Image exceeds maximum allowed size."},
        )

    try:
        # CPU-bound: run off the event loop so /health and queued requests keep being served.
        check_liveness = str(liveness or "").lower() in ("1", "true", "yes")
        result = await run_in_threadpool(face_engine.extract_embedding, raw_bytes, check_liveness)
    except FaceProcessingError as exc:
        elapsed_ms = round((time.perf_counter() - start) * 1000, 1)
        logger.info("reqId=%s embed rejected code=%s elapsedMs=%s", req_id, exc.code, elapsed_ms)
        return JSONResponse(
            status_code=exc.status_code,
            content={"success": False, "code": exc.code, "message": exc.message},
        )
    finally:
        await photo.close()

    elapsed_ms = round((time.perf_counter() - start) * 1000, 1)
    logger.info(
        "reqId=%s embed ok detScore=%.4f blur=%.1f elapsedMs=%.1f",
        req_id,
        result.det_score,
        result.blur_variance,
        elapsed_ms,
    )

    return {
        "success": True,
        "embedding": result.embedding,
        "dimension": result.dimension,
        "detScore": result.det_score,
        "blurVariance": result.blur_variance,
        "bbox": result.bbox,
        "modelVersion": result.model_version,
        "processingMs": elapsed_ms,
        "yaw": result.yaw,
        "liveness": {"checked": result.liveness_checked, "score": result.liveness_score},
    }
