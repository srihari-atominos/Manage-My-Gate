import React from 'react';
import { View } from 'react-native';
import { Text } from '../ui/text';
import { CloudOff, LucideIcon } from 'lucide-react-native';
import { useIsNetworkBannerVisible } from '../../src/features/network/NetworkRecoveryProvider';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import { useTranslation } from '../../src/utils/i18n';
import { Icon as UIIcon } from '../ui/icon';
import Animated from 'react-native-reanimated';
import { enter } from '../../lib/theme/motion';

export interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const EmptyState = ({
  icon: RawIcon,
  title,
  description,
  actionLabel,
  onAction,
  className,
}: EmptyStateProps) => {
  const { translateText } = useTranslation();
  const connectionIssue = useIsNetworkBannerVisible();
  // An empty result while offline means the data could not load; don't claim there is none
  if (connectionIssue) {
    RawIcon = CloudOff;
    title = "Can't load right now";
    description = 'Your information is safe. Reconnect and pull down to refresh.';
  }

  return (
    <Animated.View entering={enter.fade()} className={cn('items-center justify-center px-6 py-10', className)}>
      {RawIcon && (
        <Animated.View
          entering={enter.pop(1)}
          className="mb-4 h-20 w-20 items-center justify-center rounded-full bg-primary/10"
        >
          {/* Ink, not the raw accent: orange-on-orange-wash is the one glyph
              pairing in the app that does not clear AA in light mode. */}
          <UIIcon as={RawIcon} size={32} className="text-primary-ink" />
        </Animated.View>
      )}
      <Text accessibilityRole="header" className="text-center text-lg font-bold tracking-tight text-foreground">
        {translateText(title)}
      </Text>
      {description && (
        <Text className="mt-2 max-w-sm text-center text-sm font-medium text-muted-foreground">
          {translateText(description)}
        </Text>
      )}
      {actionLabel && onAction && (
        <Button onPress={onAction} className="mt-6">
          {translateText(actionLabel)}
        </Button>
      )}
    </Animated.View>
  );
};
