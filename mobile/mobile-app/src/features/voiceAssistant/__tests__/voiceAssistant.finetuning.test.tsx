import React from 'react';
import { render, fireEvent, cleanup, act, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import voiceAssistantReducer, {
  setStatus,
  setTranscriptSnippet,
  setSelectedVoiceId,
} from '../store/voiceAssistantSlice';
import authReducer from '../../auth/store/authSlice';
import textToSpeechService from '../services/textToSpeechService';
import speechRecognitionService from '../services/speechRecognitionService';
import { VoiceAssistantModal } from '../components/VoiceAssistantModal';
import { VoicePersonalitySelectorSheet } from '../components/VoicePersonalitySelectorSheet';
import {
  VOICE_PRESETS,
  DEFAULT_VOICE_ID,
  getVoicePreset,
  VOICE_STORAGE_KEY,
} from '../constants/voicePresets';
import storage from '../../../utils/storage';
import * as Speech from 'expo-speech';

// These tests cover an assistant the user has already agreed to share data with.
jest.mock('../utils/aiConsent', () => ({
  peekAiConsent: () => true,
  hasAiConsent: () => Promise.resolve(true),
  grantAiConsent: () => Promise.resolve(),
  revokeAiConsent: () => Promise.resolve(),
}));

jest.mock('expo-speech', () => ({
  speak: jest.fn((text, opts) => {
    opts?.onDone?.();
  }),
  stop: jest.fn(),
  isSpeakingAsync: jest.fn().mockResolvedValue(false),
}));

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, navigate: jest.fn() }),
  usePathname: () => '/(resident)/dashboard',
}));

jest.mock('../services/speechRecognitionService', () => ({
  isAvailable: jest.fn().mockReturnValue(true),
  checkPermission: jest.fn().mockResolvedValue(true),
  requestPermission: jest.fn().mockResolvedValue(true),
  startListening: jest.fn().mockResolvedValue(true),
  stopListening: jest.fn().mockResolvedValue(true),
  cancelListening: jest.fn().mockResolvedValue(true),
  canSubmit: jest.fn().mockReturnValue(true),
  markSubmitted: jest.fn(),
  resetSubmission: jest.fn(),
  clearSubmissionHistory: jest.fn(),
}));

const mockSendChatMessage = jest.fn();
jest.mock('../services/aiAssistantApi', () => ({
  sendChatMessage: (...args: any[]) => mockSendChatMessage(...args),
  fetchAssistantConfig: jest.fn().mockResolvedValue({
    authorizedFeatures: [],
  }),
  releaseAssistantSession: jest.fn().mockResolvedValue({ released: true }),
}));

function createTestStore(preloadedState?: any) {
  return configureStore({
    reducer: {
      voiceAssistant: voiceAssistantReducer,
      auth: authReducer,
    },
    preloadedState: {
      auth: {
        isAuthenticated: true,
        user: {
          id: 'user_aarav',
          name: 'Aarav Sharma',
          role: 'Resident',
          unitNumber: 'Tower B - 402',
          email: 'aarav@nahom.test',
        },
        token: 'test-token',
        refreshToken: 'test-rt',
        loading: false,
        error: null,
        successMsg: null,
        otpSent: false,
        isInitialized: true,
        errorDetail: null,
        requiresRoleChoice: false,
        invitations: [],
        registrationCompleted: true,
      },
      voiceAssistant: {
        isModalOpen: true,
        mode: 'voice',
        status: 'idle',
        isMuted: false,
        isTtsEnabled: true,
        isGeneratingText: false,
        errorMessage: null,
        transcriptSnippet: '',
        elapsedSeconds: 0,
        maxDurationSeconds: 180,
        authorizedFeatures: [],
        lastNavigatedScreen: null,
        conversationState: null,
        messages: [],
      },
      ...preloadedState,
    },
  });
}

describe('Voice Assistant Fine-Tuning & Natural Speech Polish', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(async () => {
    await act(async () => {
      cleanup();
    });
  });

  describe('1. Natural TTS Speech Cleaning (textToSpeechService.cleanTextForSpeech)', () => {
    it('converts 24-hour time ranges to natural 12-hour spoken format', () => {
      const raw = 'The Tennis Court is open from 06:00 - 19:00 daily.';
      const cleaned = textToSpeechService.cleanTextForSpeech(raw);
      expect(cleaned).toBe('The Tennis Court is open from 6 AM to 7 PM daily.');
    });

    it('converts single 24-hour time values to spoken AM/PM times', () => {
      const raw = 'Your booking is scheduled at 18:30 in the evening.';
      const cleaned = textToSpeechService.cleanTextForSpeech(raw);
      expect(cleaned).toBe('Your booking is scheduled at 6:30 PM in the evening.');
    });

    it('expands ticket and invoice acronyms for natural comprehension', () => {
      const raw = 'Ticket CMP-1049 has been updated. Review INV-205 for payment details.';
      const cleaned = textToSpeechService.cleanTextForSpeech(raw);
      expect(cleaned).toBe(
        'Ticket Complaint ticket number 1049 has been updated. Review Invoice number 205 for payment details.'
      );
    });

    it('pronounces Rupee symbols and INR cleanly as rupees', () => {
      const raw = 'Total outstanding maintenance is ₹3,250, plus INR 150 court fee.';
      const cleaned = textToSpeechService.cleanTextForSpeech(raw);
      expect(cleaned).toBe('Total outstanding maintenance is 3,250 rupees, plus 150 rupees court fee.');
    });

    it('removes markdown asterisks, bullets, headers, and code snippets', () => {
      const raw = '### Summary\n- **Item 1**: Done\n- **Item 2**: Pending\n`code`';
      const cleaned = textToSpeechService.cleanTextForSpeech(raw);
      expect(cleaned).not.toContain('*');
      expect(cleaned).not.toContain('###');
      expect(cleaned).not.toContain('`');
      expect(cleaned).toContain('Item 1: Done, Item 2: Pending');
    });
  });

  describe('2. User-Grounding & Personalized Identity in Voice Assistant', () => {
    it('greets user with their first name and unit context in welcome bubble', async () => {
      const store = createTestStore({
        voiceAssistant: {
          isModalOpen: true,
          mode: 'chat',
          status: 'idle',
          messages: [
            {
              id: 'welcome_assistant',
              sender: 'assistant',
              text: "Hi, Aarav! I'm your NAHOM AI Assistant. How can I help you for Unit Tower B - 402 today?",
              timestamp: Date.now(),
            },
          ],
        },
      });

      const { getByText } = await render(
        <Provider store={store}>
          <VoiceAssistantModal />
        </Provider>
      );

      expect(getByText(/Hi, Aarav!/i)).toBeTruthy();
      expect(getByText(/Unit Tower B - 402/i)).toBeTruthy();
    });
  });

  describe('3. Frictionless Mic UX & Immediate Transcript Submission', () => {
    it('submits captured voice transcript immediately when mic button is pressed during listening', async () => {
      mockSendChatMessage.mockResolvedValueOnce({
        message: 'I have checked your dues.',
        actions: [],
      });

      const store = createTestStore({
        voiceAssistant: {
          isModalOpen: true,
          mode: 'voice',
          status: 'transcribing',
          isMuted: false,
          transcriptSnippet: 'Check my maintenance dues',
          messages: [],
        },
      });

      const { getByLabelText } = await render(
        <Provider store={store}>
          <VoiceAssistantModal />
        </Provider>
      );

      const micBtn = getByLabelText('Mute microphone');
      await act(async () => {
        fireEvent.press(micBtn);
      });

      expect(mockSendChatMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Check my maintenance dues',
        }),
        expect.anything()
      );
    });

    it('toggles mute when mic button is pressed with no transcript snippet', async () => {
      const store = createTestStore({
        voiceAssistant: {
          isModalOpen: true,
          mode: 'voice',
          status: 'listening',
          isMuted: false,
          transcriptSnippet: '',
          messages: [],
        },
      });

      const { getByLabelText } = await render(
        <Provider store={store}>
          <VoiceAssistantModal />
        </Provider>
      );

      const micBtn = getByLabelText('Mute microphone');
      await act(async () => {
        fireEvent.press(micBtn);
      });

      expect(store.getState().voiceAssistant.isMuted).toBe(true);
      expect(mockSendChatMessage).not.toHaveBeenCalled();
    });
  });

  describe('4. Multi-Voice Personalities & Atlas / Aria Fine-Tuning', () => {
    it('defines Atlas (British Male) with natural baritone cadence (0.98x rate, 0.98 pitch) as default flagship', () => {
      expect(DEFAULT_VOICE_ID).toBe('jarvis_male');
      const jarvis = getVoicePreset('jarvis_male');
      expect(jarvis.name).toBe('Atlas (British Male)');
      expect(jarvis.gender).toBe('male');
      expect(jarvis.rate).toBe(0.98);
      expect(jarvis.pitch).toBe(0.98);
      expect(jarvis.language).toBe('en-GB');
      expect(jarvis.geminiVoice).toBe('Charon');
    });

    it('defines Aria (British Female) with measured poise (1.00x rate, 1.01 pitch)', () => {
      const friday = getVoicePreset('friday_female');
      expect(friday.name).toBe('Aria (British Female)');
      expect(friday.gender).toBe('female');
      expect(friday.rate).toBe(1.00);
      expect(friday.pitch).toBe(1.01);
      expect(friday.language).toBe('en-GB');
      expect(friday.geminiVoice).toBe('Aoede');
    });

    it('falls back safely to Atlas for unknown or null voice IDs', () => {
      const fallback = getVoicePreset('unknown_voice_id');
      expect(fallback.id).toBe('jarvis_male');
      const nullFallback = getVoicePreset(null);
      expect(nullFallback.id).toBe('jarvis_male');
    });

    it('renders VoicePersonalitySelectorSheet with all presets and triggers audition preview', async () => {
      const onSelectVoice = jest.fn();
      const onPreviewVoice = jest.fn();
      const onClose = jest.fn();

      const { getByText, getByTestId } = await render(
        <VoicePersonalitySelectorSheet
          visible={true}
          onClose={onClose}
          selectedVoiceId="jarvis_male"
          onSelectVoice={onSelectVoice}
          onPreviewVoice={onPreviewVoice}
          presets={VOICE_PRESETS}
        />
      );

      expect(getByText('Nexa Voices')).toBeTruthy();
      expect(getByText('Atlas (British Male)')).toBeTruthy();
      expect(getByText('Aria (British Female)')).toBeTruthy();
      expect(getByText('Melody (Warm Female)')).toBeTruthy();

      // Audition Aria
      const fridayAuditionBtn = getByTestId('voice-preview-btn-friday_female');
      await act(async () => {
        fireEvent.press(fridayAuditionBtn);
      });
      expect(onPreviewVoice).toHaveBeenCalledWith('friday_female');

      // Select Aria
      const fridayCard = getByTestId('voice-preset-friday_female');
      await act(async () => {
        fireEvent.press(fridayCard);
      });
      expect(onSelectVoice).toHaveBeenCalledWith('friday_female');

      // Close modal
      const closeBtn = getByTestId('voice-personality-close-button');
      await act(async () => {
        fireEvent.press(closeBtn);
      });
      expect(onClose).toHaveBeenCalled();
    });

    it('allows user to open Voice Personality Selector from the header button in VoiceAssistantModal', async () => {
      const store = createTestStore({
        voiceAssistant: {
          isModalOpen: true,
          mode: 'chat',
          status: 'idle',
          selectedVoiceId: 'jarvis_male',
          messages: [],
        },
      });

      const { getByTestId, queryByTestId } = await render(
        <Provider store={store}>
          <VoiceAssistantModal />
        </Provider>
      );

      const personalityBtn = getByTestId('voice-personality-button');
      expect(personalityBtn).toBeTruthy();

      await act(async () => {
        fireEvent.press(personalityBtn);
      });

      expect(getByTestId('voice-personality-selector-sheet')).toBeTruthy();
    });

    it('passes calibrated rate (0.98x) and natural pitch (0.98) to Speech.speak for Atlas', async () => {
      await textToSpeechService.speak('At your service, sir. All community systems are online.', {
        rate: 0.98,
        pitch: 0.98,
        language: 'en-GB',
      });

      expect(Speech.speak).toHaveBeenCalledWith(
        'At your service, sir. All community systems are online.',
        expect.objectContaining({
          rate: 0.98,
          pitch: 0.98,
          language: 'en-GB',
        })
      );
    });

    it('passes poised rate (1.00x) and pitch (1.01) to Speech.speak for Aria.', async () => {
      await textToSpeechService.speak('Right away. Maintenance ticket CMP-1049 has been assigned.', {
        rate: 1.00,
        pitch: 1.01,
        language: 'en-GB',
      });

      expect(Speech.speak).toHaveBeenCalledWith(
        'Right away. Maintenance ticket Complaint ticket number 1049 has been assigned.',
        expect.objectContaining({
          rate: 1.00,
          pitch: 1.01,
          language: 'en-GB',
        })
      );
    });

    it('splits multi-sentence text into conversational sentence chunks for instant zero-latency playback', () => {
      const text = 'At your service, sir. All community systems are online. How may I be of assistance today?';
      const chunks = textToSpeechService.splitIntoConversationalSentences(text);
      expect(chunks).toEqual([
        'At your service, sir.',
        'All community systems are online.',
        'How may I be of assistance today?',
      ]);
    });

    it('cleans assistant acronyms and abbreviations for smooth pronunciation', () => {
      const raw = 'Welcome to NAHOM. J.A.R.V.I.S. is ready. F.R.I.D.A.Y. verified the AC in clubhouse.';
      const cleaned = textToSpeechService.cleanTextForSpeech(raw);
      expect(cleaned).toContain('Welcome to Nahom.');
      expect(cleaned).toContain('Jarvis is ready.');
      expect(cleaned).toContain('Friday verified the air conditioning in clubhouse.');
    });

    it('intelligently formats bracketed interactive choices into spoken conversational lists', () => {
      const rawChoices = 'What type of complaint would you like to raise? [Plumbing] [Electrical] [Security] [Housekeeping] [Other]';
      const cleaned = textToSpeechService.cleanTextForSpeech(rawChoices);
      expect(cleaned).toBe('What type of complaint would you like to raise? Plumbing, Electrical, Security, Housekeeping, or Other');

      const rawDual = 'Please choose a payment method: [Online Payment] [Digital Wallet]';
      const cleanedDual = textToSpeechService.cleanTextForSpeech(rawDual);
      expect(cleanedDual).toBe('Please choose a payment method: Online Payment, or Digital Wallet');

      const rawSingle = 'Priority set to [Urgent]';
      const cleanedSingle = textToSpeechService.cleanTextForSpeech(rawSingle);
      expect(cleanedSingle).toBe('Priority set to Urgent');
    });

    it('transforms screen-specific visual UI directives into conversational spoken wording', () => {
      const rawExpenses = 'Your recorded expenses total ₹12,500. Tap below to view full personal expense transactions.';
      const cleanedExpenses = textToSpeechService.cleanTextForSpeech(rawExpenses);
      expect(cleanedExpenses).toContain('12,500 rupees.');
      expect(cleanedExpenses).toContain('You can review all transaction details on your screen.');
      expect(cleanedExpenses).not.toContain('Tap below to view full personal expense transactions');

      const rawConfirmation = 'Please review the details and tap Confirm to proceed.';
      const cleanedConfirmation = textToSpeechService.cleanTextForSpeech(rawConfirmation);
      expect(cleanedConfirmation).toBe('Please review the details on your screen and confirm to proceed.');
    });
  });
});
