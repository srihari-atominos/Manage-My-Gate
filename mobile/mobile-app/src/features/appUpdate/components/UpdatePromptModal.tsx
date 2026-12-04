import React from 'react';
import { View, Modal, Platform, TouchableOpacity } from 'react-native';
import { ArrowDownToLine, CheckCircle, X } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/lib/theme/useTheme';
import { useResponsive } from '@/lib/theme/responsive';
import { AppReleasePolicy } from '../services/appUpdateService';

interface UpdatePromptModalProps {
  visible: boolean;
  policy: AppReleasePolicy | null;
  downloadProgress: number;
  isDownloading: boolean;
  isDownloaded: boolean;
  onUpdateNow: () => void;
  onCompleteUpdate: () => void;
  onLater: () => void;
}

export const UpdatePromptModal: React.FC<UpdatePromptModalProps> = ({
  visible,
  policy,
  downloadProgress,
  isDownloading,
  isDownloaded,
  onUpdateNow,
  onCompleteUpdate,
  onLater,
}) => {
  const { colors } = useTheme();
  const { dialogMaxWidth } = useResponsive();

  if (!visible || !policy || Platform.OS === 'web') return null;

  const downloadPercentLabel = `${downloadProgress}%`;

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onLater}
    >
      <View className="flex-1 items-center justify-center p-6" style={{ backgroundColor: colors.overlay }}>
        <View
          className="w-full items-center rounded-3xl bg-popover p-6 shadow-2xl"
          style={{ maxWidth: Math.min(dialogMaxWidth, 360) }}
        >
          <TouchableOpacity
            onPress={onLater}
            accessibilityRole="button"
            accessibilityLabel="Close update dialog"
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            activeOpacity={0.7}
            className="absolute end-4 top-4 h-8 w-8 items-center justify-center rounded-full bg-muted"
          >
            <X size={16} color={colors.mutedForeground} />
          </TouchableOpacity>

          {/* Download icon tile with an attention badge */}
          <View className="mb-4 mt-1 h-16 w-16 items-center justify-center rounded-2xl bg-success-soft">
            <ArrowDownToLine size={32} color={colors.success} strokeWidth={2.4} />
            <View className="absolute -bottom-1 -end-1 h-5 w-5 items-center justify-center rounded-full border-2 border-popover bg-primary">
              <Text className="text-micro font-bold text-primary-foreground">!</Text>
            </View>
          </View>

          <Text accessibilityRole="header" className="text-center text-lg font-bold tracking-tight text-foreground">
            New update available
          </Text>

          <Text className="mb-4 mt-1 px-1 text-center text-xs font-medium text-muted-foreground">
            To enjoy our newest features tap the button below
          </Text>

          {/* Download Progress State */}
          {isDownloading && (
            <View className="mb-3 mt-1 w-full">
              <View className="mb-1.5 flex-row items-center justify-between">
                <Text className="text-xs font-medium text-muted-foreground">Downloading update...</Text>
                <Text className="text-xs font-bold text-primary-ink">{downloadPercentLabel}</Text>
              </View>
              <View className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <View
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${downloadProgress}%` }}
                />
              </View>
            </View>
          )}

          {/* Action Buttons */}
          <View className="mt-2 w-full gap-2">
            {isDownloaded ? (
              <Button
                variant="default"
                onPress={onCompleteUpdate}
                accessibilityLabel="Restart to Apply"
                leftIcon={CheckCircle}
                className="w-full"
              >
                Restart to Apply
              </Button>
            ) : (
              <Button
                variant="default"
                onPress={onUpdateNow}
                disabled={isDownloading}
                accessibilityLabel="Update the app"
                className="w-full"
              >
                {isDownloading ? 'Downloading...' : 'Update the app'}
              </Button>
            )}

            {!isDownloading && (
              <Button
                variant="ghost"
                size="sm"
                onPress={onLater}
                accessibilityLabel="Not now"
                textClassName="text-muted-foreground"
                className="w-full"
              >
                Not now
              </Button>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default UpdatePromptModal;
