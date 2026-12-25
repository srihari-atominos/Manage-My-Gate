import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View } from 'react-native';
import { Text } from '../ui/text';
import { WifiOff } from 'lucide-react-native';
import { cn } from '../../lib/utils';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface OfflineBannerProps {
  isVisible: boolean;
  className?: string;
}

export const OfflineBanner = ({ isVisible, className }: OfflineBannerProps) => {
  const insets = useSafeAreaInsets();
  
  if (!isVisible) return null;

  return (
    <View
      accessibilityRole="alert"
      style={{ paddingTop: Math.max(insets.top, 16) }}
      className={cn(
        'absolute left-0 right-0 top-0 z-50 flex-row items-center justify-center gap-2 bg-destructive px-4 pb-3 shadow-sm',
        className
      )}
    >
      <Icon as={WifiOff} size={16} className="text-destructive-foreground" />
      <Text className="text-xs font-semibold text-destructive-foreground">
        No Internet Connection
      </Text>
    </View>
  );
};
