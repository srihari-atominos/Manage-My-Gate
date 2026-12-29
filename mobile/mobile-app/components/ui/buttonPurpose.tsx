import React, { useEffect } from 'react';
import {
  Bell, CalendarCheck, Check, Compass, Eye, HandCoins, MessageSquare, QrCode, RefreshCw, ThumbsUp, Vote, type LucideIcon,
} from 'lucide-react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import type { ButtonProps } from './button';

/** What a button is for. In the resident's look it gets the colour and moving icon of its purpose. */
export type ButtonPurpose = 'pay' | 'code' | 'view' | 'explore' | 'book' | 'vote' | 'accept' | 'review' | 'message' | 'like' | 'switch' | 'remind';

type Motion = 'tilt' | 'pop' | 'blink' | 'slide' | 'spin';
interface Look {
  variant: NonNullable<ButtonProps['variant']>;
  icon: LucideIcon;
  motion: Motion;
  text: string;
  /** Only where the variant's own fill is not the one wanted. */
  box?: string;
}

/** Orange is left for the header action and the one main button of a page. */
export const PURPOSES: Record<ButtonPurpose, Look> = {
  pay: { variant: 'navy', icon: HandCoins, motion: 'tilt', box: 'bg-[#1B3160] active:bg-[#27427C]', text: 'text-white' },
  code: { variant: 'info', icon: QrCode, motion: 'pop', text: 'text-info' },
  view: { variant: 'info', icon: Eye, motion: 'blink', text: 'text-info' },
  explore: { variant: 'info', icon: Compass, motion: 'spin', text: 'text-info' },
  book: { variant: 'info-solid', icon: CalendarCheck, motion: 'pop', text: 'text-info-foreground' },
  vote: { variant: 'info-solid', icon: Vote, motion: 'slide', text: 'text-info-foreground' },
  accept: { variant: 'success', icon: Check, motion: 'pop', text: 'text-success-foreground' },
  review: { variant: 'warning', icon: Eye, motion: 'blink', text: 'text-warning-ink' },
  message: { variant: 'info', icon: MessageSquare, motion: 'tilt', text: 'text-info' },
  like: { variant: 'info', icon: ThumbsUp, motion: 'tilt', text: 'text-info' },
  switch: { variant: 'outline', icon: RefreshCw, motion: 'spin', text: 'text-foreground' },
  remind: { variant: 'warning', icon: Bell, motion: 'tilt', text: 'text-warning-ink' },
};

/** Moves once when it appears and again on every press; never on its own after that. */
export function PurposeMotion({ motion, pressed, children }: { motion: Motion; pressed: boolean; children: React.ReactNode }) {
  const still = useReducedMotion();
  const at = useSharedValue(0);
  useEffect(() => {
    if (still || pressed) return;
    at.value = 0;
    at.value = withDelay(120, withSequence(withTiming(1, { duration: 160 }), withSpring(0, { damping: 6, stiffness: 180 })));
  }, [at, pressed, still]);
  const style = useAnimatedStyle(() => {
    const v = at.value;
    switch (motion) {
      case 'tilt': return { transform: [{ rotate: `${-18 * v}deg` }] };
      case 'pop': return { transform: [{ scale: 1 + 0.35 * v }] };
      case 'blink': return { transform: [{ scaleY: Math.max(0.1, 1 - 0.9 * v) }] };
      case 'slide': return { transform: [{ translateY: -5 * v }] };
      default: return { transform: [{ rotate: `${90 * v}deg` }] };
    }
  });
  return <Animated.View style={style}>{children}</Animated.View>;
}
