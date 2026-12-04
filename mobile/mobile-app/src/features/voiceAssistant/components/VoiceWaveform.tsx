import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  useReducedMotion,
  Easing,
} from 'react-native-reanimated';
import { palette, radius } from '@/lib/theme/tokens';
import { useTheme } from '@/lib/theme/useTheme';
import { VoiceAssistantStatus } from '../store/voiceAssistantSlice';

interface VoiceWaveformProps {
  status: VoiceAssistantStatus;
  barCount?: number;
  testID?: string;
}

const WaveformBar: React.FC<{
  index: number;
  status: VoiceAssistantStatus;
  reducedMotion: boolean;
}> = ({ index, status, reducedMotion }) => {
  const { colors } = useTheme();
  const scale = useSharedValue(0.3);

  const isActive =
    status === 'listening' ||
    status === 'speaking' ||
    status === 'transcribing' ||
    status === 'processing' ||
    status === 'thinking';
  const isSpeaking = status === 'speaking';

  useEffect(() => {
    if (reducedMotion || !isActive) {
      scale.value = withTiming(0.3, { duration: 250 });
      return;
    }

    const duration = isSpeaking ? 300 + (index % 3) * 120 : 600 + (index % 4) * 150;
    const targetScale = isSpeaking ? 0.85 : 0.6;

    scale.value = withRepeat(
      withSequence(
        withTiming(targetScale, { duration, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.25, { duration, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, [isActive, isSpeaking, reducedMotion, index, scale]);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scaleY: scale.value }],
    };
  });

  // Drawn on a navy stage: orange is reserved for listening, the assistant
  // speaks in white, and every other state is a dimmed white.
  const isDimmed = status !== 'listening' && status !== 'speaking' && status !== 'error' && status !== 'permission_denied';
  const getBarColor = () => {
    if (status === 'error' || status === 'permission_denied') return palette.dark.danger;
    if (status === 'listening') return colors.primary;
    return colors.onNavy;
  };

  return (
    <Animated.View
      style={[
        {
          width: 5,
          height: 40,
          borderRadius: radius.full,
          marginHorizontal: 4,
          backgroundColor: getBarColor(),
          opacity: isDimmed ? 0.45 : 1,
        },
        animatedStyle,
      ]}
    />
  );
};

export const VoiceWaveform: React.FC<VoiceWaveformProps> = ({
  status,
  barCount = 7,
  testID,
}) => {
  const reducedMotion = useReducedMotion();

  return (
    <View
      testID={testID}
      className="h-14 flex-row items-center justify-center"
      accessibilityRole="image"
      accessibilityLabel={`Voice audio visualization, status is ${status}`}
    >
      {Array.from({ length: barCount }).map((_, idx) => (
        <WaveformBar
          key={idx}
          index={idx}
          status={status}
          reducedMotion={Boolean(reducedMotion)}
        />
      ))}
    </View>
  );
};

export default VoiceWaveform;
