import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View, Pressable, Platform } from 'react-native';
import { Text } from '../ui/text';
import { AlertTriangle, CloudOff, X, Mail } from 'lucide-react-native';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import Animated from 'react-native-reanimated';
import { enter } from '../../lib/theme/motion';
import { isConnectivityErrorMessage } from '@/src/services/networkStatus';
import { openSupportMail, useSupportEmail } from '@/src/services/supportContact';
import { useNetworkStatus, useIsNetworkBannerVisible } from '@/src/features/network/NetworkRecoveryProvider';

export interface ErrorBannerProps {
  title?: string;
  message: string;
  onDismiss?: () => void;
  onRetry?: () => void;
  className?: string;
}

export const ErrorBanner = ({
  title = 'Error',
  message,
  onDismiss,
  onRetry,
  className,
}: ErrorBannerProps) => {
  const network = useNetworkStatus();
  const globalBannerVisible = useIsNetworkBannerVisible();
  const supportEmail = useSupportEmail();
  const isConnectivityIssue = !network.isOnline || Boolean(network.issue) || isConnectivityErrorMessage(message);
  // The global banner already says this; repeating it inline just stacks two identical notices.
  if (isConnectivityIssue && globalBannerVisible && !onRetry) return null;

  const displayTitle = isConnectivityIssue ? 'Connection unavailable' : title;
  const displayMessage = isConnectivityIssue
    ? 'Your information is safe. Check your connection and try again when you are back online.'
    : message;

  const handleContactDev = () => {
    void openSupportMail(
      `Nahom App Error: ${title}`,
      `Error message: ${message}
Platform: ${Platform.OS}
Timestamp: ${new Date().toISOString()}`
    );
  };

  // Connectivity problems are a caution (amber); everything else is an error (red).
  const tone = isConnectivityIssue ? 'text-warning' : 'text-danger';

  return (
    <Animated.View
      entering={enter.drop()}
      accessibilityRole="alert"
      className={cn(
        'flex-row items-start gap-3 rounded-2xl p-4',
        isConnectivityIssue ? 'bg-warning-soft' : 'bg-danger-soft',
        className
      )}
    >
      <View className="h-10 w-10 shrink-0 items-center justify-center rounded-full bg-card">
        {isConnectivityIssue ? (
          <Icon as={CloudOff} size={20} className={tone} />
        ) : (
          <Icon as={AlertTriangle} size={20} className={tone} />
        )}
      </View>
      <View className="min-w-0 flex-1">
        <Text className={cn('text-sm font-bold', tone)}>
          {displayTitle}
        </Text>
        <Text className="mt-0.5 text-xs font-medium text-foreground">
          {displayMessage}
        </Text>
        {(onRetry || (!isConnectivityIssue && !!supportEmail)) && (
          <View className="mt-3 flex-row flex-wrap items-center gap-2">
            {onRetry && (
              <Button variant="outline" size="sm" onPress={onRetry}>
                Retry
              </Button>
            )}
            {!isConnectivityIssue && !!supportEmail && (
              <Button
                variant="ghost"
                size="sm"
                leftIcon={Mail}
                onPress={handleContactDev}
                accessibilityLabel="Email App Developer"
              >
                Contact Dev
              </Button>
            )}
          </View>
        )}
      </View>
      {onDismiss && (
        <Pressable
          onPress={onDismiss}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          className="p-1 active:opacity-70"
        >
          <Icon as={X} size={16} className={tone} />
        </Pressable>
      )}
    </Animated.View>
  );
};
