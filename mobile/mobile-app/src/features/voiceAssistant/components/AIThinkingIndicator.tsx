import React, { useEffect, useState } from 'react';
import { View, Platform } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  withDelay,
  cancelAnimation,
  useReducedMotion,
  Easing,
} from 'react-native-reanimated';
import { Sparkles } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import type { VoiceAssistantStatus } from '../store/voiceAssistantSlice';

export interface AIThinkingIndicatorProps {
  status: VoiceAssistantStatus;
  isGeneratingText?: boolean;
  testID?: string;
}

/**
 * Animated Bouncing Wave Dot
 */
const WaveDot: React.FC<{
  delayMs: number;
  colorClass?: string;
  reducedMotion: boolean;
}> = ({ delayMs, colorClass = 'bg-primary', reducedMotion }) => {
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(0.4);

  useEffect(() => {
    if (reducedMotion) {
      translateY.value = 0;
      opacity.value = 0.8;
      return;
    }

    translateY.value = withDelay(
      delayMs,
      withRepeat(
        withSequence(
          withTiming(-4.5, { duration: 400, easing: Easing.inOut(Easing.ease) }),
          withTiming(0, { duration: 400, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      )
    );

    opacity.value = withDelay(
      delayMs,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 400, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.4, { duration: 400, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      )
    );

    return () => {
      cancelAnimation(translateY);
      cancelAnimation(opacity);
    };
  }, [delayMs, opacity, reducedMotion, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={animatedStyle}
      className={`w-1.5 h-1.5 rounded-full ${colorClass}`}
    />
  );
};

/**
 * Shimmering Skeleton Bar for incoming response tokens
 */
const ShimmerSkeletonLine: React.FC<{
  widthClass: string;
  reducedMotion: boolean;
}> = ({ widthClass, reducedMotion }) => {
  const opacity = useSharedValue(0.35);

  useEffect(() => {
    if (reducedMotion) {
      opacity.value = 0.5;
      return;
    }

    opacity.value = withRepeat(
      withSequence(
        withTiming(0.75, { duration: 750, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.35, { duration: 750, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );

    return () => {
      cancelAnimation(opacity);
    };
  }, [opacity, reducedMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={animatedStyle}
      className={`h-2 rounded-full bg-primary/20 ${widthClass}`}
    />
  );
};

export const AIThinkingIndicator: React.FC<AIThinkingIndicatorProps> = ({
  status,
  isGeneratingText = false,
  testID = 'ai-thinking-indicator',
}) => {
  const reducedMotion = useReducedMotion();

  // Avatar Aura Animation
  const auraScale = useSharedValue(1);
  const auraOpacity = useSharedValue(0.4);

  // Sweep Glow Bar Animation
  const sweepTranslateX = useSharedValue(-120);

  useEffect(() => {
    if (reducedMotion) {
      auraScale.value = 1;
      auraOpacity.value = 0.5;
      sweepTranslateX.value = 0;
      return;
    }

    auraScale.value = withRepeat(
      withSequence(
        withTiming(1.25, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.95, { duration: 1100, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );

    auraOpacity.value = withRepeat(
      withSequence(
        withTiming(0.8, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.35, { duration: 1100, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );

    sweepTranslateX.value = withRepeat(
      withTiming(200, { duration: 2200, easing: Easing.inOut(Easing.ease) }),
      -1,
      false
    );

    return () => {
      cancelAnimation(auraScale);
      cancelAnimation(auraOpacity);
      cancelAnimation(sweepTranslateX);
    };
  }, [auraOpacity, auraScale, reducedMotion, sweepTranslateX]);

  const auraStyle = useAnimatedStyle(() => ({
    transform: [{ scale: auraScale.value }],
    opacity: auraOpacity.value,
  }));

  const sweepStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: sweepTranslateX.value }],
  }));

  // Contextual Thinking Stages Cycle
  const [stageIndex, setStageIndex] = useState(0);

  useEffect(() => {
    if (status === 'transcribing') {
      return;
    }

    const timer = setInterval(() => {
      setStageIndex((prev) => (prev + 1) % 3);
    }, 2800);

    return () => clearInterval(timer);
  }, [status]);

  const getStatusText = () => {
    if (status === 'transcribing') {
      return 'Transcribing speech...';
    }

    if (stageIndex === 1) {
      return 'Checking community records...';
    }
    if (stageIndex === 2) {
      return 'Formulating response...';
    }

    return status === 'processing' || isGeneratingText
      ? 'NAHOM is processing your request...'
      : 'NAHOM is thinking...';
  };

  return (
    <View
      testID={testID}
      role="progressbar"
      accessibilityRole="progressbar"
      accessibilityLabel={`Nahom AI is thinking, ${getStatusText()}`}
      className="w-full items-start my-2 px-1"
    >
      <View className="flex-row items-start w-full max-w-full">
        {/* Animated Avatar with Breathing Aura Glow */}
        <View className="relative w-7 h-7 me-2 mt-0.5 shrink-0 items-center justify-center">
          <Animated.View
            style={[
              {
                position: 'absolute',
                width: 32,
                height: 32,
                borderRadius: 16,
                backgroundColor: 'rgba(99, 102, 241, 0.25)',
              },
              auraStyle,
            ]}
          />
          <View className="w-7 h-7 rounded-full bg-primary/15 border border-primary/30 items-center justify-center shadow-2xs">
            <Sparkles size={13} className="text-primary" />
          </View>
        </View>

        {/* Thinking Card */}
        <View className="flex-1 overflow-hidden relative bg-secondary/60 dark:bg-secondary/40 border border-border/70 p-3 rounded-2xl rounded-tl-xs shadow-2xs">
          {/* Top animated sweep glow */}
          {!reducedMotion && (
            <Animated.View
              style={[
                {
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  height: 2,
                  width: 80,
                  backgroundColor: '#6366F1',
                },
                sweepStyle,
              ]}
            />
          )}

          {/* Header Row: Status text + 3 Bouncing Wave Dots */}
          <View className="flex-row items-center justify-between mb-2.5">
            <Text className="text-xs font-semibold text-foreground pe-2">
              {getStatusText()}
            </Text>

            {/* Bouncing Wave Dots */}
            <View className="flex-row items-center gap-1 shrink-0">
              <WaveDot delayMs={0} colorClass="bg-primary" reducedMotion={Boolean(reducedMotion)} />
              <WaveDot delayMs={150} colorClass="bg-indigo-500" reducedMotion={Boolean(reducedMotion)} />
              <WaveDot delayMs={300} colorClass="bg-primary" reducedMotion={Boolean(reducedMotion)} />
            </View>
          </View>

          {/* Shimmering Skeleton Token Lines */}
          <View className="gap-1.5 w-full">
            <ShimmerSkeletonLine widthClass="w-3/4" reducedMotion={Boolean(reducedMotion)} />
            <ShimmerSkeletonLine widthClass="w-2/5" reducedMotion={Boolean(reducedMotion)} />
          </View>
        </View>
      </View>
    </View>
  );
};

export default AIThinkingIndicator;
