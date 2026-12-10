/**
 * Haptic feedback helpers. expo-haptics is loaded lazily and every call is wrapped, so a build that does not
 * contain the native module yet (e.g. an OTA update on an older binary) simply gives no vibration.
 */
type HapticsModule = {
  notificationAsync: (type: any) => Promise<void>;
  impactAsync: (style: any) => Promise<void>;
  NotificationFeedbackType: { Success: any; Warning: any; Error: any };
  ImpactFeedbackStyle: { Light: any; Medium: any };
};

let cached: HapticsModule | null | undefined;
const getHaptics = (): HapticsModule | null => {
  if (cached !== undefined) return cached;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    cached = require('expo-haptics') as HapticsModule;
  } catch {
    cached = null;
  }
  return cached;
};

const safe = (fn: (h: HapticsModule) => Promise<void>) => {
  try {
    const h = getHaptics();
    if (h) fn(h).catch(() => undefined);
  } catch {
    /* no haptics available */
  }
};

/** A pass was created, a payment went through, a booking was confirmed. */
export const successHaptic = () => safe((h) => h.notificationAsync(h.NotificationFeedbackType.Success));
export const warningHaptic = () => safe((h) => h.notificationAsync(h.NotificationFeedbackType.Warning));
export const errorHaptic = () => safe((h) => h.notificationAsync(h.NotificationFeedbackType.Error));
export const tapHaptic = () => safe((h) => h.impactAsync(h.ImpactFeedbackStyle.Light));
