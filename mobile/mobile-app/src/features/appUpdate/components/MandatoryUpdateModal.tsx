import React from 'react';
import { View, Modal, Platform, ScrollView } from 'react-native';
import Constants from 'expo-constants';
import * as Application from 'expo-application';
import { ShieldAlert, Download, RefreshCw, ExternalLink } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/StatusBadge';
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
    <Modal
      supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={() => {}}
    >
      <View className="flex-1 bg-black/60 items-center justify-center p-5">
        <View className="w-full max-w-[340px] bg-card border border-border/80 rounded-[28px] p-6 shadow-2xl items-center">
          {/* Critical Icon Shield */}
          <View className="w-16 h-16 rounded-2xl bg-destructive/10 border border-destructive/20 items-center justify-center mb-3">
            <ShieldAlert size={32} className="text-destructive" />
          </View>

          <StatusBadge
            variant={isCritical ? 'critical' : 'danger'}
            label={isCritical ? 'Critical Security Update' : 'Version Unsupported'}
            size="sm"
          />

          <Text className="text-xl font-black text-foreground text-center mt-3 mb-1.5">
            NAHOM Update Required
          </Text>

          <Text className="text-xs text-muted-foreground text-center leading-relaxed mb-4">
            Your current version of NAHOM is no longer supported. Update the application to continue.
          </Text>

          {/* Version Specs Card */}
          <View className="w-full bg-muted/30 rounded-2xl p-3.5 border border-border/70 mb-4">
            <View className="flex-row items-center justify-between mb-1.5">
              <Text className="text-xs text-muted-foreground">Installed Version</Text>
              <Text className="text-xs font-bold text-foreground">{currentVersionLabel}</Text>
            </View>
            <View className="h-px bg-border/60 my-1" />
            <View className="flex-row items-center justify-between">
              <Text className="text-xs text-muted-foreground">Required Version</Text>
              <Text className="text-xs font-bold text-primary">{targetVersionLabel}</Text>
            </View>
          </View>

          {/* Release Notes Preview */}
          {policy.releaseNotes && policy.releaseNotes.length > 0 && (
            <View className="w-full bg-muted/20 rounded-2xl p-3.5 border border-border/40 mb-5 max-h-28">
              <Text className="text-xs font-bold text-foreground mb-1">Update Details:</Text>
              <ScrollView showsVerticalScrollIndicator={false}>
                {policy.releaseNotes.map((note, idx) => (
                  <View key={idx} className="flex-row items-start gap-2 mb-1">
                    <Text className="text-xs text-primary leading-tight">•</Text>
                    <Text className="text-xs text-muted-foreground leading-relaxed flex-1">{note}</Text>
                  </View>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Action CTAs */}
          <View className="w-full gap-2.5">
            <Button
              variant="default"
              onPress={onUpdateNow}
              accessibilityRole="button"
              accessibilityLabel="Update Now"
              className="w-full h-11 rounded-2xl"
            >
              <Download size={16} className="text-primary-foreground me-2" />
              <Text className="font-bold text-sm text-primary-foreground">Update Now</Text>
            </Button>

            <Button
              variant="outline"
              onPress={onOpenStore}
              accessibilityRole="button"
              accessibilityLabel={Platform.OS === 'ios' ? 'Open App Store' : 'Open Google Play Store'}
              className="w-full h-10 rounded-2xl"
            >
              <ExternalLink size={15} className="text-foreground me-1.5" />
              <Text className="font-semibold text-xs text-foreground">
                {Platform.OS === 'ios' ? 'Open App Store' : 'Open Google Play Store'}
              </Text>
            </Button>

            <Button
              variant="ghost"
              onPress={onRetryCheck}
              disabled={isChecking}
              accessibilityRole="button"
              accessibilityLabel="Retry Check"
              className="w-full h-9"
            >
              <RefreshCw size={14} className={`text-muted-foreground me-1.5 ${isChecking ? 'animate-spin' : ''}`} />
              <Text className="font-medium text-xs text-muted-foreground">
                {isChecking ? 'Checking...' : 'Check Again'}
              </Text>
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default MandatoryUpdateModal;
