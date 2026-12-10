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
            if (result?.storeVersion && compareVersions(curVersion, String(result.storeVersion)) >= 0) {
              return { isAvailable: false, storeVersion: result.storeVersion };
            }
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
        const shouldUpdate = Boolean(result?.shouldUpdate);
        if (shouldUpdate && result?.storeVersion && compareVersions(curVersion, String(result.storeVersion)) >= 0) {
          return {
            isAvailable: false,
            storeVersion: result.storeVersion,
          };
        }
        return {
          isAvailable: shouldUpdate,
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
   * Uses Google Play In-App Updates on Android when available, falling back to
   * Google Play Store (com.android.vending) or Apple App Store listing.
   */
  async startUpdate(
    kind: InAppUpdateKind = 'FLEXIBLE',
    onStatusChange?: (status: InAppUpdateStatus) => void,
    customUrl?: string
  ): Promise<boolean> {
    this.statusListener = onStatusChange || null;

    if (Platform.OS === 'android' && this.isAvailableOnPlatform && this.inAppUpdatesInstance) {
      try {
        const curVersion =
          Application.nativeApplicationVersion ||
          Constants.expoConfig?.version ||
          '1.0.9';
        const check = await this.inAppUpdatesInstance.checkNeedsUpdate({ curVersion });
        if (check?.shouldUpdate) {
          const { IAUUpdateKind, IAUInstallStatus } = require('sp-react-native-in-app-updates');
          const updateType =
            kind === 'IMMEDIATE' ? IAUUpdateKind?.IMMEDIATE ?? 1 : IAUUpdateKind?.FLEXIBLE ?? 0;

          if (typeof this.inAppUpdatesInstance.addStatusListener === 'function') {
            this.inAppUpdatesInstance.addStatusListener((event: any) => {
              const status = event?.status;
              if (status === IAUInstallStatus?.DOWNLOADING) {
                const total = Number(event?.totalBytesToDownload || 0);
                const downloaded = Number(event?.bytesDownloaded || 0);
                const progressPercent = total > 0 ? Math.min(100, Math.round((downloaded / total) * 100)) : 0;
                this.statusListener?.({ status: 'DOWNLOADING', bytesDownloaded: downloaded, totalBytesToDownload: total, progressPercent });
              } else if (status === IAUInstallStatus?.DOWNLOADED) {
                this.statusListener?.({ status: 'DOWNLOADED', progressPercent: 100 });
              } else if (status === IAUInstallStatus?.INSTALLING) {
                this.statusListener?.({ status: 'INSTALLING' });
              } else if (status === IAUInstallStatus?.INSTALLED) {
                this.statusListener?.({ status: 'INSTALLED' });
              } else if (status === IAUInstallStatus?.CANCELED) {
                this.statusListener?.({ status: 'CANCELED' });
              } else if (status === IAUInstallStatus?.FAILED) {
                this.statusListener?.({ status: 'FAILED' });
              }
            });
          }

          await this.inAppUpdatesInstance.startUpdate({ updateType });
          return true;
        }
      } catch (err: any) {
        console.log('[InAppUpdateManager] Native Play In-App Update unavailable, falling back to Play Store:', err?.message || err);
      }
    }

    return await this.openStoreListing(customUrl);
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
   * Direct user to the official Apple App Store or Google Play Store listing.
   * On Android, explicitly targets com.android.vending so OEM stores (e.g., Vivo V-Appstore)
   * cannot hijack generic market:// intents.
   */
  async openStoreListing(customUrl?: string): Promise<boolean> {
    const isIOS = Platform.OS === 'ios';
    const packageId = Application.applicationId || 'com.atominosconsulting.nahom';
    const defaultUrl = isIOS ? DEFAULT_APP_STORE_URL : DEFAULT_PLAY_STORE_URL;
    const isPlatformUrlValid =
      customUrl &&
      (isIOS
        ? customUrl.includes('apps.apple.com') || customUrl.startsWith('itms-apps://')
        : customUrl.includes('play.google.com') || customUrl.startsWith('market://'));
    const targetUrl = isPlatformUrlValid ? customUrl : defaultUrl;
    const storeDeepLink = isIOS
      ? 'itms-apps://apps.apple.com/app/id6809765747'
      : `intent://details?id=${encodeURIComponent(packageId)}#Intent;scheme=market;package=com.android.vending;end`;

    try {
      let canOpenStore = false;
      try {
        canOpenStore = await Linking.canOpenURL(storeDeepLink);
      } catch {
        canOpenStore = false;
      }
      if (canOpenStore) {
        await Linking.openURL(storeDeepLink);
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
