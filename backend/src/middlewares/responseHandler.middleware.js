import { signUploadUrlsInJson } from '../utils/uploadUrlSigner.util.js';

/**
 * Middleware to attach standardized API response helpers to the response object.
 */
export const responseHandler = (req, res, next) => {
  // Every upload URL (avatars, notices, complaints, visitor photos, invoice proofs) leaves the API signed,
  // so the static /uploads guard can verify it. See uploadUrlSigner.util.js.
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    if (body === undefined || body === null || typeof body !== 'object') return originalJson(body);
    let serialised;
    try {
      const replacer = req.app?.get?.('json replacer');
      serialised = JSON.stringify(body, replacer);
    } catch {
      return originalJson(body);
    }
    if (typeof serialised !== 'string' || !serialised.includes('uploads/')) return originalJson(body);
    if (!res.getHeader('Content-Type')) res.set('Content-Type', 'application/json; charset=utf-8');
    return res.send(signUploadUrlsInJson(serialised));
  };

  /**
   * Sends a standardized success response.
   * @param {any} data - Data to send back
   * @param {string} [message='Success'] - Optional description message
   * @param {number} [statusCode=200] - HTTP status code
   */
  res.success = (data, message = 'Success', statusCode = 200) => {
    res.status(statusCode).json({
      success: true,
      message,
      data,
    });
  };

  next();
};

export default responseHandler;
