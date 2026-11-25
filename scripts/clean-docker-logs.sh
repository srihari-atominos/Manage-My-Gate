#!/bin/sh
# ==============================================================================
# Nahom (Manage-My-Gate) - Automated Docker Container Log Pruning Script
# Truncates Docker container json-log files older than 30 days (or specified days).
# Usage: ./clean-docker-logs.sh [DAYS]
# ==============================================================================

set -e

RETENTION_DAYS="${1:-30}"
CONTAINERS_DIR="${2:-/var/lib/docker/containers}"

echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Starting Docker container log cleanup..."
echo "  Retention Window : Older than ${RETENTION_DAYS} days"
echo "  Target Directory : ${CONTAINERS_DIR}"

if [ ! -d "${CONTAINERS_DIR}" ]; then
  echo "WARN: Docker containers directory ${CONTAINERS_DIR} not found on this host. Skipping."
  exit 0
fi

LOG_COUNT=0
TOTAL_BYTES_CLEARED=0

for log_file in $(find "${CONTAINERS_DIR}" -type f -name "*-json.log" -mtime +"${RETENTION_DAYS}" 2>/dev/null || true); do
  if [ -f "${log_file}" ]; then
    FILE_SIZE=$(wc -c < "${log_file}" 2>/dev/null || echo 0)
    truncate -s 0 "${log_file}" 2>/dev/null || true
    LOG_COUNT=$((LOG_COUNT + 1))
    TOTAL_BYTES_CLEARED=$((TOTAL_BYTES_CLEARED + FILE_SIZE))
    echo "  Cleaned: ${log_file} (${FILE_SIZE} bytes truncated)"
  fi
done

echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Docker log cleanup completed. Truncated ${LOG_COUNT} file(s), reclaimed ${TOTAL_BYTES_CLEARED} bytes."
exit 0
