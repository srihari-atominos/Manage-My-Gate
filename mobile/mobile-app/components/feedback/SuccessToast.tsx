import { Icon } from '@/components/ui/icon';
import React, { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { CheckCircle, Trash2, X } from 'lucide-react-native';
import Animated, { FadeOutUp, ReduceMotion } from 'react-native-reanimated';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { enter } from '@/lib/theme/motion';
import { motion } from '@/lib/theme/tokens';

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
      entering={enter.drop()}
      exiting={FadeOutUp.duration(motion.duration.base).reduceMotion(ReduceMotion.System)}
      accessibilityRole="alert"
      className={cn(
        'flex-row items-center gap-3 rounded-2xl p-3',
        isNeutral ? 'bg-card border border-border' : 'bg-success-soft',
        className
      )}
    >
      <View className="h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card">
        {isNeutral ? (
          <Icon as={Trash2} size={18} className="text-muted-foreground" />
        ) : (
          <Icon as={CheckCircle} size={18} className="text-success" />
        )}
      </View>
      <Text className="min-w-0 flex-1 text-xs font-semibold text-foreground">
        {message}
      </Text>
      {onDismiss ? (
        <Pressable onPress={onDismiss} accessibilityRole="button" accessibilityLabel="Dismiss message" hitSlop={12} className="p-1 active:opacity-70">
          <Icon as={X} size={16} className="text-muted-foreground" />
        </Pressable>
      ) : null}
    </Animated.View>
  );
};

export default SuccessToast;

