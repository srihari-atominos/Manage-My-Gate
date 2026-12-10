import { useState, useCallback, useEffect } from 'react';
import { useColorScheme } from 'nativewind';
import { Alert, Platform, useColorScheme as useRNColorScheme } from 'react-native';
import storage from '../../../utils/storage';
import i18n, { LanguageCode, LANGUAGE_OPTIONS, useTranslation } from '../../../utils/i18n';
import apiClient from '../../../services/apiClient';
import { useAuth } from '../../auth/hooks/useAuth';
import deviceTokenService from '../../notification/services/deviceTokenService';
import pushNotificationService, {
  setPushNotificationEnabled,
  registerForPushNotificationsAsync,
} from '../../notification/services/pushNotificationService';
import * as Device from 'expo-device';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface AppPreferences {
  gateAlerts: boolean;
  maintenanceNotices: boolean;
  communityPolls: boolean;
  emergencyBroadcasts: boolean;
  biometricUnlock: boolean;
  requireGateApprovalPin: boolean;
}

let globalThemeMode: ThemeMode = 'light';
const themeListeners = new Set<(mode: ThemeMode) => void>();
let settingsRestorePromise: Promise<void> | null = null;
let cachedPreferences: AppPreferences = {
  gateAlerts: true,
  maintenanceNotices: true,
  communityPolls: true,
  emergencyBroadcasts: true,
  biometricUnlock: true,
  requireGateApprovalPin: false,
};


let restorePromise: Promise<void> | null = null;
let globalRestoredPrefs: Partial<AppPreferences> = {};

const PREFERENCE_KEYS: (keyof AppPreferences)[] = [
  'gateAlerts',
  'maintenanceNotices',
  'communityPolls',
  'emergencyBroadcasts',
  'biometricUnlock',
  'requireGateApprovalPin',
];

async function restoreSettingsOnce(): Promise<void> {
  try {
    const savedTheme = await storage.getItem('theme_preference');
    globalThemeMode =
      savedTheme === 'dark' || savedTheme === 'light' || savedTheme === 'system'
        ? (savedTheme as ThemeMode)
        : 'light';

    const restored: Partial<AppPreferences> = {};
    for (const key of PREFERENCE_KEYS) {
      const val = await storage.getItem(`setting_${key}`);
      if (val !== null && val !== undefined) {
        try {
          restored[key] = JSON.parse(val);
        } catch {
          restored[key] = val === 'true';
        }
      }
    }
    globalRestoredPrefs = restored;
    await i18n.initLanguage();
  } catch (err) {
    console.warn('Failed to restore settings:', err);
  }
}

export const useSettings = () => {
  const user = useAuth().user;
  const userId = user?.id || (user as any)?._id;
  const systemRNTheme = useRNColorScheme();
  const { colorScheme, setColorScheme } = useColorScheme();
  const { t, languageCode, setLanguage } = useTranslation();

  const [themeMode, setThemeModeState] = useState<ThemeMode>(globalThemeMode);
  const [languageModalOpen, setLanguageModalOpen] = useState(false);

  // Sync with global theme updates
  useEffect(() => {
    const listener = (mode: ThemeMode) => {
      setThemeModeState(mode);
    };
    themeListeners.add(listener);
    return () => {
      themeListeners.delete(listener);
    };
  }, []);

  const [preferences, setPreferences] = useState<AppPreferences>(cachedPreferences);

  // Restore saved theme mode, language & preferences. This is shared by every screen that calls
  // useSettings (the header, Settings, ...), so it runs once per app session. Re-running it on
  // every mount re-applied the colour scheme and re-initialised the language on each tab switch,
  // which forced a full re-render and made theme changes glitch. The root layout owns applying
  // the saved colour scheme at startup; here we only mirror it into local state.
  useEffect(() => {
    let active = true;
    if (!restorePromise) restorePromise = restoreSettingsOnce();
    restorePromise.then(() => {
      if (!active) return;
      setThemeModeState(globalThemeMode);
      if (Object.keys(globalRestoredPrefs).length > 0) {
        setPreferences((prev) => ({ ...prev, ...globalRestoredPrefs }));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const setThemeMode = useCallback(
    async (nextMode: ThemeMode) => {
      globalThemeMode = nextMode;
      setThemeModeState(nextMode);
      themeListeners.forEach((fn) => fn(nextMode));

      setColorScheme(nextMode);
      try {
        await storage.setItem('theme_preference', nextMode);
      } catch (err) {
        console.warn('Failed to save theme preference:', err);
      }
    },
    [setColorScheme, systemRNTheme]
  );

  const setLanguageCode = useCallback(async (code: LanguageCode) => {
    await setLanguage(code);
  }, [setLanguage]);

  const isDark = colorScheme === 'dark';

  const updatePreference = useCallback((key: keyof AppPreferences, value: boolean) => {
    setPreferences((prev) => {
      const next = { ...prev, [key]: value };
      storage.setItem(`setting_${key}`, JSON.stringify(value)).catch(() => {});
      return next;
    });

    if (key === 'gateAlerts') {
      (async () => {
        try {
          await setPushNotificationEnabled(value);
          if (!value) {
            // 1. User turned off push notifications: deactivate token on backend
            const cachedToken = await storage.getItem('device_push_token');
            if (cachedToken) {
              await deviceTokenService.unregisterToken(cachedToken, userId).catch(() => {});
            }
            // Deactivate all tokens for this user as defense-in-depth
            await apiClient.delete('/device-tokens').catch(() => {});
            // Sync user profile preference
            await apiClient.patch('/users/profile', {
              notificationPreferences: { push: false },
            }).catch(() => {});
            console.log('[useSettings] Push notifications deactivated across device and backend');
          } else {
            // 2. User re-enabled push notifications: register token with backend
            const token = await registerForPushNotificationsAsync();
            if (token && userId) {
              await deviceTokenService.registerToken(
                {
                  pushToken: token,
                  platform: Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
                  deviceId: Device.osBuildId || Device.osInternalBuildId || undefined,
                  deviceModel: Device.modelName || undefined,
                },
                userId
              );
            }
            // Sync user profile preference
            await apiClient.patch('/users/profile', {
              notificationPreferences: { push: true },
            }).catch(() => {});
            console.log('[useSettings] Push notifications re-enabled and registered with backend');
          }
        } catch (err) {
          console.warn('[useSettings] Error updating push notification preference:', err);
        }
      })();
    }
  }, [userId]);

  const handleClearCache = useCallback(() => {
    const doClear = async () => {
      try {
        await storage.removeItem('community_pulse_mock_list');
        await storage.removeItem('community_pulse_mood');
        await storage.removeItem('community_pulse_question');
        if (Platform.OS === 'web') {
          window.alert(t('cache_cleared', 'Application cache cleared successfully.'));
        } else {
          Alert.alert(
            t('success', 'Success'),
            t('cache_cleared', 'Application cache cleared successfully.')
          );
        }
      } catch (e) {
        if (Platform.OS === 'web') {
          window.alert('Application cache cleared.');
        } else {
          Alert.alert('Notice', 'Application cache cleared.');
        }
      }
    };

    if (Platform.OS === 'web') {
      const confirmed = window.confirm(
        'Are you sure you want to clear application cache and temporary storage?'
      );
      if (confirmed) {
        doClear();
      }
    } else {
      Alert.alert(
        t('clear_cache', 'Clear Application Cache'),
        'Are you sure you want to clear application cache and temporary storage?',
        [
          { text: t('cancel', 'Cancel'), style: 'cancel' },
          {
            text: t('clear_cache', 'Clear Cache'),
            style: 'destructive',
            onPress: doClear,
          },
        ]
      );
    }
  }, [t]);

  const selectedLanguageOption =
    LANGUAGE_OPTIONS.find((opt) => opt.code === languageCode) || LANGUAGE_OPTIONS[0];

  return {
    isDark,
    themeMode,
    setThemeMode,
    languageCode,
    setLanguageCode,
    currentLanguageLabel: selectedLanguageOption.label,
    languageModalOpen,
    setLanguageModalOpen,
    preferences,
    updatePreference,
    handleClearCache,
    t,
  };
};

export default useSettings;
