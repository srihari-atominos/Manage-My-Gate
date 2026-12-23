import { Router } from 'express';
import isAuthenticated from '../middlewares/auth.middleware.js';
import tenantContext from '../middlewares/tenant.middleware.js';
import { generateSignedUploadUrl, isAzureBlobEnabled } from '../services/blobStorage.service.js';
import HttpError from '../utils/httpError.utils.js';

const router = Router();
const ALLOWED_KINDS = new Set(['visitors', 'complaints', 'notices', 'avatars', 'invoices', 'staff']);

router.use(isAuthenticated, tenantContext);

/**
 * Generates a short-lived Azure Blob SAS upload URL so mobile/web clients can
 * upload images/documents directly to Azure Blob Storage without passing files through Node.js.
 */
router.post('/presign', async (req, res, next) => {
  try {
    if (!isAzureBlobEnabled()) {
      throw new HttpError(503, 'Direct cloud upload is not configured; use the standard multipart upload endpoint.');
    }
    const kind = String(req.body?.kind || '').trim().toLowerCase();
    const filename = String(req.body?.filename || '').trim();
    const contentType = String(req.body?.contentType || 'application/octet-stream').trim();

    if (!ALLOWED_KINDS.has(kind)) {
      throw new HttpError(400, `Invalid upload kind. Allowed: ${Array.from(ALLOWED_KINDS).join(', ')}`);
    }
    if (!filename) {
      throw new HttpError(400, 'filename is required.');
    }

    const result = await generateSignedUploadUrl({ kind, filename, contentType });
    return res.success(result, 'Signed upload URL generated successfully');
  } catch (error) {
    return next(error);
  }
});

export default router;
