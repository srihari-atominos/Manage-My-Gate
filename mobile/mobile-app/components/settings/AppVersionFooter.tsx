import React from 'react';
import { View, Pressable, Platform, Alert, Clipboard } from 'react-native';
import Constants from 'expo-constants';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/src/utils/i18n';
import storage from '@/src/utils/storage';

export interface AppVersionFooterProps {
  onPressPrivacy?: () => void;
  onPressTerms?: () => void;
  onPressRefund?: () => void;
  className?: string;
}

export const AppVersionFooter = ({
  onPressPrivacy,
  onPressTerms,
  onPressRefund,
  className,
}: AppVersionFooterProps) => {
  const { t } = useTranslation();
  const version = Constants.expoConfig?.version || '1.0.1';
  const buildNumber =
    Platform.OS === 'ios'
      ? Constants.expoConfig?.ios?.buildNumber || '18'
      : Constants.expoConfig?.android?.versionCode?.toString() || '22';

  const handleCopyPushToken = async () => {
    if (!__DEV__) {
      Alert.alert(
        t('app_version', 'App Version'),
        `Nahom v${version} (${t('build', 'Build')} ${buildNumber})\n${t('smart_gate_os', 'Smart Gate OS')}`
      );
      return;
    }

    try {
      const token = await storage.getItem('device_push_token');
      if (token) {
        if (typeof navigator !== 'undefined' && (navigator as any).clipboard) {
          await (navigator as any).clipboard.writeText(token);
        } else if (Clipboard && typeof Clipboard.setString === 'function') {
          Clipboard.setString(token);
        }
        Alert.alert(
          'Push Token Copied',
          `${token}\n\nCopied to clipboard (Debug Mode).`
        );
      } else {
        Alert.alert(
          'Push Token Not Found',
          'No push token found in local storage.'
        );
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to copy push token');
    }
  };

  return (
    <View className={cn('pt-6 pb-4 items-center justify-center gap-2', className)}>
      <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
        {t('nahom_enterprise', 'Nahom Enterprise')}
      </Text>

      {onPressPrivacy || onPressTerms || onPressRefund ? (
        <View className="flex-row flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4">
          {onPressPrivacy && (
            <Pressable accessibilityRole="link" onPress={onPressPrivacy} hitSlop={12} className="active:opacity-75 min-h-[2.75rem] justify-center">
              <Text className="text-2xs font-semibold text-primary-ink underline">
                {t('privacy_policy', 'Privacy Policy')}
              </Text>
            </Pressable>
          )}
          {onPressPrivacy && onPressTerms && (
            <Text className="text-2xs text-muted-foreground">•</Text>
          )}
          {onPressTerms && (
            <Pressable accessibilityRole="link" onPress={onPressTerms} hitSlop={12} className="active:opacity-75 min-h-[2.75rem] justify-center">
              <Text className="text-2xs font-semibold text-primary-ink underline">
                {t('terms_conditions', 'Terms & Conditions')}
              </Text>
            </Pressable>
          )}
          {onPressRefund && (onPressPrivacy || onPressTerms) && (
            <Text className="text-2xs text-muted-foreground">•</Text>
          )}
          {onPressRefund && (
            <Pressable accessibilityRole="link" onPress={onPressRefund} hitSlop={12} className="active:opacity-75 min-h-[2.75rem] justify-center">
              <Text className="text-2xs font-semibold text-primary-ink underline">
                {t('refund_policy', 'Refund Policy')}
              </Text>
            </Pressable>
          )}
        </View>
      ) : null}

      <Pressable
        onPress={handleCopyPushToken}
        onLongPress={handleCopyPushToken}
        hitSlop={12}
        className="active:opacity-60 min-h-[2.75rem] justify-center"
        accessibilityLabel={`Version ${version} Build ${buildNumber}`}
        accessibilityRole="button"
      >
        <Text className="text-center text-2xs font-medium text-muted-foreground">
          v{version} ({t('build', 'Build')} {buildNumber}) • {t('smart_gate_os', 'Smart Gate OS')}
        </Text>
      </Pressable>
    </View>
  );
};

export default AppVersionFooter;
