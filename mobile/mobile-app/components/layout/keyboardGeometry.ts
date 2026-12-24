import { Platform } from 'react-native';

type KeyboardCoordinates = { height?: number; screenY?: number } | null | undefined;

/**
 * Where the top edge of the keyboard sits, measured from the top of the screen.
 * Returns null when the event carries no usable size.
 *
 * Android reports the keyboard height *without* the navigation bar it also covers, so the bar's
 * inset has to be added back. iOS reports the position directly, except with "Prefer Cross-Fade
 * Transitions", where the position is 0 and only the height can be used.
 */
export function getKeyboardTop(
  coordinates: KeyboardCoordinates,
  screenHeight: number,
  bottomInset: number
): number | null {
  const height = coordinates?.height ?? 0;
  if (height <= 0) return null;
  if (Platform.OS === 'ios') {
    return coordinates?.screenY ? coordinates.screenY : screenHeight - height;
  }
  return screenHeight - height - bottomInset;
}
