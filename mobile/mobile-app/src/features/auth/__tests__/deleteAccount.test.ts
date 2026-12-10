import * as SecureStore from 'expo-secure-store';
import apiClient from '../../../services/apiClient';
import { storage } from '../../../utils/storage';
import { store } from '../../../store/store';
import { deleteAccountThunk, updateTokenAndUser } from '../store/authSlice';

/** App Store Guideline 5.1.1(v): deletion must really reach the server, and must not claim success if it fails. */
describe('deleteAccountThunk', () => {
  const originalAdapter = apiClient.defaults.adapter;
  afterEach(() => {
    apiClient.defaults.adapter = originalAdapter;
  });

  beforeEach(() => {
    // The shared mock always returns a token; here an emptied store must read as empty
    (SecureStore.getItemAsync as jest.Mock).mockResolvedValue(null);
  });

  const signIn = async () => {
    store.dispatch(updateTokenAndUser({ token: 'live-token', refreshToken: 'live-refresh' }));
    await storage.setItem('token', 'live-token');
  };

  it('sends DELETE /users/me with the signed-in token, then signs out', async () => {
    await signIn();
    const seen: any[] = [];
    apiClient.defaults.adapter = async (config: any) => {
      seen.push({ url: config.url, method: config.method, auth: config.headers?.Authorization });
      return { data: { success: true }, status: 200, statusText: 'OK', headers: {}, config };
    };

    const result: any = await store.dispatch(deleteAccountThunk());

    expect(seen).toEqual([{ url: '/users/me', method: 'delete', auth: 'Bearer live-token' }]);
    expect(result.meta.requestStatus).toBe('fulfilled');
    expect((store.getState() as any).auth.token).toBeNull();
    expect(await storage.getItem('token')).toBeFalsy();
  });

  it('keeps the user signed in and reports failure when the server rejects deletion', async () => {
    await signIn();
    apiClient.defaults.adapter = async (config: any) => {
      const error: any = new Error('Server error');
      error.config = config;
      error.response = { status: 500, data: { message: 'Could not delete account' }, headers: {}, config };
      throw error;
    };

    const result: any = await store.dispatch(deleteAccountThunk());

    expect(result.meta.requestStatus).toBe('rejected');
    expect((store.getState() as any).auth.token).toBe('live-token');
  });
});
