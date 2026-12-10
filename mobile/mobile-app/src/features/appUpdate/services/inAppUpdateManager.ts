import { Platform, Linking } from 'react-native';
import Constants from 'expo-constants';
import * as Application from 'expo-application';
import { DEFAULT_PLAY_STORE_URL, DEFAULT_APP_STORE_URL } from './appUpdateService';
import { compareVersions } from '../utils/versionUtils';

export type InAppUpdateKind = 'FLEXIBLE' | 'IMMEDIATE';

export interface InAppUpdateStatus {
  status:
    | 'IDLE'
    | 'DOWNLOADING'
    | 'DOWNLOADED'
    | 'INSTALLING'
    | 'INSTALLED'
    | 'FAILED'
    | 'CANCELED';
  bytesDownloaded?: number;
  totalBytesToDownload?: number;
  progressPercent?: number;
  error?: string;
}

const isExpoGo =
  (Constants as any)?.executionEnvironment === 'storeClient' ||
  (Constants as any)?.appOwnership === 'expo';

class InAppUpdateManager {
  private inAppUpdatesInstance: any = null;
  private isAvailableOnPlatform = false;
  private statusListener: ((status: InAppUpdateStatus) => void) | null = null;

  constructor() {
    this.init();
  }

  private init() {
    // Only disable in Web or Expo Go development shell
    if (Platform.OS === 'web' || isExpoGo) {
      this.isAvailableOnPlatform = false;
      return;
    }

    try {
      // Lazy load sp-react-native-in-app-updates on native devices
      const SpInAppUpdates = require('sp-react-native-in-app-updates').default;
      if (SpInAppUpdates) {
        this.inAppUpdatesInstance = new SpInAppUpdates(false);
        this.isAvailableOnPlatform = true;
      }
    } catch {
      // Direct store API fallbacks (iTunes Lookup / Market URL) will handle checks
      this.isAvailableOnPlatform = false;
    }
  }

  /**
   * Direct Apple iTunes Search API lookup for iOS.
   * Works on any iOS device/simulator without native module dependencies.
   */
  async checkAppStoreDirectly(
    curVersion: string,
    bundleId: string = 'com.atominosconsulting.nahom'
  ): Promise<{ isAvailable: boolean; storeVersion?: string }> {
    try {
      const response = await fetch(
        `https://itunes.apple.com/lookup?bundleId=${encodeURIComponent(bundleId)}&t=${Date.now()}`
      );
      if (!response.ok) {
        return { isAvailable: false };
      }
      const data = await response.json();
      if (!data.results || data.results.length === 0) {
        return { isAvailable: false };
      }
      const storeVersion = data.results[0]?.version;
      if (!storeVersion) {
        return { isAvailable: false };
      }
      const needsUpdate = compareVersions(curVersion, storeVersion) < 0;
      return {
        isAvailable: needsUpdate,
        storeVersion,
      };
    } catch (err: any) {
      console.log('[InAppUpdateManager] checkAppStoreDirectly skipped:', err?.message || err);
      return { isAvailable: false };
    }
  }

  /**
   * Check if App Store (iOS) or Google Play (Android) has an available update.
   */
  async checkStoreUpdate(): Promise<{ isAvailable: boolean; storeVersion?: string }> {
    // Development builds are run from source, not installed from the store,
    // so they should never prompt to install the store version.
    if (__DEV__) {
      return { isAvailable: false };
    }

    const curVersion =
      Application.nativeApplicationVersion ||
      Constants.expoConfig?.version ||
      '1.0.9';
    const bundleId =
      Application.applicationId ||
      'com.atominosconsulting.nahom';

    // iOS check: try native wrapper or direct iTunes Search lookup
    if (Platform.OS === 'ios') {
      if (this.isAvailableOnPlatform && this.inAppUpdatesInstance) {
        try {
          const result = await this.inAppUpdatesInstance.checkNeedsUpdate({
            curVersion,
            bundleId,
          });
          if (result?.shouldUpdate) {
            return {
              isAvailable: true,
              storeVersion: result?.storeVersion,
            };
          }
        } catch {
          // Fall through to direct iTunes search
        }
      }
      return await this.checkAppStoreDirectly(curVersion, bundleId);
    }

    // Android check: use Google Play In-App Updates engine
    if (this.isAvailableOnPlatform && this.inAppUpdatesInstance) {
      try {
        const result = await this.inAppUpdatesInstance.checkNeedsUpdate({ curVersion });
        return {
          isAvailable: Boolean(result?.shouldUpdate),
          storeVersion: result?.storeVersion,
        };
      } catch (err: any) {
        console.log('[InAppUpdateManager] Android checkStoreUpdate skipped:', err?.message || err);
        return { isAvailable: false };
      }
    }

    return { isAvailable: false };
  }

  /**
   * Backwards-compatible alias for existing callers
   */
  async checkPlayStoreUpdate(): Promise<{ isAvailable: boolean; storeVersion?: string }> {
    return this.checkStoreUpdate();
  }

  /**
   * Start store update flow:
   * On Android: Google Play In-App Updates (Flexible or Immediate)
   * On iOS: Directs user to the Apple App Store listing
   */
  async startUpdate(
    kind: InAppUpdateKind = 'FLEXIBLE',
    onStatusChange?: (status: InAppUpdateStatus) => void
  ): Promise<boolean> {
    this.statusListener = onStatusChange || null;

    // On iOS, immediate redirect to App Store
    if (Platform.OS === 'ios') {
      return await this.openStoreListing();
    }

    if (!this.isAvailableOnPlatform || !this.inAppUpdatesInstance) {
      return await this.openStoreListing();
    }

    try {
      const { IAUUpdateKind, IAUInstallStatus } = require('sp-react-native-in-app-updates');
      const updateType =
        kind === 'IMMEDIATE' ? IAUUpdateKind.IMMEDIATE : IAUUpdateKind.FLEXIBLE;

      if (kind === 'FLEXIBLE') {
        this.inAppUpdatesInstance.addStatusUpdateListener((event: any) => {
          const { status, bytesDownloaded, totalBytesToDownload } = event || {};
          let progressPercent = 0;
          if (totalBytesToDownload && totalBytesToDownload > 0) {
            progressPercent = Math.min(100, Math.round((bytesDownloaded / totalBytesToDownload) * 100));
          }

          if (status === IAUInstallStatus.DOWNLOADING) {
            this.statusListener?.({
              status: 'DOWNLOADING',
              bytesDownloaded,
              totalBytesToDownload,
              progressPercent,
            });
          } else if (status === IAUInstallStatus.DOWNLOADED) {
            this.statusListener?.({
              status: 'DOWNLOADED',
              bytesDownloaded,
              totalBytesToDownload,
              progressPercent: 100,
            });
          } else if (status === IAUInstallStatus.FAILED) {
            this.statusListener?.({
              status: 'FAILED',
              error: 'Download failed from Google Play.',
            });
          } else if (status === IAUInstallStatus.CANCELED) {
            this.statusListener?.({
              status: 'CANCELED',
            });
          }
        });
      }

      await this.inAppUpdatesInstance.startUpdate({ updateType });
      return true;
    } catch (err: any) {
      console.warn('[InAppUpdateManager] Native startUpdate failed, falling back to Store URL:', err);
      this.statusListener?.({
        status: 'FAILED',
        error: err?.message || 'Update could not start',
      });
      return await this.openStoreListing();
    }
  }

  /**
   * Complete flexible update installation on Android (restarts app)
   */
  async completeFlexibleUpdate(): Promise<void> {
    if (!this.isAvailableOnPlatform || !this.inAppUpdatesInstance) {
      return;
    }

    try {
      this.statusListener?.({ status: 'INSTALLING' });
      await this.inAppUpdatesInstance.installUpdate();
    } catch (err: any) {
      console.warn('[InAppUpdateManager] completeFlexibleUpdate failed:', err);
      await this.openStoreListing();
    }
  }

  /**
   * Direct user to the official Apple App Store or Google Play Store listing
   */
  async openStoreListing(customUrl?: string): Promise<boolean> {
    const isIOS = Platform.OS === 'ios';
    const defaultUrl = isIOS ? DEFAULT_APP_STORE_URL : DEFAULT_PLAY_STORE_URL;
    const targetUrl = customUrl || defaultUrl;
    const marketUrl = isIOS
      ? 'itms-apps://apps.apple.com/app/id6809765747'
      : 'market://details?id=com.atominosconsulting.nahom';

    try {
      const canOpenMarket = await Linking.canOpenURL(marketUrl);
      if (canOpenMarket) {
        await Linking.openURL(marketUrl);
        return true;
      }
      await Linking.openURL(targetUrl);
      return true;
    } catch (e) {
      console.warn(`[InAppUpdateManager] Failed to open ${isIOS ? 'App Store' : 'Play Store'} URL:`, e);
      return false;
    }
  }

  /**
   * Backwards-compatible alias for existing callers
   */
  async openPlayStoreListing(customUrl?: string): Promise<boolean> {
    return this.openStoreListing(customUrl);
  }
}

export const inAppUpdateManager = new InAppUpdateManager();
export default inAppUpdateManager;
