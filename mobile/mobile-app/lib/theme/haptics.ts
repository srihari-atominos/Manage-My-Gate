/**
 * Haptics.
 *
 * One place for every buzz in the app, so the vocabulary stays small and the
 * phone never feels chatty: a light tick for an ordinary press, a firmer one
 * for an action that commits or destroys, and the system notification
 * patterns for outcomes. Every call is fire-and-forget and silently does
 * nothing on web, on a simulator, or on a device with haptics turned off.
 */
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

const supported = Platform.OS === 'ios' || Platform.OS === 'android';

const fire = (run: () => Promise<unknown>) => {
  if (!supported) return;
  // A failed haptic must never surface to the caller or break a press.
  run().catch(() => {});
};

export const haptics = {
  /** An ordinary button or row press. */
  tap: () => fire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** Moving between tabs, chips, segments — lighter than a press. */
  select: () => fire(() => Haptics.selectionAsync()),
  /** An action that commits: submit, pay, confirm, send. */
  commit: () => fire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  /** An irreversible or emergency action. */
  heavy: () => fire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)),
  success: () => fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  error: () => fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};

export default haptics;
