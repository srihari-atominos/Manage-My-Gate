import React from 'react';
import { View, Modal, Platform, ScrollView } from 'react-native';
import Constants from 'expo-constants';
import * as Application from 'expo-application';
import { ShieldAlert, Download, RefreshCw, ExternalLink } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/lib/theme/useTheme';
import { AppReleasePolicy } from '../services/appUpdateService';

interface MandatoryUpdateModalProps {
  visible: boolean;
  policy: AppReleasePolicy | null;
  onUpdateNow: () => void;
  onOpenStore: () => void;
  onRetryCheck: () => void;
  isChecking: boolean;
}

export const MandatoryUpdateModal: React.FC<MandatoryUpdateModalProps> = ({
  visible,
  policy,
  onUpdateNow,
  onOpenStore,
  onRetryCheck,
  isChecking,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  if (!visible || !policy || Platform.OS === 'web') return null;

  const currentVersion =
    Application.nativeApplicationVersion ||
    Constants.expoConfig?.version ||
    '1.0.9';
  const targetVersion = policy.latestVersion || 'Latest';
  const isCritical = policy.releaseType === 'CRITICAL';

  const currentVersionLabel = `v${currentVersion}`;
  const targetVersionLabel = `v${targetVersion}`;

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
      visible={visible}
      animationType="fade"
      transparent={false}
      onRequestClose={() => {}}
    >
      <ScrollView
        className="flex-1 bg-background"
        contentContainerStyle={{
          flexGrow: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 24,
          paddingTop: Math.max(insets.top, 24),
          paddingBottom: Math.max(insets.bottom, 24),
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full max-w-sm items-center">
          <View className="mb-4 h-16 w-16 items-center justify-center rounded-2xl bg-danger-soft">
            <ShieldAlert size={32} color={colors.danger} />
          </View>

          <StatusBadge
            variant={isCritical ? 'critical' : 'danger'}
            label={isCritical ? 'Critical Security Update' : 'Version Unsupported'}
            size="sm"
          />

          <Text accessibilityRole="header" className="mb-2 mt-3 text-center text-2xl font-bold tracking-tight text-foreground">
            NAHOM Update Required
          </Text>

          <Text className="mb-6 text-center text-sm font-medium text-muted-foreground">
            Your current version of NAHOM is no longer supported. Update the application to continue.
          </Text>

          {/* Version Specs Card */}
          <View className="mb-4 w-full rounded-2xl border border-border/60 bg-card px-4 py-1 shadow-xs">
            <View className="flex-row items-center justify-between py-3">
              <Text className="text-xs font-medium text-muted-foreground">Installed Version</Text>
              <Text className="text-sm font-semibold text-foreground">{currentVersionLabel}</Text>
            </View>
            <View className="h-px bg-border" />
            <View className="flex-row items-center justify-between py-3">
              <Text className="text-xs font-medium text-muted-foreground">Required Version</Text>
              <Text className="text-sm font-bold text-primary-ink">{targetVersionLabel}</Text>
            </View>
          </View>

          {/* Release Notes Preview */}
          {policy.releaseNotes && policy.releaseNotes.length > 0 && (
            <View className="mb-6 max-h-36 w-full rounded-2xl bg-muted p-4">
              <Text className="mb-1.5 text-xs font-semibold text-foreground">Update Details:</Text>
              <ScrollView showsVerticalScrollIndicator={false} nestedScrollEnabled>
                {policy.releaseNotes.map((note, idx) => (
                  <View key={idx} className="mb-1 flex-row items-start gap-2">
                    <Text className="text-xs font-bold text-primary-ink">•</Text>
                    <Text className="flex-1 text-xs font-medium text-muted-foreground">{note}</Text>
                  </View>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Action CTAs */}
          <View className="w-full gap-3">
            <Button
              variant="default"
              size="lg"
              onPress={onUpdateNow}
              accessibilityLabel="Update Now"
              leftIcon={Download}
              className="w-full"
            >
              Update Now
            </Button>

            <Button
              variant="outline"
              onPress={onOpenStore}
              accessibilityLabel={Platform.OS === 'ios' ? 'Open App Store' : 'Open Google Play Store'}
              leftIcon={ExternalLink}
              className="w-full"
            >
              {Platform.OS === 'ios' ? 'Open App Store' : 'Open Google Play Store'}
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onPress={onRetryCheck}
              disabled={isChecking}
              loading={isChecking}
              accessibilityLabel="Retry Check"
              leftIcon={RefreshCw}
              textClassName="text-muted-foreground"
              className="w-full"
            >
              {isChecking ? 'Checking...' : 'Check Again'}
            </Button>
          </View>
        </View>
      </ScrollView>
    </Modal>
  );
};

export default MandatoryUpdateModal;
