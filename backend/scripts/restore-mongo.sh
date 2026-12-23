#!/bin/sh
set -eu

# Restore MongoDB from Azure Blob Storage or S3 / Cloudflare R2 / MinIO
# Usage: ./restore-mongo.sh <blob-or-s3-key>
# Example: ./restore-mongo.sh nahom-backups/nahom-20261221T020000Z.archive.gz

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <blob-or-s3-key>"
  exit 1
fi

REMOTE_KEY="$1"
TMP_DIR="/tmp/nahom-db-restore"
mkdir -p "$TMP_DIR"
LOCAL_FILE="$TMP_DIR/restore-target"

cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

if [ -n "${AZURE_BLOB_CONTAINER_URL:-}" ] && [ -n "${AZURE_BLOB_SAS_TOKEN:-}" ]; then
  BASE_URL="${AZURE_BLOB_CONTAINER_URL%/}"
  SAS_TOKEN="${AZURE_BLOB_SAS_TOKEN#\?}"
  echo "[restore-mongo] Downloading ${REMOTE_KEY} from Azure Blob Storage..."
  curl -fsS -o "$LOCAL_FILE" "${BASE_URL}/${REMOTE_KEY}?${SAS_TOKEN}"
elif [ -n "${BACKUP_S3_BUCKET:-}" ]; then
  ENDPOINT_ARGS=""
  if [ -n "${BACKUP_S3_ENDPOINT:-}" ]; then
    ENDPOINT_ARGS="--endpoint-url ${BACKUP_S3_ENDPOINT}"
  fi
  echo "[restore-mongo] Downloading s3://${BACKUP_S3_BUCKET}/${REMOTE_KEY}..."
  # shellcheck disable=SC2086
  aws s3 cp "s3://${BACKUP_S3_BUCKET}/${REMOTE_KEY}" "$LOCAL_FILE" $ENDPOINT_ARGS
else
  echo "[restore-mongo] Configure AZURE_BLOB_CONTAINER_URL + AZURE_BLOB_SAS_TOKEN or BACKUP_S3_BUCKET."
  exit 1
fi

RESTORE_FILE="$LOCAL_FILE"
case "$REMOTE_KEY" in
  *.enc)
    : "${BACKUP_ENCRYPTION_KEY:?BACKUP_ENCRYPTION_KEY required to decrypt .enc archive}"
    RESTORE_FILE="${LOCAL_FILE}.dec"
    openssl enc -d -aes-256-cbc -pbkdf2 -in "$LOCAL_FILE" -out "$RESTORE_FILE" -pass env:BACKUP_ENCRYPTION_KEY
    ;;
esac

echo "[restore-mongo] Restoring into ${MONGODB_URI:?MONGODB_URI required}..."
mongorestore --uri="${MONGODB_URI}" --archive="$RESTORE_FILE" --gzip --drop
echo "[restore-mongo] Restore completed successfully."
