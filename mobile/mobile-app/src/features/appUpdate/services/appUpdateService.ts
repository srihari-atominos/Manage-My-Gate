import apiClient from '../../../services/apiClient';
import Constants from 'expo-constants';
import * as Application from 'expo-application';
import { Platform } from 'react-native';

export interface AppReleasePolicy {
  platform: string;
  applicationId: string;
  hasUpdate: boolean;
  action: 'NONE' | 'OPTIONAL' | 'MANDATORY';
  isSupported: boolean;
  latestVersion: string | null;
  latestVersionCode: number | null;
  releaseType: 'NORMAL' | 'IMPORTANT' | 'CRITICAL' | null;
  releaseNotes: string[];
  gracePeriodDays: number;
  gracePeriodDeadline: string | null;
  daysRemaining: number | null;
  minSupportedVersion: string | null;
  minSupportedVersionCode: number | null;
  storeUrl: string;
}

export const DEFAULT_PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.atominosconsulting.nahom';

export const DEFAULT_APP_STORE_URL =
  'https://apps.apple.com/app/id6809765747';

/**
 * Fetch current application release policy from the backend
 */
export const fetchAppUpdatePolicy = async (): Promise<AppReleasePolicy> => {
  const platform = Platform.OS === 'ios' ? 'ios' : 'android';
  const applicationId = Application.applicationId || 'com.atominosconsulting.nahom';
  const version = Application.nativeApplicationVersion || Constants.expoConfig?.version || '1.0.10';
  const nativeBuild = Application.nativeBuildVersion;
  const versionCode =
    Platform.OS === 'ios'
      ? Number(nativeBuild || Constants.expoConfig?.ios?.buildNumber || 27)
      : Number(nativeBuild || Constants.expoConfig?.android?.versionCode || 33);

  const response = await apiClient.get('/app-updates/policy', {
    params: {
      platform,
      applicationId,
      version,
      versionCode,
    },
  });

  const data = response?.data?.data || response?.data;
  return data as AppReleasePolicy;
};

export default {
  fetchAppUpdatePolicy,
  DEFAULT_PLAY_STORE_URL,
  DEFAULT_APP_STORE_URL,
};
