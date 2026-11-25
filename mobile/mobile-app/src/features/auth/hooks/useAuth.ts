import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '../../../store/store';
import authService from '../services/authService';
import {
    loginWithGoogleThunk,
  loginWithMicrosoftThunk,
  loginWithAppleThunk,
  registerUserThunk,
  verifyRegistrationThunk,
  acceptSsoInviteThunk,
  acceptPendingInvitationThunk,
  requestOtp,
  verifyOtpLogin,
  performLogout,
  deleteAccountThunk,
  clearStatus,
  bootstrapAuth,
  updateProfileThunk,
  switchWorkspaceContextThunk,
} from '../store/authSlice';
import { useCallback } from 'react';

/**
 * Sign-in is email code, phone code or SSO; joining a community is by invitation.
 * (Password, self-registration and self-serve community creation were removed.)
 */
export const useAuth = () => {
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth?.user ?? null);
  const isAuthenticated = useSelector((state: RootState) => state.auth?.isAuthenticated ?? false);
  const isInitialized = useSelector((state: RootState) => state.auth?.isInitialized ?? false);
  const loading = useSelector((state: RootState) => state.auth?.loading ?? false);
  const error = useSelector((state: RootState) => state.auth?.error ?? null);
  const otpSent = useSelector((state: RootState) => state.auth?.otpSent ?? false);
  const token = useSelector((state: RootState) => state.auth?.token ?? null);
  const refreshToken = useSelector((state: RootState) => state.auth?.refreshToken ?? null);
  const successMsg = useSelector((state: RootState) => state.auth?.successMsg ?? null);
  const errorDetail = useSelector((state: RootState) => state.auth?.errorDetail ?? null);
  const invitationSelection = useSelector((state: RootState) => state.auth?.invitationSelection ?? null);

  const authState = {
    user,
    isAuthenticated,
    isInitialized,
    loading,
    error,
    otpSent,
    token,
    refreshToken,
    successMsg,
    errorDetail,
    invitationSelection,
  };

  
  const handleLoginWithGoogle = useCallback(
    (tokenOrPayload: string | any) => {
      const payload = typeof tokenOrPayload === 'string' ? { token: tokenOrPayload } : tokenOrPayload;
      return dispatch ? dispatch(loginWithGoogleThunk(payload)) : Promise.resolve();
    },
    [dispatch]
  );

  const handleLoginWithMicrosoft = useCallback(
    (token: string) => {
      return dispatch ? dispatch(loginWithMicrosoftThunk({ token })) : Promise.resolve();
    },
    [dispatch]
  );

  const handleLoginWithApple = useCallback(
    (payload: { token: string; nonce: string; fullName?: string }) => {
      return dispatch ? dispatch(loginWithAppleThunk(payload)) : Promise.resolve();
    },
    [dispatch]
  );

  const handleRegister = useCallback(
    (userData: any) => {
      return dispatch ? dispatch(registerUserThunk(userData)) : Promise.resolve();
    },
    [dispatch]
  );

  const handleVerifyRegistration = useCallback(
    (email: string, code: string) => {
      return dispatch ? dispatch(verifyRegistrationThunk({ email, code })) : Promise.resolve();
    },
    [dispatch]
  );

  
  const handleAcceptSsoInvite = useCallback(
    (payload: {
      inviteToken: string;
      ssoCredential?: string;
      code?: string;
      codeVerifier?: string;
      redirectUri?: string;
      clientId?: string;
      nonce?: string;
      fullName?: string;
      provider: 'google' | 'microsoft' | 'apple';
    }) => {
      return dispatch ? dispatch(acceptSsoInviteThunk(payload)) : Promise.resolve();
    },
    [dispatch]
  );

    const handleCheckOrganizationName = useCallback((name: string) => {
    return authService.checkOrganizationName(name);
  }, []);

  const handleRequestOtp = useCallback(
    (identifier: string, isEmail: boolean = false) => {
      return dispatch ? dispatch(requestOtp({ identifier, isEmail })) : Promise.resolve();
    },
    [dispatch]
  );

  const handleVerifyOtp = useCallback(
    (identifier: string, code: string, isEmail: boolean = false, inviteToken?: string) => {
      return dispatch ? dispatch(verifyOtpLogin({ identifier, code, isEmail, inviteToken })) : Promise.resolve();
    },
    [dispatch]
  );

  const handleLogout = useCallback(() => {
    return dispatch ? dispatch(performLogout()) : Promise.resolve();
  }, [dispatch]);

  const handleDeleteAccount = useCallback(() => {
    return dispatch ? dispatch(deleteAccountThunk()) : Promise.resolve();
  }, [dispatch]);

  const handleClearStatus = useCallback(() => {
    if (dispatch) dispatch(clearStatus());
  }, [dispatch]);

  const handleBootstrap = useCallback(() => {
    if (dispatch) dispatch(bootstrapAuth());
  }, [dispatch]);

  const handleUpdateProfile = useCallback(
    (payload: any) => {
      return dispatch ? dispatch(updateProfileThunk(payload)) : Promise.resolve();
    },
    [dispatch]
  );

  const handleSwitchWorkspaceContext = useCallback(
    (payload: any = {}) => {
      return dispatch(switchWorkspaceContextThunk(payload));
    },
    [dispatch]
  );

  const handleAcceptInvitation = useCallback(
    (inviteToken: string) => {
      return dispatch(acceptPendingInvitationThunk(inviteToken));
    },
    [dispatch]
  );

  return {
    ...authState,
    register: handleRegister,
    verifyRegistration: handleVerifyRegistration,
    acceptSsoInvite: handleAcceptSsoInvite,
    acceptInvitation: handleAcceptInvitation,
    checkOrganizationName: handleCheckOrganizationName,
    loginWithGoogle: handleLoginWithGoogle,
    loginWithMicrosoft: handleLoginWithMicrosoft,
    loginWithApple: handleLoginWithApple,
    requestOtp: handleRequestOtp,
    verifyOtp: handleVerifyOtp,
    
    logout: handleLogout,
    deleteAccount: handleDeleteAccount,
    clearStatus: handleClearStatus,
    bootstrap: handleBootstrap,
    updateProfile: handleUpdateProfile,
    switchWorkspaceContext: handleSwitchWorkspaceContext,
  };
};

export default useAuth;
