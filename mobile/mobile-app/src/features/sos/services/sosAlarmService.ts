import { Platform, Vibration } from 'react-native';
import * as Speech from 'expo-speech';

let alarmInterval: ReturnType<typeof setInterval> | null = null;
let alarmActive = false;
let webAudioCtx: any = null;

const ALARM_PATTERN = [0, 700, 250, 700, 250, 700];

const playWebSirenBeep = () => {
  try {
    const AudioCtx = (globalThis as any).AudioContext || (globalThis as any).webkitAudioContext;
    if (!AudioCtx) return;
    if (!webAudioCtx) webAudioCtx = new AudioCtx();
    if (webAudioCtx.state === 'suspended') {
      webAudioCtx.resume().catch(() => {});
    }
    const now = webAudioCtx.currentTime;
    [0, 0.28, 0.56].forEach((offset, i) => {
      const osc = webAudioCtx.createOscillator();
      const gain = webAudioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i % 2 === 0 ? 880 : 660, now + offset);
      gain.gain.setValueAtTime(0.25, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.22);
      osc.connect(gain);
      gain.connect(webAudioCtx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.23);
    });
  } catch {
    // Browser autoplay policy may block audio before first user gesture
  }
};

/**
 * Starts an audible + tactile SOS emergency alarm for security guards.
 * Uses repeating device vibration and spoken emergency announcement (plus Web Audio siren on web).
 */
export function startGuardSosAlarm(villaNumber?: string, residentName?: string) {
  stopGuardSosAlarm();
  alarmActive = true;

  const villaLabel = villaNumber ? `Villa ${villaNumber}` : 'a residence';
  const spokenMessage = `Emergency SOS alert from ${residentName || 'resident'} at ${villaLabel}. Please respond immediately.`;

  if (Platform.OS === 'web') {
    const speakWeb = () => {
      if (!alarmActive) return;
      playWebSirenBeep();
      try {
        const synth = (globalThis as any).speechSynthesis;
        const Utterance = (globalThis as any).SpeechSynthesisUtterance;
        if (synth && Utterance) {
          synth.cancel();
          synth.speak(new Utterance(spokenMessage));
        }
      } catch {
        // Ignore speech synthesis errors on web
      }
    };
    speakWeb();
    alarmInterval = setInterval(speakWeb, 7500);
    return;
  }

  try {
    Vibration.vibrate(ALARM_PATTERN, true);
  } catch {
    // Ignore vibration errors on unsupported devices
  }

  const speakAlert = () => {
    if (!alarmActive) return;
    try {
      Speech.stop();
      Speech.speak(spokenMessage, {
        language: 'en-US',
        pitch: 1.05,
        rate: 0.95,
      });
    } catch {
      // Ignore speech synthesis errors
    }
  };

  speakAlert();
  alarmInterval = setInterval(speakAlert, 7500);
}

/**
 * Stops the active guard SOS alarm and clears vibration/speech.
 */
export function stopGuardSosAlarm() {
  alarmActive = false;
  if (alarmInterval) {
    clearInterval(alarmInterval);
    alarmInterval = null;
  }
  if (Platform.OS === 'web') {
    try {
      (globalThis as any).speechSynthesis?.cancel();
    } catch {
      // Ignore
    }
    return;
  }
  try {
    Vibration.cancel();
  } catch {
    // Ignore
  }
  try {
    Speech.stop();
  } catch {
    // Ignore
  }
}

export function isGuardSosAlarmActive() {
  return alarmActive;
}

export default {
  startGuardSosAlarm,
  stopGuardSosAlarm,
  isGuardSosAlarmActive,
};
