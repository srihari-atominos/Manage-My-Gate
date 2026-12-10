import { compareVersions, calculateRemainingDays } from '../utils/versionUtils';
import appUpdateReducer, {
  checkAppUpdateThunk,
  dismissOptionalPrompt,
  showOptionalPrompt,
  setDownloadProgress,
  setDownloadComplete,
  resetUpdateStatus,
  AppUpdateState,
} from '../store/appUpdateSlice';
import { inAppUpdateManager } from '../services/inAppUpdateManager';
import { Linking, Platform } from 'react-native';
import apiClient from '../../../services/apiClient';

jest.mock('../../../services/apiClient');
jest.mock('expo-constants', () => ({
  expoConfig: {
    version: '1.0.8',
    android: {
      versionCode: 30,
    },
  },
  executionEnvironment: 'bare',
}));

describe('AppUpdate — Version Utilities', () => {
  it('correctly compares version numbers (1.10.0 > 1.9.0)', () => {
    expect(compareVersions('1.10.0', '1.9.0')).toBeGreaterThan(0);
    expect(compareVersions('1.9.0', '1.10.0')).toBeLessThan(0);
    expect(compareVersions('1.0.8', '1.0.8')).toBe(0);
    expect(compareVersions('2.0.0', '1.99.9')).toBeGreaterThan(0);
  });

  it('calculates remaining days in grace period accurately', () => {
    const futureDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
    expect(calculateRemainingDays(futureDate)).toBe(5);

    const pastDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    expect(calculateRemainingDays(pastDate)).toBe(0);

    expect(calculateRemainingDays(null)).toBe(0);
  });
});

const initialSliceState: AppUpdateState = {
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
  playStoreUpdateAvailable: false,
  storeUpdateAvailable: false,
};

describe('AppUpdate — Redux Slice & State Transitions', () => {

  it('handles optional prompt dismissal', () => {
    const activeState: AppUpdateState = {
      ...initialSliceState,
      isOptionalModalVisible: true,
      promptDismissed: false,
    };

    const nextState = appUpdateReducer(activeState, dismissOptionalPrompt());
    expect(nextState.isOptionalModalVisible).toBe(false);
    expect(nextState.promptDismissed).toBe(true);
  });

  it('handles download progress updates', () => {
    const nextState = appUpdateReducer(initialSliceState, setDownloadProgress(45));
    expect(nextState.isDownloading).toBe(true);
    expect(nextState.downloadProgress).toBe(45);
  });

  it('handles download complete transition', () => {
    const downloadingState: AppUpdateState = {
      ...initialSliceState,
      isDownloading: true,
      downloadProgress: 75,
    };

    const nextState = appUpdateReducer(downloadingState, setDownloadComplete());
    expect(nextState.isDownloading).toBe(false);
    expect(nextState.isDownloaded).toBe(true);
    expect(nextState.downloadProgress).toBe(100);
  });

  it('resets update status after install or cancel', () => {
    const downloadedState: AppUpdateState = {
      ...initialSliceState,
      isDownloaded: true,
      downloadProgress: 100,
    };

    const nextState = appUpdateReducer(downloadedState, resetUpdateStatus());
    expect(nextState.isDownloaded).toBe(false);
    expect(nextState.downloadProgress).toBe(0);
  });

  it('displays optional modal when policy is OPTIONAL and hasUpdate=true', () => {
    const mockPolicyPayload = {
      policy: {
        platform: 'android',
        applicationId: 'com.atominosconsulting.nahom',
        hasUpdate: true,
        action: 'OPTIONAL' as const,
        isSupported: true,
        latestVersion: '1.2.0',
        latestVersionCode: 32,
        releaseType: 'NORMAL' as const,
        releaseNotes: ['Feature improvements'],
        gracePeriodDays: 0,
        gracePeriodDeadline: null,
        daysRemaining: null,
        minSupportedVersion: null,
        minSupportedVersionCode: null,
        storeUrl: 'https://play.google.com/store/apps/details?id=com.atominosconsulting.nahom',
      },
      playStoreAvailable: true,
    };

    const action = {
      type: checkAppUpdateThunk.fulfilled.type,
      payload: mockPolicyPayload,
    };

    const nextState = appUpdateReducer(initialSliceState, action);
    expect(nextState.isOptionalModalVisible).toBe(true);
    expect(nextState.isMandatoryModalVisible).toBe(false);
    expect(nextState.policy?.latestVersion).toBe('1.2.0');
  });

  it('displays mandatory blocking modal when policy is MANDATORY', () => {
    const mockCriticalPayload = {
      policy: {
        platform: 'android',
        applicationId: 'com.atominosconsulting.nahom',
        hasUpdate: true,
        action: 'MANDATORY' as const,
        isSupported: false,
        latestVersion: '1.2.0',
        latestVersionCode: 32,
        releaseType: 'CRITICAL' as const,
        releaseNotes: ['Critical security upgrade'],
        gracePeriodDays: 0,
        gracePeriodDeadline: null,
        daysRemaining: 0,
        minSupportedVersion: null,
        minSupportedVersionCode: null,
        storeUrl: 'https://play.google.com/store/apps/details?id=com.atominosconsulting.nahom',
      },
      playStoreAvailable: true,
    };

    const action = {
      type: checkAppUpdateThunk.fulfilled.type,
      payload: mockCriticalPayload,
    };

    const nextState = appUpdateReducer(initialSliceState, action);
    expect(nextState.isMandatoryModalVisible).toBe(true);
    expect(nextState.isOptionalModalVisible).toBe(false);
  });

  it('handles backend service failure gracefully (fails open without crashing)', () => {
    const action = {
      type: checkAppUpdateThunk.rejected.type,
      payload: 'Network Error',
    };

    const nextState = appUpdateReducer(initialSliceState, action);
    expect(nextState.isLoading).toBe(false);
    expect(nextState.error).toBe('Network Error');
    expect(nextState.isMandatoryModalVisible).toBe(false);
    expect(nextState.isOptionalModalVisible).toBe(false);
  });
});

describe('AppUpdate — InAppUpdateManager Fallbacks', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('opens Google Play Store URL when native update is not available on platform or in dev', async () => {
    const origPlatform = Platform.OS;
    Object.defineProperty(Platform, 'OS', { get: () => 'android' });
    const openUrlSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as any);
    jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(false as any);

    try {
      const opened = await inAppUpdateManager.openPlayStoreListing('https://play.google.com/store/apps/details?id=com.atominosconsulting.nahom');
      expect(opened).toBe(true);
      expect(openUrlSpy).toHaveBeenCalledWith('https://play.google.com/store/apps/details?id=com.atominosconsulting.nahom');
    } finally {
      Object.defineProperty(Platform, 'OS', { get: () => origPlatform });
    }
  });

  it('triggers optional update modal when storeAvailable is true on iOS even if policy hasUpdate is false', () => {
    const mockStoreOnlyPayload = {
      policy: {
        platform: 'ios',
        applicationId: 'com.atominosconsulting.nahom',
        hasUpdate: false, // Backend has no release registered yet
        action: 'NONE' as const,
        isSupported: true,
        latestVersion: null,
        latestVersionCode: null,
        releaseType: null,
        releaseNotes: [],
        gracePeriodDays: 0,
        gracePeriodDeadline: null,
        daysRemaining: null,
        minSupportedVersion: null,
        minSupportedVersionCode: null,
        storeUrl: 'https://apps.apple.com/app/id6809765747',
      },
      storeAvailable: true, // Apple App Store has approved version 1.1.0!
    };

    const action = {
      type: checkAppUpdateThunk.fulfilled.type,
      payload: mockStoreOnlyPayload,
    };

    const nextState = appUpdateReducer(initialSliceState, action);
    expect(nextState.isOptionalModalVisible).toBe(true);
    expect(nextState.storeUpdateAvailable).toBe(true);
  });

  it('checkAppStoreDirectly compares version against iTunes Search API response correctly', async () => {
    const originalFetch = global.fetch;
    try {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          results: [{ version: '1.2.0' }],
        }),
      } as any);

      const res = await inAppUpdateManager.checkAppStoreDirectly('1.0.9', 'com.atominosconsulting.nahom');
      expect(res.isAvailable).toBe(true);
      expect(res.storeVersion).toBe('1.2.0');

      const resUpToDate = await inAppUpdateManager.checkAppStoreDirectly('1.2.0', 'com.atominosconsulting.nahom');
      expect(resUpToDate.isAvailable).toBe(false);
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('opens Apple App Store URL on iOS', async () => {
    const origPlatform = Platform.OS;
    Object.defineProperty(Platform, 'OS', { get: () => 'ios' });
    const openUrlSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as any);
    jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(true as any);

    try {
      const opened = await inAppUpdateManager.openStoreListing();
      expect(opened).toBe(true);
      expect(openUrlSpy).toHaveBeenCalledWith('itms-apps://apps.apple.com/app/id6809765747');
    } finally {
      Object.defineProperty(Platform, 'OS', { get: () => origPlatform });
    }
  });

  it('does not show popup when installed version is already newer than policy latestVersion', () => {
    const mockUpToDatePayload = {
      policy: {
        platform: 'android',
        applicationId: 'com.atominosconsulting.nahom',
        hasUpdate: true,
        action: 'OPTIONAL' as const,
        isSupported: true,
        latestVersion: '1.0.7',
        latestVersionCode: 29,
        releaseType: 'NORMAL' as const,
        releaseNotes: [],
        gracePeriodDays: 0,
        gracePeriodDeadline: null,
        daysRemaining: null,
        minSupportedVersion: null,
        minSupportedVersionCode: null,
        storeUrl: 'https://play.google.com/store/apps/details?id=com.atominosconsulting.nahom',
      },
      storeAvailable: true,
    };

    const nextState = appUpdateReducer(initialSliceState, {
      type: checkAppUpdateThunk.fulfilled.type,
      payload: mockUpToDatePayload,
    });
    expect(nextState.isOptionalModalVisible).toBe(false);
    expect(nextState.isMandatoryModalVisible).toBe(false);
  });

  it('startUpdate redirects to Google Play Store on Android and App Store on iOS', async () => {
    const origPlatform = Platform.OS;
    const openUrlSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as any);
    jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(false as any);

    try {
      Object.defineProperty(Platform, 'OS', { get: () => 'android' });
      await inAppUpdateManager.startUpdate('FLEXIBLE');
      expect(openUrlSpy).toHaveBeenCalledWith(
        'https://play.google.com/store/apps/details?id=com.atominosconsulting.nahom'
      );

      openUrlSpy.mockClear();
      Object.defineProperty(Platform, 'OS', { get: () => 'ios' });
      await inAppUpdateManager.startUpdate('FLEXIBLE', undefined, 'https://play.google.com/store/apps/details?id=com.atominosconsulting.nahom');
      expect(openUrlSpy).toHaveBeenCalledWith('https://apps.apple.com/app/id6809765747');
    } finally {
      Object.defineProperty(Platform, 'OS', { get: () => origPlatform });
    }
  });
});
