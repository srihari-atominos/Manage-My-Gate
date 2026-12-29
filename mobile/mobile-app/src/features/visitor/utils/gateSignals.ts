import { Platform, Vibration } from 'react-native';
import * as Speech from 'expo-speech';
import { isGuardSosAlarmActive } from '@/src/features/sos/services/sosAlarmService';
import i18n from '@/src/utils/i18n';

const VOICES: Record<string, string> = {
  en: 'en-IN', hi: 'hi-IN', ta: 'ta-IN', te: 'te-IN', kn: 'kn-IN', ml: 'ml-IN', ar: 'ar-SA',
};

/** One short buzz for yes, three long ones for no: tellable apart with the phone in a pocket. */
const APPROVED_BUZZ = [0, 150];
const DENIED_BUZZ = [0, 500, 200, 500, 200, 500];

/** Tells the guard an answer has arrived, by vibration and by voice in the app's language. */
export function signalDecision(approved: boolean, spoken: string) {
  // An emergency owns the speaker and the vibration motor.
  if (isGuardSosAlarmActive()) return;
  if (Platform.OS !== 'web') {
    try {
      Vibration.vibrate(approved ? APPROVED_BUZZ : DENIED_BUZZ);
    } catch {
      // no vibration motor
    }
  }
  try {
    Speech.stop();
    Speech.speak(spoken, {
      language: VOICES[i18n.getCurrentLanguage()] || 'en-IN',
      pitch: approved ? 1.15 : 0.8,
      rate: 0.95,
    });
  } catch {
    // no speech engine
  }
}
