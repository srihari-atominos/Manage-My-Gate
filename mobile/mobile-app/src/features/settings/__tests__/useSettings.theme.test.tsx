import { act, renderHook } from '@testing-library/react-native';
import { useSettings } from '../hooks/useSettings';

const mockSetColorScheme = jest.fn();
const mockGetItem = jest.fn();
const mockSetItem = jest.fn().mockResolvedValue(undefined);

jest.mock('nativewind', () => ({
  useColorScheme: () => ({ colorScheme: 'light', setColorScheme: mockSetColorScheme }),
}));
jest.mock('../../../utils/storage', () => ({
  __esModule: true,
  default: {
    getItem: (...a: any[]) => mockGetItem(...a),
    setItem: (...a: any[]) => mockSetItem(...a),
    removeItem: jest.fn().mockResolvedValue(undefined),
  },
}));
jest.mock('../../auth/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
jest.mock('../../notification/services/deviceTokenService', () => ({ __esModule: true, default: {} }));
jest.mock('../../notification/services/pushNotificationService', () => ({
  __esModule: true,
  default: {},
  setPushNotificationEnabled: jest.fn(),
  registerForPushNotificationsAsync: jest.fn(),
}));
jest.mock('../../../services/apiClient', () => ({ __esModule: true, default: {} }));

describe('useSettings theme handling', () => {
  beforeEach(() => {
    mockSetColorScheme.mockClear();
    mockGetItem.mockReset().mockImplementation(async (k: string) => (k === 'theme_preference' ? 'dark' : null));
    mockSetItem.mockClear();
  });

  it('restores saved settings once, however many screens use the hook', async () => {
    const a = await renderHook(() => useSettings());
    const b = await renderHook(() => useSettings());
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
    const themeReads = mockGetItem.mock.calls.filter((c) => c[0] === 'theme_preference').length;
    expect(themeReads).toBe(1);
    expect(a.result.current.themeMode).toBe('dark');
    expect(b.result.current.themeMode).toBe('dark');
    // the root layout owns applying the saved scheme at startup, so the hook must not re-apply it
    expect(mockSetColorScheme).not.toHaveBeenCalled();
  });

  it.each(['light', 'dark', 'system'] as const)('choosing %s applies and saves it', async (mode) => {
    const r = await renderHook(() => useSettings());
    await act(async () => {
      await new Promise((res) => setTimeout(res, 20));
    });
    await act(async () => {
      await r.result.current.setThemeMode(mode);
    });
    expect(mockSetColorScheme).toHaveBeenCalledWith(mode);
    expect(mockSetItem).toHaveBeenCalledWith('theme_preference', mode);
    expect(r.result.current.themeMode).toBe(mode);
  });
});
