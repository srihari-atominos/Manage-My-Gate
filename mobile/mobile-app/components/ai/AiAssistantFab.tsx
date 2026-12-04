import React from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Sparkles } from 'lucide-react-native';
import { brand } from '@/lib/theme/tokens';
import { calculateVerticalBounds, clamp } from '@/src/utils/draggablePhysics';

const SIZE = 60;
const EDGE = 14;

export interface AiAssistantFabProps {
  onPress: () => void;
}

/**
 * Round, movable Nahom AI Assistant button. Drag it anywhere; it settles against the nearest
 * side of the screen. A tap opens the assistant.
 */
export function AiAssistantFab({ onPress }: AiAssistantFabProps) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const { minY, maxY } = calculateVerticalBounds(screenHeight, insets.top, insets.bottom, SIZE, 56, 84);
  const minX = EDGE;
  const maxX = screenWidth - SIZE - EDGE;

  const initialX = maxX;
  const initialY = clamp(screenHeight - SIZE - 150, minY, maxY);
  const translateX = useSharedValue(initialX);
  const translateY = useSharedValue(initialY);
  const startX = useSharedValue(initialX);
  const startY = useSharedValue(initialY);
  const scale = useSharedValue(1);

  const openAssistant = React.useCallback(() => onPress(), [onPress]);

  const spring = { damping: 18, stiffness: 220, mass: 0.7 };

  const pan = Gesture.Pan()
    .minDistance(6)
    .onStart(() => {
      'worklet';
      startX.value = translateX.value;
      startY.value = translateY.value;
      scale.value = withSpring(1.08);
    })
    .onUpdate((e) => {
      'worklet';
      translateX.value = clamp(startX.value + e.translationX, minX, maxX);
      translateY.value = clamp(startY.value + e.translationY, minY, maxY);
    })
    .onEnd(() => {
      'worklet';
      const snapX = translateX.value + SIZE / 2 < screenWidth / 2 ? minX : maxX;
      translateX.value = withSpring(snapX, spring);
      translateY.value = withSpring(clamp(translateY.value, minY, maxY), spring);
      scale.value = withSpring(1);
    });

  const tap = Gesture.Tap().onEnd(() => {
    'worklet';
    runOnJS(openAssistant)();
  });

  const gesture = Gesture.Race(pan, tap);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        pointerEvents="box-none"
        style={[{ position: 'absolute', top: 0, left: 0, zIndex: 9990 }, animatedStyle]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open Nahom AI Assistant"
          accessibilityHint="Drag to move. Tap to open the assistant."
          style={{
            width: SIZE,
            height: SIZE,
            borderRadius: SIZE / 2,
            backgroundColor: brand.navy,
            borderWidth: 2.5,
            borderColor: brand.orange,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: brand.orange,
            shadowOpacity: 0.45,
            shadowRadius: 14,
            shadowOffset: { width: 0, height: 6 },
            elevation: 10,
          }}
        >
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: brand.orange,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Sparkles size={20} color={brand.white} strokeWidth={2.2} />
          </View>
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
}

export default AiAssistantFab;
