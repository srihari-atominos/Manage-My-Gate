export interface VoicePreset {
  id: string;
  name: string;
  shortName: string;
  gender: 'male' | 'female';
  tone: string;
  description: string;
  rate: number;
  pitch: number;
  language: string;
  geminiVoice: string;
  systemVoiceIdentifier?: string;
  samplePhrase: string;
  fishAudioModelId?: string;
}

export const VOICE_STORAGE_KEY = 'nahom_voice_preset';
export const DEFAULT_VOICE_ID = 'jarvis_male';

export const VOICE_PRESETS: VoicePreset[] = [
  {
    id: 'jarvis_male',
    name: 'J.A.R.V.I.S. (British Male)',
    shortName: 'J.A.R.V.I.S.',
    gender: 'male',
    tone: 'Sophisticated & Deliberate',
    description: 'Polished British baritone, deliberate pacing, unflappable and composed.',
    rate: 0.98,
    pitch: 0.98,
    language: 'en-GB',
    geminiVoice: 'Charon',
    systemVoiceIdentifier: 'en-GB',
    fishAudioModelId: '612b878b113047d9a770c069c8b4fdfe',
    samplePhrase: 'At your service, sir. All community systems are online. How may I be of assistance today?',
  },
  {
    id: 'friday_female',
    name: 'F.R.I.D.A.Y. (British Female)',
    shortName: 'F.R.I.D.A.Y.',
    gender: 'female',
    tone: 'Poised & Crisp',
    description: 'Articulate British female, measured delivery, precise and attentive.',
    rate: 1.00,
    pitch: 1.01,
    language: 'en-GB',
    geminiVoice: 'Aoede',
    systemVoiceIdentifier: 'en-GB',
    samplePhrase: 'Right away. Maintenance ticket CMP-1049 has been assigned. What would you like to review next?',
  },
  {
    id: 'melody_female',
    name: 'Melody (Warm Female)',
    shortName: 'Melody',
    gender: 'female',
    tone: 'Warm & Conversational',
    description: 'Friendly, naturally melodic, cheerful community assistant.',
    rate: 0.96,
    pitch: 1.12,
    language: 'en-US',
    geminiVoice: 'Aoede',
    systemVoiceIdentifier: 'en-US-AvaMultilingualNeural',
    samplePhrase: "Hey there! Great news, your swimming pool booking for tomorrow is all set. You're completely good to go!",
  },
  {
    id: 'dynamic_male',
    name: 'Dynamic (Upbeat Male)',
    shortName: 'Dynamic',
    gender: 'male',
    tone: 'Upbeat & Direct',
    description: 'Direct, modern, confident and quick.',
    rate: 1.00,
    pitch: 1.00,
    language: 'en-US',
    geminiVoice: 'Puck',
    systemVoiceIdentifier: 'en-US-GuyNeural',
    fishAudioModelId: '802e3bc2b27e49c2995d23ef70e6ac89',
    samplePhrase: "Hey there! I'm ready to help you with dues, bookings, and passes whenever you need.",
  },
  {
    id: 'serene_female',
    name: 'Serene (Calm Female)',
    shortName: 'Serene',
    gender: 'female',
    tone: 'Calm & Gentle',
    description: 'Soft, relaxing cadence, peaceful community companion.',
    rate: 0.88,
    pitch: 0.98,
    language: 'en-US',
    geminiVoice: 'Kore',
    systemVoiceIdentifier: 'en-US-JennyNeural',
    samplePhrase: 'Good day. I am here to help you enjoy a peaceful and seamless community experience.',
  },
];

export const getVoicePreset = (id?: string | null): VoicePreset => {
  if (!id) return VOICE_PRESETS[0];
  const found = VOICE_PRESETS.find((v) => v.id === id);
  return found || VOICE_PRESETS[0];
};
