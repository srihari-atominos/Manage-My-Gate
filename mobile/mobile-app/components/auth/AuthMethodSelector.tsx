import * as React from 'react';
import { Animated, PanResponder, Pressable, View } from 'react-native';
import { Mail, Phone } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme/useTheme';
import { elevation, radius } from '@/lib/theme/tokens';

type AuthMode = 'basic' | 'phone';

export function AuthMethodSelector({ value, onChange, emailLabel, otpLabel, reduceMotion, disabled = false, tone = 'light' }: {
  value: AuthMode;
  onChange: (value: AuthMode) => void;
  emailLabel: string;
  otpLabel: string;
  reduceMotion: boolean;
  disabled?: boolean;
  /** 'dark' for the navy sign-in hero. */
  tone?: 'light' | 'dark';
}) {
  const { colors: themeColors } = useTheme();
  const colors = tone === 'dark'
    ? { ...themeColors, muted: 'rgba(255, 255, 255, 0.08)', card: 'rgba(255, 255, 255, 0.16)', foreground: '#FFFFFF', mutedForeground: 'rgba(255, 255, 255, 0.6)', primary: '#FF8A24' }
    : themeColors;
  const [width, setWidth] = React.useState(0);
  const position = React.useRef(new Animated.Value(value === 'basic' ? 0 : 1)).current;
  const segmentWidth = Math.max(0, (width - 8) / 2);
  const animateTo = React.useCallback((mode: AuthMode) => {
    Animated.spring(position, {
      toValue: mode === 'basic' ? 0 : 1,
      stiffness: 260,
      damping: 28,
      mass: 1,
      useNativeDriver: true,
      ...(reduceMotion ? { overshootClamping: true } : {}),
    }).start();
  }, [position, reduceMotion]);

  React.useEffect(() => {
    if (reduceMotion) position.setValue(value === 'basic' ? 0 : 1);
    else animateTo(value);
  }, [value, reduceMotion, position, animateTo]);

  const responder = React.useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => !disabled && Math.abs(gesture.dx) > 8 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
    onPanResponderMove: (_, gesture) => {
      if (segmentWidth) position.setValue(Math.max(0, Math.min(1, (value === 'basic' ? 0 : 1) + gesture.dx / segmentWidth)));
    },
    onPanResponderRelease: (_, gesture) => {
      const next = gesture.dx > 20 ? 'phone' : gesture.dx < -20 ? 'basic' : value;
      onChange(next);
      if (reduceMotion) position.setValue(next === 'basic' ? 0 : 1);
      else animateTo(next);
    },
    onPanResponderTerminate: () => {
      if (reduceMotion) position.setValue(value === 'basic' ? 0 : 1);
      else animateTo(value);
    },
  }), [disabled, segmentWidth, value, position, onChange, animateTo, reduceMotion]);

  return (
    <View
      {...responder.panHandlers}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{
        flexDirection: 'row',
        padding: 4,
        borderRadius: radius.xl,
        backgroundColor: colors.muted,
        opacity: disabled ? 0.6 : 1,
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 4,
          top: 4,
          bottom: 4,
          width: segmentWidth,
          borderRadius: radius.lg,
          backgroundColor: colors.card,
          ...elevation.card,
          transform: [{ translateX: position.interpolate({ inputRange: [0, 1], outputRange: [0, segmentWidth] }) }],
        }}
      >
      </Animated.View>

      {(['basic', 'phone'] as const).map((mode) => {
        const isSelected = value === mode;
        const textColor = isSelected ? colors.foreground : colors.mutedForeground;
        const iconColor = isSelected ? colors.primary : colors.mutedForeground;

        return (
          <Pressable className="active:opacity-70"
            key={mode}
            disabled={disabled}
            onPress={() => onChange(mode)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected, disabled }}
            accessibilityLabel={mode === 'basic' ? emailLabel : otpLabel}
            style={{
              flex: 1,
              minHeight: 44,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 4,
              borderRadius: radius.lg,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minWidth: 0 }}>
              {mode === 'basic' ? (
                <Mail size={16} color={iconColor} strokeWidth={2.2} />
              ) : (
                <Phone size={16} color={iconColor} strokeWidth={2.2} />
              )}
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={{
                  color: textColor,
                  fontSize: 13.5,
                  fontWeight: isSelected ? '700' : '600',
                  textAlign: 'center',
                  flexShrink: 1,
                }}
              >
                {mode === 'basic' ? emailLabel : otpLabel}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
