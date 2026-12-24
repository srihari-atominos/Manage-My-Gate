import { parseProtectedUploadPath, verifyUploadSignature } from '../utils/uploadUrlSigner.util.js';

/**
 * Mounted ahead of express.static on /uploads and /public. Personal upload folders (avatars, notices,
 * complaints, visitors, invoices) are only served with the signed URL the API issues alongside them.
 */
export const requireSignedUpload = (decodedPath, req, res, next) => {
  const protectedUpload = parseProtectedUploadPath(decodedPath);
  if (!protectedUpload) return next();
  const { kind, filename } = protectedUpload;
  if (!filename || !verifyUploadSignature(kind, filename, req.query.exp, req.query.sig)) {
    return res.status(404).json({ success: false, message: 'Not found' });
  }
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return next();
};

export default requireSignedUpload;
