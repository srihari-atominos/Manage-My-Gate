import visitorFaceService from '../services/visitorFaceService';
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

describe('visitorFaceService (1-to-1 pass face verification)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('fetches enrollment status for a pass', async () => {
    (apiClient.get as jest.Mock).mockResolvedValueOnce({
      data: { data: { passId: 'pass-1', enrolled: true, sampleCount: 1, maxSamples: 2 } },
    });

    const res = await visitorFaceService.getStatus('pass-1');
    expect(apiClient.get).toHaveBeenCalledWith('/visitor-face/status/pass-1');
    expect(res.enrolled).toBe(true);
  });

  it('enrolls visitor face for a specific pass', async () => {
    (apiClient.post as jest.Mock).mockResolvedValueOnce({
      data: { data: { passId: 'pass-1', enrolled: true, sampleCount: 1, maxSamples: 2 } },
    });

    const res = await visitorFaceService.enrollPassFace('pass-1', {
      uri: 'file:///tmp/visitor.jpg',
      name: 'visitor.jpg',
      type: 'image/jpeg',
    });

    expect(apiClient.post).toHaveBeenCalledWith(
      '/visitor-face/enroll/pass-1',
      expect.any(FormData),
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    expect(res.enrolled).toBe(true);
  });

  it('verifies visitor face strictly 1-to-1 for pass-1', async () => {
    (apiClient.post as jest.Mock).mockResolvedValueOnce({
      data: {
        data: {
          passId: 'pass-1',
          enrolled: true,
          matched: true,
          confidence: 0.78,
          faceVerificationToken: 'VFACE:org:pass-1:guard:nonce:123:sig',
        },
      },
    });

    const res = await visitorFaceService.verifyPassFace('pass-1', {
      uri: 'file:///tmp/gate.jpg',
      name: 'gate.jpg',
      type: 'image/jpeg',
    });

    expect(apiClient.post).toHaveBeenCalledWith(
      '/visitor-face/verify/pass-1',
      expect.any(FormData),
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    expect(res.matched).toBe(true);
    expect(res.faceVerificationToken).toContain('VFACE:');
  });

  it('revokes visitor face profile for pass-1', async () => {
    (apiClient.delete as jest.Mock).mockResolvedValueOnce({
      data: { data: { passId: 'pass-1', revoked: true } },
    });

    const res = await visitorFaceService.revokePassFace('pass-1');
    expect(apiClient.delete).toHaveBeenCalledWith('/visitor-face/pass-1');
    expect(res.revoked).toBe(true);
  });
});
