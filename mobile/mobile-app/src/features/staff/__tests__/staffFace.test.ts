import staffFaceService, { CURRENT_FACE_CONSENT_POLICY_VERSION } from '../services/staffFaceService';
import apiClient from '../../../services/apiClient';

jest.mock('../../../services/apiClient', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    delete: jest.fn(),
    defaults: { baseURL: 'https://api.example.com/api' },
  },
}));

describe('Phase 6: staffFaceService API & Consent Contracts', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('calls GET /staff-face/status/:technicianId', async () => {
    (apiClient.get as jest.Mock).mockResolvedValueOnce({
      data: { data: { technicianId: 'tech-1', enrolled: true, sampleCount: 2, maxSamples: 3 } },
    });

    const res = await staffFaceService.getStatus('tech-1');
    expect(apiClient.get).toHaveBeenCalledWith('/staff-face/status/tech-1');
    expect(res.enrolled).toBe(true);
    expect(res.sampleCount).toBe(2);
  });

  it('enforces explicit consent fields when calling POST /staff-face/enroll/:technicianId', async () => {
    (apiClient.post as jest.Mock).mockResolvedValueOnce({
      data: { data: { technicianId: 'tech-1', enrolled: true, sampleCount: 1, maxSamples: 3 } },
    });

    const res = await staffFaceService.enrollFace('tech-1', {
      uri: 'file:///tmp/face.jpg',
      name: 'face.jpg',
      type: 'image/jpeg',
    });

    expect(apiClient.post).toHaveBeenCalledTimes(1);
    const [url, formData, config] = (apiClient.post as jest.Mock).mock.calls[0];
    expect(url).toBe('/staff-face/enroll/tech-1');
    expect(config).toEqual({ headers: { 'Content-Type': 'multipart/form-data' } });
    expect(formData).toBeInstanceOf(FormData);
    expect(res.enrolled).toBe(true);
    expect(CURRENT_FACE_CONSENT_POLICY_VERSION).toBe('v1.0-2026');
  });

  it('calls POST /staff-face/identify and returns FACE verification token', async () => {
    (apiClient.post as jest.Mock).mockResolvedValueOnce({
      data: {
        data: {
          matched: true,
          ambiguous: false,
          confidence: 0.62,
          faceVerificationToken: 'FACE:org:tech:guard:nonce:123:sig',
        },
      },
    });

    const res = await staffFaceService.identifyFace({
      uri: 'file:///tmp/gate.jpg',
      name: 'gate.jpg',
      type: 'image/jpeg',
    });

    expect(apiClient.post).toHaveBeenCalledWith(
      '/staff-face/identify',
      expect.any(FormData),
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    expect(res.matched).toBe(true);
    expect(res.faceVerificationToken).toContain('FACE:');
  });

  it('calls DELETE /staff-face/:technicianId on revocation', async () => {
    (apiClient.delete as jest.Mock).mockResolvedValueOnce({
      data: { data: { technicianId: 'tech-1', revoked: true } },
    });

    const res = await staffFaceService.revokeFaceProfile('tech-1');
    expect(apiClient.delete).toHaveBeenCalledWith('/staff-face/tech-1');
    expect(res.revoked).toBe(true);
  });
});
