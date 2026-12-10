import { getImageUrl } from '../imageUrl';

jest.mock('../../services/apiClient', () => ({
  __esModule: true,
  default: { defaults: { baseURL: 'https://api.example.com/api/v1' } },
  PRODUCTION_API_URL: 'https://api.example.com/api/v1',
}));

describe('getImageUrl', () => {
  it('makes server-relative paths absolute (with or without a leading slash)', () => {
    expect(getImageUrl('uploads/avatars/a.jpg')).toBe('https://api.example.com/uploads/avatars/a.jpg');
    expect(getImageUrl('/uploads/avatars/a.jpg')).toBe('https://api.example.com/uploads/avatars/a.jpg');
  });
  it('leaves absolute and local URIs alone', () => {
    expect(getImageUrl('https://x.com/a.jpg')).toBe('https://x.com/a.jpg');
    expect(getImageUrl('file:///tmp/a.jpg')).toBe('file:///tmp/a.jpg');
    expect(getImageUrl('data:image/png;base64,AA')).toBe('data:image/png;base64,AA');
  });
  it('returns empty string for empty input', () => {
    expect(getImageUrl(null)).toBe('');
    expect(getImageUrl('  ')).toBe('');
  });
});
