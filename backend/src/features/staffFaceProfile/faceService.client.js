import HttpError from '../../utils/httpError.utils.js';

const DEFAULT_TIMEOUT_MS = Number(process.env.FACE_SERVICE_TIMEOUT_MS || 4000);

/**
 * HTTP client for the internal Python FastAPI face-service (YuNet + SFace).
 */
class FaceServiceClient {
  getBaseUrl() {
    return (process.env.FACE_SERVICE_URL || 'http://face-service:8000').replace(/\/+$/, '');
  }

  /**
   * @param {{ liveness?: boolean }} [options] liveness: also run the anti-spoofing check (gate scans).
   */
  async extractEmbedding(imageBuffer, filename = 'face.jpg', requestId = '', options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

    try {
      const form = new FormData();
      form.append('photo', new Blob([imageBuffer], { type: 'image/jpeg' }), filename);
      if (options.liveness) form.append('liveness', '1');

      const headers = {};
      if (process.env.FACE_SERVICE_SECRET) {
        headers['X-Internal-Secret'] = process.env.FACE_SERVICE_SECRET;
      }
      if (requestId) {
        headers['X-Request-ID'] = String(requestId);
      }

      const response = await fetch(`${this.getBaseUrl()}/embed`, {
        method: 'POST',
        body: form,
        headers,
        signal: controller.signal,
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (response.status >= 400 && response.status < 500 && response.status !== 401 && response.status !== 403) {
          const err = new HttpError(response.status, payload.message || 'Face validation failed.');
          err.code = payload.code || 'FACE_VALIDATION_FAILED';
          throw err;
        }
        const err = new HttpError(503, 'Face recognition service is temporarily unavailable.');
        err.code = 'FACE_SERVICE_UNAVAILABLE';
        throw err;
      }

      if (!payload?.success || !Array.isArray(payload.embedding) || payload.embedding.length === 0) {
        const err = new HttpError(503, 'Invalid response from face recognition service.');
        err.code = 'FACE_SERVICE_UNAVAILABLE';
        throw err;
      }

      return payload;
    } catch (err) {
      if (err instanceof HttpError) throw err;
      const wrapped = new HttpError(
        503,
        'Face recognition service is currently unreachable. Please use QR pass or manual entry.'
      );
      wrapped.code = 'FACE_SERVICE_UNAVAILABLE';
      throw wrapped;
    } finally {
      clearTimeout(timer);
    }
  }
}

export default new FaceServiceClient();
