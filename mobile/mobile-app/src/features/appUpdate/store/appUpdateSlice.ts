import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Application from 'expo-application';
import appUpdateService, {
  AppReleasePolicy,
  DEFAULT_APP_STORE_URL,
  DEFAULT_PLAY_STORE_URL,
} from '../services/appUpdateService';
import inAppUpdateManager from '../services/inAppUpdateManager';
import { compareVersions } from '../utils/versionUtils';

export interface AppUpdateState {
  policy: AppReleasePolicy | null;
  isLoading: boolean;
  error: string | null;
  promptDismissed: boolean;
  lastCheckedAt: number | null;
  downloadProgress: number;
  isDownloading: boolean;
  isDownloaded: boolean;
  isOptionalModalVisible: boolean;
  isMandatoryModalVisible: boolean;
  storeUpdateAvailable: boolean;
  playStoreUpdateAvailable: boolean; // Backwards compatibility alias
}

const initialState: AppUpdateState = {
  policy: null,
  isLoading: false,
  error: null,
  promptDismissed: false,
  lastCheckedAt: null,
  downloadProgress: 0,
  isDownloading: false,
  isDownloaded: false,
  isOptionalModalVisible: false,
  isMandatoryModalVisible: false,
  storeUpdateAvailable: false,
  playStoreUpdateAvailable: false,
};

export const checkAppUpdateThunk = createAsyncThunk(
  'appUpdate/checkAppUpdate',
  async (_, { rejectWithValue }) => {
    try {
      // 1. Fetch policy from backend
      let policy: AppReleasePolicy | null = null;
      try {
        policy = await appUpdateService.fetchAppUpdatePolicy();
      } catch (policyErr: any) {
        console.log('[checkAppUpdateThunk] Backend policy fetch skipped or offline:', policyErr?.message || policyErr);
      }

      // 2. Check native Store (App Store on iOS or Google Play on Android)
      let storeAvailable = false;
      let storeVersion: string | undefined;
      try {
        const storeCheck = await inAppUpdateManager.checkStoreUpdate();
        storeAvailable = storeCheck.isAvailable;
        storeVersion = storeCheck.storeVersion;
      } catch (_) {}

      // If backend was unreachable or had no record, but the store has an update, synthesize an optional policy
      if ((!policy || !policy.hasUpdate) && storeAvailable) {
        policy = {
          platform: Platform.OS === 'ios' ? 'ios' : 'android',
          applicationId: 'com.atominosconsulting.nahom',
          hasUpdate: true,
          action: 'OPTIONAL',
          isSupported: true,
          latestVersion: storeVersion || 'Latest',
          latestVersionCode: null,
          releaseType: 'NORMAL',
          releaseNotes: ['A newer version is available in the store with performance improvements.'],
          gracePeriodDays: 0,
          gracePeriodDeadline: null,
          daysRemaining: null,
          minSupportedVersion: null,
          minSupportedVersionCode: null,
          storeUrl: Platform.OS === 'ios' ? DEFAULT_APP_STORE_URL : DEFAULT_PLAY_STORE_URL,
        };
      }

      return { policy, storeAvailable };
    } catch (err: any) {
      return rejectWithValue(err?.response?.data?.message || err?.message || 'Failed to check app update');
    }
  }
);

export const appUpdateSlice = createSlice({
  name: 'appUpdate',
  initialState,
  reducers: {
    dismissOptionalPrompt(state) {
      state.promptDismissed = true;
      state.isOptionalModalVisible = false;
      state.isDownloading = false;
    },
    showOptionalPrompt(state) {
      if (state.policy && (state.policy.hasUpdate || state.storeUpdateAvailable)) {
        state.isOptionalModalVisible = true;
      }
    },
    setDownloadProgress(state, action: PayloadAction<number>) {
      state.downloadProgress = action.payload;
      state.isDownloading = true;
    },
    setDownloadComplete(state) {
      state.isDownloading = false;
      state.isDownloaded = true;
      state.downloadProgress = 100;
    },
    resetUpdateStatus(state) {
      state.isDownloading = false;
      state.isDownloaded = false;
      state.downloadProgress = 0;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(checkAppUpdateThunk.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(checkAppUpdateThunk.fulfilled, (state, action) => {
        state.isLoading = false;
        state.lastCheckedAt = Date.now();
        state.policy = action.payload.policy;
        state.storeUpdateAvailable = action.payload.storeAvailable;
        state.playStoreUpdateAvailable = action.payload.storeAvailable;

        const policy = action.payload.policy;
        const installedVersion =
          Application.nativeApplicationVersion || Constants.expoConfig?.version || null;
        const isAlreadyUpToDate =
          Boolean(installedVersion && policy?.latestVersion) &&
          compareVersions(installedVersion!, policy!.latestVersion!) > 0;

        const hasUpdate =
          !isAlreadyUpToDate &&
          Boolean(policy?.hasUpdate || action.payload.storeAvailable);

        if (policy?.action === 'MANDATORY' && !isAlreadyUpToDate) {
          state.isMandatoryModalVisible = true;
          state.isOptionalModalVisible = false;
        } else if (hasUpdate && !state.promptDismissed) {
          state.isOptionalModalVisible = true;
          state.isMandatoryModalVisible = false;
        } else {
          state.isOptionalModalVisible = false;
          state.isMandatoryModalVisible = false;
        }
      })
      .addCase(checkAppUpdateThunk.rejected, (state, action) => {
        state.isLoading = false;
        state.error = (action.payload as string) || 'Check failed';
      });
  },
});

export const {
  dismissOptionalPrompt,
  showOptionalPrompt,
  setDownloadProgress,
  setDownloadComplete,
  resetUpdateStatus,
} = appUpdateSlice.actions;

export default appUpdateSlice.reducer;
