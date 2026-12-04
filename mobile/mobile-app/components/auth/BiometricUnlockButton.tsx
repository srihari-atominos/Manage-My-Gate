import React from 'react';
import { View, Pressable, Platform } from 'react-native';
import { Fingerprint, ScanFace } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { cn } from '../../lib/utils';
import { useTheme } from '../../lib/theme/useTheme';

export interface BiometricUnlockButtonProps {
  onPress: () => void;
  type?: 'fingerprint' | 'face' | 'auto';
  className?: string;
}

export const BiometricUnlockButton = ({
  onPress,
  type = 'auto',
  className,
}: BiometricUnlockButtonProps) => {
  // In a real app, this would detect the device's capabilities
  const displayType = type === 'auto' ? (Platform.OS === 'ios' ? 'face' : 'fingerprint') : type;
  const Icon = displayType === 'face' ? ScanFace : Fingerprint;
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      className={cn(
        'min-h-touch min-w-touch items-center justify-center rounded-2xl bg-secondary p-4 active:opacity-80',
        className
      )}
      accessibilityRole="button"
      accessibilityLabel={`Unlock with ${displayType}`}
    >
      <View className="items-center justify-center">
        <Icon size={32} color={colors.primary} />
        <Text skipTranslate className="mt-2 text-xs font-semibold text-muted-foreground">
          {displayType === 'face' ? 'Face ID' : 'Touch ID'}
        </Text>
      </View>
    </Pressable>
  );
};
