import { storage } from '@/src/utils/storage';

const KEY = 'sos_shake_enabled';
type Listener = (enabled: boolean) => void;
const listeners = new Set<Listener>();

/** Shake-to-SOS is off until the resident turns it on, so a bumpy ride never raises an alert by surprise. */
export const getShakeSosEnabled = async (): Promise<boolean> => {
  try {
    return (await storage.getItem(KEY)) === 'true';
  } catch {
    return false;
  }
};

export const setShakeSosEnabled = async (enabled: boolean): Promise<void> => {
  try {
    await storage.setItem(KEY, enabled ? 'true' : 'false');
  } catch {
    /* keep the in-memory change below even if storage fails */
  }
  listeners.forEach((l) => l(enabled));
};

export const subscribeShakeSos = (listener: Listener): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
