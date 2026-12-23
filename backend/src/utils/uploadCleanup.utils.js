import { deleteBlobForLocalPath } from '../services/blobStorage.service.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '../../');

/**
 * Safely deletes uploaded files inside a single allowed upload directory.
 * Uses path.basename() + boundary verification to prevent directory traversal.
 *
 * @param {string[]} urlsOrPaths
 * @param {string} allowedDirRelative - e.g. 'uploads/complaints'
 * @returns {Promise<{ deletedCount: number, failedCount: number }>}
 */
export async function deleteUploadedFiles(urlsOrPaths, allowedDirRelative) {
  if (!Array.isArray(urlsOrPaths) || urlsOrPaths.length === 0) {
    return { deletedCount: 0, failedCount: 0 };
  }

  const allowedDir = path.resolve(projectRoot, allowedDirRelative);
  const uniqueNames = [...new Set(
    urlsOrPaths
      .filter((item) => typeof item === 'string' && item.trim().length > 0)
      .map((item) => path.basename(item.trim()))
      .filter((name) => name && name !== '.' && name !== '..')
  )];

  let deletedCount = 0;
  let failedCount = 0;

  for (const filename of uniqueNames) {
    const targetPath = path.resolve(allowedDir, filename);
    if (!targetPath.startsWith(allowedDir + path.sep)) {
      failedCount += 1;
      continue;
    }
    try {
      await fs.promises.unlink(targetPath);
      deletedCount += 1;
    } catch (err) {
      if (err?.code !== 'ENOENT') {
        failedCount += 1;
      }
    }
    // The file may have been uploaded through another server: always clear the Azure copy too.
    await deleteBlobForLocalPath(targetPath);
  }

  return { deletedCount, failedCount };
}

/**
 * Deletes files in a given upload directory whose mtime is older than cutoffDate,
 * optionally preserving files for which shouldKeepFile(filename) returns true.
 *
 * @param {string} allowedDirRelative
 * @param {Date} cutoffDate
 * @param {((filename: string) => Promise<boolean> | boolean) | null} [shouldKeepFile=null]
 * @returns {Promise<{ deletedCount: number, skippedCount: number }>}
 */
export async function purgeOlderFilesInDir(allowedDirRelative, cutoffDate, shouldKeepFile = null) {
  const allowedDir = path.resolve(projectRoot, allowedDirRelative);
  if (!fs.existsSync(allowedDir)) {
    return { deletedCount: 0, skippedCount: 0 };
  }

  const cutoffMs = cutoffDate.getTime();
  const entries = await fs.promises.readdir(allowedDir, { withFileTypes: true });
  let deletedCount = 0;
  let skippedCount = 0;

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const targetPath = path.resolve(allowedDir, entry.name);
    if (!targetPath.startsWith(allowedDir + path.sep)) continue;

    try {
      const stats = await fs.promises.stat(targetPath);
      if (stats.mtimeMs >= cutoffMs) continue;

      if (shouldKeepFile && (await shouldKeepFile(entry.name))) {
        skippedCount += 1;
        continue;
      }

      await fs.promises.unlink(targetPath);
      await deleteBlobForLocalPath(targetPath);
      deletedCount += 1;
    } catch (err) {
      if (err?.code !== 'ENOENT') {
        skippedCount += 1;
      }
    }
  }

  return { deletedCount, skippedCount };
}
