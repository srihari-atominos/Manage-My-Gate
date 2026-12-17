import { Dimensions, Platform } from 'react-native';
import { rem } from 'nativewind';

/**
 * Base unit (in points) behind every rem-based class: spacing, type, control
 * heights. iPad gets a larger unit for bigger, touch-friendly UI; phones and
 * Android stay at 16. Requires `inlineRem: false` in metro.config.js.
 */
const isPad = Platform.OS === 'ios' && Platform.isPad;
const { width, height } = Dimensions.get('screen');

/** Multiplier for sizes that are plain numbers (icon sizes, inline styles). */
export const uiScale = !isPad ? 1 : Math.min(width, height) >= 1000 ? 19 / 16 : 18 / 16;

// NativeWind defaults to 14 on native when rem is not inlined, so always set it.
if (Platform.OS !== 'web') rem?.set(16 * uiScale);
