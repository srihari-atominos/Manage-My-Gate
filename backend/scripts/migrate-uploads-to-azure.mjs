import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { BlobServiceClient, StorageSharedKeyCredential } from '@azure/storage-blob';
import {
  isAzureBlobEnabled,
  blobKeyForLocalPath,
  isPrivateBlobKey,
  uploadLocalFileToBlob,
} from '../src/services/blobStorage.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(backendRoot, '.env') });

const MIME_MAP = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.pdf': 'application/pdf',
  '.csv': 'text/csv',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.json': 'application/json',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.txt': 'text/plain',
};

// Scratch folders created by the automated tests; never real user data.
const SKIP_DIRS = new Set(['test_boundary', 'test_cleanup', 'test_magic']);

const args = new Set(process.argv.slice(2));
const dryRun = args.has('--dry-run');
const overwrite = args.has('--overwrite');
const deleteLocal = args.has('--delete-local');

async function walkFiles(dir) {
  const results = [];
  let entries = [];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      results.push(...(await walkFiles(full)));
    } else if (entry.isFile() && entry.name !== '.gitkeep') {
      results.push(full);
    }
  }
  return results;
}

async function main() {
  if (!dryRun && !isAzureBlobEnabled()) {
    console.error('[migrate-azure] AZURE_STORAGE_CONNECTION_STRING (or account name/key) is not set in backend/.env');
    process.exit(1);
  }

  const containerName = process.env.AZURE_STORAGE_CONTAINER || 'nahom-uploads';
  let containerClient = null;
  if (!dryRun && !overwrite) {
    // Same two credential styles the live service accepts, so "skip files already in Azure" always works.
    if (process.env.AZURE_STORAGE_CONNECTION_STRING) {
      containerClient = BlobServiceClient.fromConnectionString(process.env.AZURE_STORAGE_CONNECTION_STRING).getContainerClient(containerName);
    } else {
      const account = process.env.AZURE_STORAGE_ACCOUNT_NAME;
      const credential = new StorageSharedKeyCredential(account, process.env.AZURE_STORAGE_ACCOUNT_KEY);
      containerClient = new BlobServiceClient(`https://${account}.blob.core.windows.net`, credential).getContainerClient(containerName);
    }
  }

  // The three places the backend writes uploads to. Keys come from blobKeyForLocalPath(), the same
  // mapping live uploads, deletes and restores use, so migrated files are found by the running app.
  const roots = [
    path.join(backendRoot, 'uploads'),
    path.join(backendRoot, 'public', 'uploads'),
    path.join(backendRoot, 'private', 'uploads'),
  ];
  const seenKeys = new Set();
  let uploaded = 0;
  let skipped = 0;
  let failed = 0;

  for (const root of roots) {
    const files = await walkFiles(root);
    for (const filePath of files) {
      const blobKey = blobKeyForLocalPath(filePath);
      if (!blobKey) continue;
      // uploads/avatars and public/uploads/avatars hold the same file: migrate each key once.
      if (seenKeys.has(blobKey)) continue;
      seenKeys.add(blobKey);
      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_MAP[ext] || 'application/octet-stream';

      if (dryRun) {
        console.log(`[dry-run] Would upload ${filePath} -> ${blobKey}${isPrivateBlobKey(blobKey) ? ' [private]' : ''} (${contentType})`);
        uploaded += 1;
        continue;
      }

      try {
        if (containerClient && !overwrite) {
          const exists = await containerClient.getBlockBlobClient(blobKey).exists();
          if (exists) {
            skipped += 1;
            continue;
          }
        }

        await uploadLocalFileToBlob(filePath, blobKey, contentType);
        // Private files (expenses, issue reports, receipts, staff photos) are read from local disk by some
        // features, so their local copy is always kept even with --delete-local.
        if (deleteLocal && process.env.AZURE_BLOB_DELETE_LOCAL !== 'true' && !isPrivateBlobKey(blobKey)) {
          await fs.unlink(filePath).catch(() => {});
        }
        uploaded += 1;
        if (uploaded % 50 === 0) {
          console.log(`[migrate-azure] Uploaded ${uploaded} files so far...`);
        }
      } catch (err) {
        failed += 1;
        console.error(`[migrate-azure] Failed ${blobKey}: ${err.message}`);
      }
    }
  }

  console.log(`[migrate-azure] Done. uploaded=${uploaded}, skipped=${skipped}, failed=${failed}`);
  if (failed > 0) process.exit(1);
}

main();
