import { Platform } from 'react-native';
import visitorService from '../services/visitorService';
import apiClient from '../../../services/apiClient';

jest.mock('../../../services/apiClient', () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
  },
}));

describe('visitorService.uploadVisitorPhoto', () => {
  const originalOS = Platform.OS;
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    (Platform as any).OS = originalOS;
    global.fetch = originalFetch;
  });

  it('fetches a Blob from photoFile.uri on web when photoFile.file is absent', async () => {
    (Platform as any).OS = 'web';
    const mockBlob = new Blob(['fake-image-bytes'], { type: 'image/jpeg' });
    global.fetch = jest.fn().mockResolvedValue({
      blob: jest.fn().mockResolvedValue(mockBlob),
    }) as any;
    (apiClient.post as jest.Mock).mockResolvedValue({
      data: { photoUrl: '/uploads/visitors/vis-123.jpg' },
    });

    const result = await visitorService.uploadVisitorPhoto({
      uri: 'blob:http://localhost:8081/abc-123',
      name: 'visitor_live_1.jpg',
      type: 'image/jpeg',
    });

    expect(global.fetch).toHaveBeenCalledWith('blob:http://localhost:8081/abc-123');
    expect(apiClient.post).toHaveBeenCalledTimes(1);
    const [url, formDataArg] = (apiClient.post as jest.Mock).mock.calls[0];
    expect(url).toBe('/visitor-log/photo');
    expect(formDataArg).toBeInstanceOf(FormData);
    expect(result).toEqual({ photoUrl: '/uploads/visitors/vis-123.jpg' });
  });
});
