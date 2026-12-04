import * as React from 'react';
import { View } from 'react-native';
import { AlertTriangle, RefreshCw, type LucideIcon } from 'lucide-react-native';
import { cn } from '../../lib/utils';
import { Text } from '../ui/text';
import { Icon } from '../ui/icon';
import { Button } from '../ui/button';
import { useTranslation } from '../../src/utils/i18n';

export interface ErrorStateProps {
  title?: string;
  /** What went wrong, in plain language. */
  message?: string;
  /** Shows a retry button when provided. */
  onRetry?: () => void;
  retryLabel?: string;
  icon?: LucideIcon;
  /** inline: compact banner inside a card or list. page: centred, for a whole screen or section. */
  variant?: 'page' | 'inline';
  className?: string;
}

/**
 * Standard error state. `page` replaces content that failed to load;
 * `inline` sits above content that is still usable.
 */
export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  retryLabel = 'Try again',
  icon = AlertTriangle,
  variant = 'page',
  className,
}: ErrorStateProps) {
  const { translateText } = useTranslation();

  if (variant === 'inline') {
    return (
      <View
        accessibilityRole="alert"
        className={cn('flex-row items-center gap-3 rounded-xl border border-danger/20 bg-danger-soft px-3.5 py-3', className)}
      >
        <Icon as={icon} size={18} className="text-danger shrink-0" />
        <View className="flex-1 min-w-0">
          <Text className="text-xs font-bold text-danger">{translateText(title)}</Text>
          {message ? (
            <Text className="mt-0.5 text-2xs font-medium text-danger/90">{translateText(message)}</Text>
          ) : null}
        </View>
        {onRetry ? (
          <Button variant="destructive-outline" size="sm" onPress={onRetry} leftIcon={RefreshCw}>
            {translateText(retryLabel)}
          </Button>
        ) : null}
      </View>
    );
  }

  return (
    <View accessibilityRole="alert" className={cn('items-center justify-center px-6 py-12', className)}>
      <View className="mb-4 h-16 w-16 items-center justify-center rounded-full bg-danger-soft">
        <Icon as={icon} size={28} className="text-danger" />
      </View>
      <Text className="text-center text-lg font-bold tracking-tight text-foreground">{translateText(title)}</Text>
      {message ? (
        <Text className="mt-1.5 max-w-xs text-center text-xs font-medium leading-snug text-muted-foreground">
          {translateText(message)}
        </Text>
      ) : null}
      {onRetry ? (
        <Button variant="outline" onPress={onRetry} leftIcon={RefreshCw} className="mt-6 px-6">
          {translateText(retryLabel)}
        </Button>
      ) : null}
    </View>
  );
}

export default ErrorState;
