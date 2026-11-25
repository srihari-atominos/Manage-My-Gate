import { configureStore } from '@reduxjs/toolkit';
import authReducer, { loginWithAppleThunk } from '../store/authSlice';
import authService from '../services/authService';
import storage from '../../../utils/storage';

jest.mock('../services/authService', () => ({
  __esModule: true,
  default: {
    loginWithApple: jest.fn(),
  },
  loginWithApple: jest.fn(),
}));

const createStore = () => configureStore({ reducer: { auth: authReducer } });

describe('loginWithAppleThunk', () => {
  beforeEach(async () => {
    for (const key of ['token', 'refreshToken', 'user']) {
      await storage.removeItem(key);
    }
    jest.clearAllMocks();
  });

  it('dispatches fulfilled when authService.loginWithApple succeeds with existing user session', async () => {
    const mockUser = {
      id: 'u1',
      email: 'test@privaterelay.appleid.com',
      name: 'John Apple',
      orgId: 'org123',
      availableWorkspaces: [{ orgId: 'org123', orgName: 'Nexus Community' }],
    };

    (authService.loginWithApple as jest.Mock).mockResolvedValue({
      success: true,
      data: {
        token: 'apple-jwt-token',
        refreshToken: 'apple-refresh-token',
        user: mockUser,
        availableWorkspaces: mockUser.availableWorkspaces,
        landing: 'member',
      },
    });

    const store = createStore();
    const result = await store.dispatch(
      loginWithAppleThunk({
        token: 'apple-identity-token',
        nonce: 'random-nonce',
        fullName: 'John Apple',
        authorizationCode: 'auth-code-123',
      })
    );

    expect(authService.loginWithApple).toHaveBeenCalledWith({
      token: 'apple-identity-token',
      nonce: 'random-nonce',
      fullName: 'John Apple',
      authorizationCode: 'auth-code-123',
    });

    expect(result.type).toBe('auth/loginWithApple/fulfilled');
    expect(store.getState().auth.isAuthenticated).toBe(true);
    expect(store.getState().auth.user?.email).toBe('test@privaterelay.appleid.com');
  });

  it('handles brand-new Apple user who needs an invitation (isNewUser)', async () => {
    (authService.loginWithApple as jest.Mock).mockResolvedValue({
      success: true,
      data: {
        isNewUser: true,
        appleData: { email: 'new@privaterelay.appleid.com' },
      },
    });

    const store = createStore();
    const result = await store.dispatch(
      loginWithAppleThunk({
        token: 'apple-identity-token-new',
        nonce: 'nonce-new',
      })
    );

    expect(result.type).toBe('auth/loginWithApple/fulfilled');
    expect(store.getState().auth.isAuthenticated).toBe(false);
    expect(store.getState().auth.successMsg).toBe('Apple account verified. Please complete registration.');
  });

  it('dispatches rejected when authService.loginWithApple fails', async () => {
    (authService.loginWithApple as jest.Mock).mockRejectedValue(
      new Error('Invalid Apple identity token: jwt malformed')
    );

    const store = createStore();
    const result = await store.dispatch(
      loginWithAppleThunk({
        token: 'bad-token',
        nonce: 'nonce',
      })
    );

    expect(result.type).toBe('auth/loginWithApple/rejected');
    expect(store.getState().auth.isAuthenticated).toBe(false);
    expect(store.getState().auth.error).toBe('Invalid Apple identity token: jwt malformed');
  });
});
