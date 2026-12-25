import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Smartphone, Wifi } from 'lucide-react-native';
import Animated, { useAnimatedStyle, useReducedMotion, withRepeat, withTiming, withSequence, Easing } from 'react-native-reanimated';
import { cn } from '../../lib/utils';

export interface NFCScanIndicatorProps {
  status: 'scanning' | 'success' | 'error' | 'idle';
  className?: string;
}

export const NFCScanIndicator = ({
  status,
  className,
}: NFCScanIndicatorProps) => {
  // Simple pulse animation for scanning state
  const reduceMotion = useReducedMotion();
  const animatedStyle = useAnimatedStyle(() => {
    if (status !== 'scanning' || reduceMotion) return { opacity: 1 };
    
    return {
      opacity: withRepeat(
        withSequence(
          withTiming(0.4, { duration: 600, easing: Easing.inOut(Easing.quad) }),
          withTiming(1, { duration: 600, easing: Easing.inOut(Easing.quad) })
        ),
        -1, // infinite
        true
      ),
    };
  });

  const getStatusConfig = () => {
    switch (status) {
      case 'scanning':
        return { color: 'text-info', bg: 'bg-info-soft', text: 'Hold device near reader...' };
      case 'success':
        return { color: 'text-success', bg: 'bg-success-soft', text: 'Tag read successfully' };
      case 'error':
        return { color: 'text-danger', bg: 'bg-danger-soft', text: 'Error reading tag' };
      case 'idle':
      default:
        return { color: 'text-muted-foreground', bg: 'bg-muted', text: 'Ready to scan' };
    }
  };

  const config = getStatusConfig();

  return (
    <View className={cn('items-center justify-center p-6', className)}>
      <Animated.View 
        style={animatedStyle}
        className={cn('mb-4 h-24 w-24 items-center justify-center rounded-full', config.bg)}
      >
        <Icon as={Smartphone} size={32} className={cn('absolute -ml-6', config.color)} />
        <Icon as={Wifi} size={40} className={cn('absolute ml-6 rotate-90', config.color)} />
      </Animated.View>
      <Text className="text-lg font-bold tracking-tight text-foreground">
        NFC Scanner
      </Text>
      <Text className={cn('mt-1 text-center text-sm font-medium', config.color)}>
        {config.text}
      </Text>
    </View>
  );
};
