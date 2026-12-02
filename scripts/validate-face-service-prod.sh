#!/usr/bin/env bash
# ==============================================================================
# NAHOM Production Validation: Internal Face Recognition Service
# Verifies internal-only networking, healthcheck, secret auth, and resource usage.
# ==============================================================================
set -euo pipefail

BACKEND_CONTAINER="${BACKEND_CONTAINER_NAME:-nahom-backend}"
FACE_CONTAINER="${FACE_SERVICE_CONTAINER_NAME:-nahom-face-service}"

echo "[1/4] Verifying ${FACE_CONTAINER} has no exposed host ports..."
EXPOSED_PORTS="$(docker port "${FACE_CONTAINER}" || true)"
if [ -n "${EXPOSED_PORTS}" ]; then
  echo "ERROR: ${FACE_CONTAINER} has exposed ports: ${EXPOSED_PORTS}" >&2
  exit 1
fi
echo "OK: No public ports exposed."

echo "[2/4] Verifying container health status..."
HEALTH="$(docker inspect --format='{{.State.Health.Status}}' "${FACE_CONTAINER}")"
if [ "${HEALTH}" != "healthy" ]; then
  echo "ERROR: ${FACE_CONTAINER} health is '${HEALTH}' (expected 'healthy')." >&2
  exit 1
fi
echo "OK: ${FACE_CONTAINER} is healthy."

echo "[3/4] Verifying internal backend -> face-service connectivity and 401 auth..."
docker exec "${BACKEND_CONTAINER}" node -e "
  (async () => {
    const h = await fetch('http://face-service:8000/health');
    if (h.status !== 200) throw new Error('Health failed: ' + h.status);
    const body = await h.json();
    if (!body.modelsLoaded) throw new Error('Models not loaded');
    const unauth = await fetch('http://face-service:8000/embed', { method: 'POST' });
    if (unauth.status !== 401) throw new Error('Expected 401 without secret, got ' + unauth.status);
    console.log('OK: Internal /health=200 and unauthenticated /embed=401');
  })().catch((e) => { console.error(e); process.exit(1); });
"

echo "[4/4] Current CPU/RAM snapshot:"
docker stats --no-stream --format "table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.MemPerc}}" "${FACE_CONTAINER}" "${BACKEND_CONTAINER}"
