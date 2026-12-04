import React, { useEffect } from 'react';
import { Pressable } from 'react-native';
import { CheckCircle, X } from 'lucide-react-native';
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
  className?: string;
}

export const SuccessToast = ({
  message,
  visible = true,
  onDismiss,
  duration = 3000,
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

  return (
    <Animated.View
      entering={enter.drop()}
      exiting={FadeOutUp.duration(motion.duration.base).reduceMotion(ReduceMotion.System)}
      accessibilityRole="alert"
      className={cn(
        'flex-row items-center gap-2.5 rounded-xl border border-success/20 bg-success-soft px-3.5 py-3',
        className
      )}
    >
      <CheckCircle size={18} className="shrink-0 text-success" />
      <Text className="min-w-0 flex-1 text-xs font-semibold text-foreground">
        {message}
      </Text>
      {onDismiss ? (
        <Pressable onPress={onDismiss} accessibilityRole="button" accessibilityLabel="Dismiss message" hitSlop={12} className="p-1 active:opacity-70">
          <X size={16} className="text-muted-foreground" />
        </Pressable>
      ) : null}
    </Animated.View>
  );
};

export default SuccessToast;

