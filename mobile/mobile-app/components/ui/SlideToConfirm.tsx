import * as React from 'react';
import { ActivityIndicator, Animated, Easing, PanResponder, View, type LayoutChangeEvent } from 'react-native';
import * as Haptics from 'expo-haptics';
import { ChevronsRight } from 'lucide-react-native';
import { Text } from './text';
import { brand } from '../../lib/theme/tokens';

type SlideToConfirmProps = {
  /** Track label, e.g. "Slide to continue". */
  label: string;
  onConfirm: () => void;
  loading?: boolean;
  disabled?: boolean;
  /** Skip auto-translation (label already translated). */
  skipTranslate?: boolean;
};

const HEIGHT = 56;
const PAD = 4;
const KNOB = HEIGHT - PAD * 2;
const CONFIRM_AT = 0.85;

/**
 * Drag the knob to the end of the track to confirm. Releasing early springs it back.
 * Screen-reader users activate it with a normal double tap (accessibilityActions).
 */
export function SlideToConfirm({ label, onConfirm, loading = false, disabled = false, skipTranslate }: SlideToConfirmProps) {
  const x = React.useRef(new Animated.Value(0)).current;
  const maxRef = React.useRef(0);
  const [trackWidth, setTrackWidth] = React.useState(0);
  const inactive = disabled || loading;
  const inactiveRef = React.useRef(inactive);
  inactiveRef.current = inactive;
  const confirmRef = React.useRef(onConfirm);
  confirmRef.current = onConfirm;

  const reset = React.useCallback(() => {
    Animated.spring(x, { toValue: 0, useNativeDriver: false, speed: 16, bounciness: 6 }).start();
  }, [x]);

  // Once the action finishes (loading goes false) slide the knob home.
  React.useEffect(() => {
    if (!loading) reset();
  }, [loading, reset]);

  const complete = React.useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    Animated.timing(x, {
      toValue: maxRef.current,
      duration: 120,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    }).start(() => {
      confirmRef.current();
      // If the parent doesn't enter a loading state (e.g. validation failed), return the knob.
      setTimeout(() => {
        if (!inactiveRef.current) reset();
      }, 450);
    });
  }, [reset, x]);

  const responder = React.useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !inactiveRef.current,
        onMoveShouldSetPanResponder: (_e, g) => !inactiveRef.current && Math.abs(g.dx) > 4,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        },
        onPanResponderMove: (_e, g) => {
          x.setValue(Math.max(0, Math.min(g.dx, maxRef.current)));
        },
        onPanResponderRelease: (_e, g) => {
          if (maxRef.current > 0 && g.dx >= maxRef.current * CONFIRM_AT) complete();
          else reset();
        },
        onPanResponderTerminate: () => reset(),
      }),
    [complete, reset, x],
  );

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    maxRef.current = Math.max(0, w - KNOB - PAD * 2);
    setTrackWidth(w);
  };

  const max = Math.max(1, trackWidth - KNOB - PAD * 2);
  const fillWidth = x.interpolate({ inputRange: [0, max], outputRange: [KNOB + PAD * 2, trackWidth || KNOB], extrapolate: 'clamp' });
  const labelOpacity = x.interpolate({ inputRange: [0, max * 0.6], outputRange: [1, 0], extrapolate: 'clamp' });

  return (
    <View
      onLayout={onLayout}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityHint="Slide right to confirm, or double tap"
      accessibilityState={{ disabled: inactive, busy: loading }}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'activate' && !inactive) onConfirm();
      }}
      style={{
        height: HEIGHT,
        borderRadius: HEIGHT / 2,
        backgroundColor: brand.navy,
        opacity: disabled ? 0.5 : 1,
        overflow: 'hidden',
        justifyContent: 'center',
      }}
    >
      {/* Orange trail that follows the knob */}
      <Animated.View
        pointerEvents="none"
        style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: fillWidth, backgroundColor: 'rgba(255,138,36,0.28)', borderRadius: HEIGHT / 2 }}
      />
      <Animated.View pointerEvents="none" style={{ opacity: labelOpacity, paddingLeft: KNOB + PAD * 2, paddingRight: 16, alignItems: 'center' }}>
        <Text
          skipTranslate={skipTranslate}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          className="text-base font-bold"
          style={{ color: '#FFFFFF', letterSpacing: 0.2 }}
        >
          {label}
        </Text>
      </Animated.View>
      <Animated.View
        {...responder.panHandlers}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        style={{
          position: 'absolute',
          left: PAD,
          width: KNOB,
          height: KNOB,
          borderRadius: KNOB / 2,
          backgroundColor: brand.orange,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ translateX: x }],
          shadowColor: '#000',
          shadowOpacity: 0.25,
          shadowRadius: 6,
          shadowOffset: { width: 0, height: 2 },
          elevation: 3,
        }}
      >
        {loading ? <ActivityIndicator color="#FFFFFF" /> : <ChevronsRight size={24} color="#FFFFFF" strokeWidth={2.5} />}
      </Animated.View>
    </View>
  );
}

export default SlideToConfirm;
