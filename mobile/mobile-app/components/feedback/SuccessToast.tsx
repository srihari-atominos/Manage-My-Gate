import React, { useEffect } from 'react';
import { View, Pressable } from 'react-native';
import { CheckCircle, Trash2, X } from 'lucide-react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

export interface SuccessToastProps {
  message: string;
  visible?: boolean;
  onDismiss?: () => void;
  duration?: number;
  variant?: 'success' | 'neutral';
  className?: string;
}

export const SuccessToast = ({
  message,
  visible = true,
  onDismiss,
  duration = 3000,
  variant = 'success',
  className,
}: SuccessToastProps) => {
  useEffect(() => {
    if (visible && duration > 0 && onDismiss) {
      const timer = setTimeout(() => {
        onDismiss();
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [visible, duration, onDismiss]);

  if (!visible) return null;

  const isNeutral = variant === 'neutral';

  return (
    <Animated.View
      entering={FadeInUp.duration(300)}
      exiting={FadeOutUp.duration(300)}
    >
      <View
        className={cn(
          'flex-row items-center rounded-xl px-4 py-3 border shadow-xs',
          isNeutral
            ? 'bg-card border-border shadow-md'
            : 'bg-status-success/15 border-status-success/30',
          className
        )}
      >
        {isNeutral ? (
          <Trash2 size={18} className="me-2.5 text-muted-foreground shrink-0" />
        ) : (
          <CheckCircle size={18} className="me-2.5 text-status-success shrink-0" />
        )}
        <Text
          className={cn(
            'flex-1 text-xs font-semibold',
            isNeutral ? 'text-foreground' : 'text-status-success'
          )}
        >
          {message}
        </Text>
        {onDismiss ? (
          <Pressable
            onPress={onDismiss}
            accessibilityRole="button"
            accessibilityLabel="Dismiss message"
            hitSlop={8}
            className="ms-2 p-1 active:opacity-70"
          >
            <X size={16} className={isNeutral ? 'text-muted-foreground' : 'text-status-success'} />
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
};

export default SuccessToast;

