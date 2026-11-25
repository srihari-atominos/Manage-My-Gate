import React from 'react';
import { View, Pressable, Platform, useWindowDimensions, StyleSheet } from 'react-native';
import Svg, { Defs, Mask, Rect, Circle } from 'react-native-svg';
import { Text } from '../ui/text';
import { ArrowUpRight } from 'lucide-react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useTranslation } from '../../src/utils/i18n';
import { useColorScheme } from 'nativewind';

export type SmartCardStatusVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export interface SmartCardStatusBadge {
  label: string;
  variant?: SmartCardStatusVariant;
  dot?: boolean;
}

export interface ActionTileProps {
  icon: React.ReactNode;
  label: string;
  subtitle?: string;
  metaValue?: string;
  statusBadge?: SmartCardStatusBadge | string;
  progress?: number;
  footerText?: string;
  onPress: () => void;
  badge?: string;
  badgeColor?: string;
  iconBgColor?: string;
  iconShapeClass?: string;
  containerClassName?: string;
  showArrow?: boolean;
  isAccent?: boolean;
  accentBg?: string;
  variant?: 'default' | 'metallic';
  hasHangerHole?: boolean;
}

export const ActionTile: React.FC<ActionTileProps> = ({
  icon,
  label,
  subtitle,
  metaValue,
  onPress,
  iconBgColor,
  iconShapeClass,
  containerClassName = 'w-[31.6%]',
  showArrow = false,
  isAccent = false,
  accentBg,
  variant = 'metallic',
  hasHangerHole = false,
}) => {
  const { translateText, language } = useTranslation();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const isAndroid = Platform.OS === 'android';
  const { width: screenWidth } = useWindowDimensions();

  // Detect grid density (4-column vs 3-column)
  const isFourColumn =
    containerClassName.includes('23') ||
    containerClassName.includes('24') ||
    containerClassName.includes('w-1/4');

  // Adaptive squircle dimensions based on screen width and column density
  const isNarrowScreen = screenWidth <= 375;
  const isLargeScreen = screenWidth >= 420;

  const iconBoxSize = isFourColumn
    ? isNarrowScreen
      ? 54
      : isLargeScreen
        ? 62
        : 58
    : isNarrowScreen
      ? 62
      : isLargeScreen
        ? 70
        : 66;

  // Single UI-thread shared value (0 = raised, 1 = pressed) drives both the tile
  // and its icon using transform-only styles; no layout or shadow animation.
  const pressed = useSharedValue(0);
  const reduceMotion = useReducedMotion();

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(pressed.value, [0, 1], [0, 1], Extrapolation.CLAMP) },
      { scale: interpolate(pressed.value, [0, 1], [1, 0.95], Extrapolation.CLAMP) },
    ],
  }));

  const iconAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(pressed.value, [0, 1], [1, 0.92], Extrapolation.CLAMP) }],
  }));

  const handlePressIn = () => {
    if (!reduceMotion) {
      pressed.value = withTiming(1, { duration: 80 });
    }
  };

  const handlePressOut = () => {
    if (!reduceMotion) {
      pressed.value = withTiming(0, { duration: 140 });
    }
  };

  const displaySubtitle = metaValue || subtitle;
  const translatedLabel = translateText(label);
  const translatedSubtitle = displaySubtitle ? translateText(displaySubtitle) : '';

  // Responsive 2-line balanced typography so titles never truncate or shrink into micro-text
  const tileFontSize = isFourColumn ? 11.5 : 12.5;
  const tileLineHeight = isFourColumn ? 14 : 15.5;

  return (
    <View className={`items-center justify-start ${containerClassName}`}>
      <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={{ alignItems: 'center', width: '100%' }}
        accessibilityRole="button"
        accessibilityLabel={`${translatedLabel}${translatedSubtitle ? ` ${translatedSubtitle}` : ''}`}>
        <Animated.View style={[animatedStyle, { alignItems: 'center', width: '100%' }]}>
          {/* Squircle Icon Box - Brushed Metallic Plate Architecture */}
          {(() => {
            const isMetallic = variant === 'metallic';
            const cardBg = isAccent
              ? accentBg || (isDark ? '#FF7B3D' : '#FF7A3D')
              : isMetallic
                ? isDark
                  ? '#231F19' // Brushed titanium / gunmetal bronze
                  : '#F7F5F0' // Brushed champagne gold / metallic pearl
                : isDark
                  ? '#1C1C20'
                  : '#FFFFFF';

            const cardBorder = isAccent
              ? isDark
                ? 'rgba(255, 106, 0, 0.4)'
                : 'rgba(234, 88, 12, 0.4)'
              : isMetallic
                ? isDark
                  ? 'rgba(110, 92, 67, 0.45)'
                  : 'rgba(180, 160, 130, 0.4)'
                : isDark
                  ? 'rgba(255, 255, 255, 0.12)'
                  : 'rgba(234, 88, 12, 0.12)';

            const cardBottomBorder = isAccent
              ? isDark
                ? 'rgba(255, 106, 0, 0.6)'
                : 'rgba(234, 88, 12, 0.6)'
              : isMetallic
                ? isDark
                  ? 'rgba(160, 130, 85, 0.6)'
                  : 'rgba(150, 130, 100, 0.5)'
                : isDark
                  ? 'rgba(255, 255, 255, 0.2)'
                  : 'rgba(234, 88, 12, 0.2)';

            const borderRadius = isFourColumn ? 16 : 18;
            const isMaskedCutout = hasHangerHole && isMetallic && !showArrow;
            const holeTop = isFourColumn ? 4 : 5;
            const holeRight = isFourColumn ? 4 : 5;
            const washerSize = isFourColumn ? 13 : 15;
            const holeCutoutRadius = isFourColumn ? 3.5 : 4.0;
            const holeCenterX = iconBoxSize - holeRight - washerSize / 2;
            const holeCenterY = holeTop + washerSize / 2;

            return (
              <View
                style={{
                  width: iconBoxSize,
                  height: iconBoxSize,
                  borderRadius,
                  backgroundColor: isMaskedCutout ? 'transparent' : cardBg,
                  borderColor: cardBorder,
                  borderBottomColor: cardBottomBorder,
                  borderWidth: 1,
                  borderBottomWidth: 2,
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative',
                  ...(isAndroid
                    ? {
                        elevation: isMetallic ? 3 : 2,
                        shadowColor: '#000000',
                      }
                    : {
                        shadowColor: isDark ? '#000000' : isMetallic ? '#7A6B52' : '#EA580C',
                        shadowOffset: { width: 0, height: isMetallic ? 3 : 2 },
                        shadowOpacity: isDark ? (isMetallic ? 0.45 : 0.35) : (isMetallic ? 0.12 : 0.08),
                        shadowRadius: isMetallic ? 6 : 5,
                      }),
                }}>
                {/* SVG Masked Plate with True Physical Cutout Hole (Zero Color Applied) */}
                {isMaskedCutout ? (
                  <Svg width={iconBoxSize} height={iconBoxSize} style={StyleSheet.absoluteFill} pointerEvents="none">
                    <Defs>
                      <Mask id={`tile-cutout-${iconBoxSize}-${isDark ? 'd' : 'l'}`}>
                        {/* White squircle fills the plate surface */}
                        <Rect x="0" y="0" width={iconBoxSize} height={iconBoxSize} rx={borderRadius} fill="#FFFFFF" />
                        {/* Black circle carves out 0% opacity (true transparent negative space) */}
                        <Circle cx={holeCenterX} cy={holeCenterY} r={holeCutoutRadius} fill="#000000" />
                      </Mask>
                    </Defs>
                    <Rect
                      x="0"
                      y="0"
                      width={iconBoxSize}
                      height={iconBoxSize}
                      rx={borderRadius}
                      fill={cardBg}
                      mask={`url(#tile-cutout-${iconBoxSize}-${isDark ? 'd' : 'l'})`}
                    />
                  </Svg>
                ) : null}

                {showArrow ? (
                  <View className="absolute right-1 top-1 z-10 h-4 w-4 items-center justify-center rounded-full border border-border/40 bg-secondary">
                    <ArrowUpRight size={9} className="text-muted-foreground" />
                  </View>
                ) : null}

                {/* Top-Right Countersunk CNC Drilled Hole Bezel - Zero Background Color Applied */}
                {isMaskedCutout ? (
                  <View
                    testID="action-tile-hanger-hole"
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      top: holeTop,
                      right: holeRight,
                      width: washerSize,
                      height: washerSize,
                      borderRadius: washerSize / 2,
                      borderColor: isDark ? '#6E5C43' : '#9E8D72',
                      borderWidth: 1.5,
                      backgroundColor: 'transparent', // Zero background color applied!
                      shadowColor: '#000000',
                      shadowOffset: { width: 0, height: 1 },
                      shadowOpacity: isDark ? 0.35 : 0.15,
                      shadowRadius: 1,
                      elevation: 1,
                      zIndex: 5,
                    }}
                  />
                ) : null}

                {/* Centered Line Icon with Brushed Medallion Inset */}
                <Animated.View className="items-center justify-center" style={iconAnimatedStyle}>
                  {isMetallic ? (
                    <View
                      style={{
                        width: isFourColumn ? 32 : 36,
                        height: isFourColumn ? 32 : 36,
                        borderRadius: isFourColumn ? 16 : 18,
                        backgroundColor: isDark ? 'rgba(0, 0, 0, 0.32)' : 'rgba(255, 255, 255, 0.55)',
                        borderColor: isDark ? 'rgba(200, 175, 135, 0.16)' : 'rgba(180, 160, 130, 0.3)',
                        borderWidth: 1,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}>
                      {icon}
                    </View>
                  ) : (
                    icon
                  )}
                </Animated.View>
              </View>
            );
          })()}

          {/* Label Container: Balanced 2 lines with consistent min-height for clean row alignment */}
          <View className="mt-1.5 w-full items-center justify-start px-0.5" style={{ minHeight: isFourColumn ? 28 : 32 }}>
            <Text
              numberOfLines={2}
              adjustsFontSizeToFit={true}
              minimumFontScale={0.88}
              style={[
                {
                  fontSize: tileFontSize,
                  lineHeight: tileLineHeight,
                  textAlign: 'center',
                },
                language === 'ar'
                  ? { fontSize: Math.max(tileFontSize, 11) }
                  : undefined,
              ]}
              className="w-full text-center font-bold tracking-tight text-foreground">
              {translatedLabel}
            </Text>
          </View>
        </Animated.View>
      </Pressable>
    </View>
  );
};

export const MemoizedActionTile = React.memo(ActionTile);
export default MemoizedActionTile;
