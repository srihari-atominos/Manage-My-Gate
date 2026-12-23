#!/bin/sh
set -eu

# Automated Off-Site MongoDB Backup Script
# Supports:
#   1. Azure Blob Storage (set AZURE_BLOB_CONTAINER_URL + AZURE_BLOB_SAS_TOKEN)
#   2. S3-compatible storage (AWS S3 / Cloudflare R2 / MinIO — set BACKUP_S3_BUCKET)
#
# Required env: MONGODB_URI, plus either (AZURE_BLOB_CONTAINER_URL & AZURE_BLOB_SAS_TOKEN) or BACKUP_S3_BUCKET
# Optional env: BACKUP_PREFIX (default: nahom-backups), BACKUP_RETENTION_DAYS (default: 14),
#               BACKUP_ENCRYPTION_KEY, BACKUP_ALERT_WEBHOOK_URL, BACKUP_S3_ENDPOINT

TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
PREFIX="${BACKUP_PREFIX:-${BACKUP_S3_PREFIX:-nahom-backups}}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
TMP_DIR="/tmp/nahom-db-backup"
mkdir -p "$TMP_DIR"

ARCHIVE_FILE="$TMP_DIR/nahom-${TIMESTAMP}.archive.gz"
UPLOAD_FILE="$ARCHIVE_FILE"
FILE_NAME="nahom-${TIMESTAMP}.archive.gz"
REMOTE_KEY="${PREFIX}/${FILE_NAME}"

notify_webhook() {
  status="$1"
  msg="$2"
  if [ -n "${BACKUP_ALERT_WEBHOOK_URL:-}" ]; then
    curl -sS -X POST -H "Content-Type: application/json" \
      -d "{\"text\":\"[Nahom DB Backup] ${status}: ${msg}\"}" \
      "$BACKUP_ALERT_WEBHOOK_URL" >/dev/null 2>&1 || true
  fi
}

cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

HAS_AZURE=0
HAS_S3=0
if [ -n "${AZURE_BLOB_CONTAINER_URL:-}" ] && [ -n "${AZURE_BLOB_SAS_TOKEN:-}" ]; then
  HAS_AZURE=1
fi
if [ -n "${BACKUP_S3_BUCKET:-}" ]; then
  HAS_S3=1
fi

if [ "$HAS_AZURE" -eq 0 ] && [ "$HAS_S3" -eq 0 ]; then
  echo "[backup-mongo] Neither Azure Blob nor S3 backup destination is configured; skipping."
  exit 0
fi

echo "[backup-mongo] Starting mongodump at ${TIMESTAMP}..."
if ! mongodump --uri="${MONGODB_URI}" --oplog --archive="$ARCHIVE_FILE" --gzip; then
  notify_webhook "FAILED" "mongodump failed at ${TIMESTAMP}"
  exit 1
fi

if [ -n "${BACKUP_ENCRYPTION_KEY:-}" ]; then
  ENC_FILE="${ARCHIVE_FILE}.enc"
  openssl enc -aes-256-cbc -salt -pbkdf2 -in "$ARCHIVE_FILE" -out "$ENC_FILE" -pass env:BACKUP_ENCRYPTION_KEY
  UPLOAD_FILE="$ENC_FILE"
  FILE_NAME="${FILE_NAME}.enc"
  REMOTE_KEY="${REMOTE_KEY}.enc"
fi

# --- 1. Azure Blob Storage Upload ---
if [ "$HAS_AZURE" -eq 1 ]; then
  BASE_URL="${AZURE_BLOB_CONTAINER_URL%/}"
  SAS_TOKEN="${AZURE_BLOB_SAS_TOKEN#\?}"
  BLOB_URL="${BASE_URL}/${REMOTE_KEY}?${SAS_TOKEN}"

  echo "[backup-mongo] Uploading ${REMOTE_KEY} to Azure Blob Storage..."
  if ! curl -fsS -X PUT \
    -H "x-ms-blob-type: BlockBlob" \
    -H "Content-Type: application/octet-stream" \
    --upload-file "$UPLOAD_FILE" \
    "$BLOB_URL"; then
    notify_webhook "FAILED" "Azure Blob upload failed for ${REMOTE_KEY}"
    exit 1
  fi

  # Prune expired blobs older than RETENTION_DAYS if container list/delete SAS permissions are present
  CUTOFF_COMPACT="$(date -u -d "@$(($(date +%s) - RETENTION_DAYS * 86400))" +%Y%m%d 2>/dev/null || true)"
  if [ -n "$CUTOFF_COMPACT" ]; then
    LIST_URL="${BASE_URL}?restype=container&comp=list&prefix=${PREFIX}/&${SAS_TOKEN}"
    LIST_XML="$(curl -fsS "$LIST_URL" 2>/dev/null || true)"
    if [ -n "$LIST_XML" ]; then
      echo "$LIST_XML" | tr '<' '\n' | awk -F'>' '/^Name>/{print $2}' | while read -r blob_name; do
        blob_date="$(echo "$blob_name" | sed -n 's/.*nahom-\([0-9]\{8\}\)T.*/\1/p')"
        if [ -n "$blob_date" ] && [ "$blob_date" -lt "$CUTOFF_COMPACT" ] 2>/dev/null; then
          echo "[backup-mongo] Pruning expired Azure blob: ${blob_name}"
          curl -fsS -X DELETE "${BASE_URL}/${blob_name}?${SAS_TOKEN}" >/dev/null 2>&1 || true
        fi
      done
    fi
  fi

  echo "[backup-mongo] Azure Blob backup completed: ${REMOTE_KEY}"
  notify_webhook "SUCCESS" "Azure Blob uploaded ${REMOTE_KEY}"
fi

# --- 2. S3 / R2 Storage Upload ---
if [ "$HAS_S3" -eq 1 ]; then
  ENDPOINT_ARGS=""
  if [ -n "${BACKUP_S3_ENDPOINT:-}" ]; then
    ENDPOINT_ARGS="--endpoint-url ${BACKUP_S3_ENDPOINT}"
  fi

  echo "[backup-mongo] Uploading ${REMOTE_KEY} to s3://${BACKUP_S3_BUCKET}/..."
  # shellcheck disable=SC2086
  if ! aws s3 cp "$UPLOAD_FILE" "s3://${BACKUP_S3_BUCKET}/${REMOTE_KEY}" $ENDPOINT_ARGS --only-show-errors; then
    notify_webhook "FAILED" "S3 upload failed for ${REMOTE_KEY}"
    exit 1
  fi

  CUTOFF_DATE="$(date -u -d "@$(($(date +%s) - RETENTION_DAYS * 86400))" +%Y-%m-%d 2>/dev/null || true)"
  if [ -n "$CUTOFF_DATE" ]; then
    # shellcheck disable=SC2086
    aws s3 ls "s3://${BACKUP_S3_BUCKET}/${PREFIX}/" $ENDPOINT_ARGS | while read -r fdate _ftime _fsize fname; do
      if [ -n "${fname:-}" ] && [ "$fdate" \< "$CUTOFF_DATE" ]; then
        echo "[backup-mongo] Pruning expired S3 backup: ${fname}"
        # shellcheck disable=SC2086
        aws s3 rm "s3://${BACKUP_S3_BUCKET}/${PREFIX}/${fname}" $ENDPOINT_ARGS --only-show-errors || true
      fi
    done
  fi

  echo "[backup-mongo] S3 backup completed: s3://${BACKUP_S3_BUCKET}/${REMOTE_KEY}"
  notify_webhook "SUCCESS" "S3 uploaded ${REMOTE_KEY}"
fi
