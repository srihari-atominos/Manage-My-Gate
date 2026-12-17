import React from 'react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { render, fireEvent } from '@testing-library/react-native';

import voiceAssistantReducer from '../store/voiceAssistantSlice';
import { VoiceAssistantModal } from '../components/VoiceAssistantModal';

// Mock audioStreamService
// The user has not agreed to share data with the AI service yet.
jest.mock('../utils/aiConsent', () => ({
  peekAiConsent: () => false,
  hasAiConsent: () => Promise.resolve(false),
  grantAiConsent: () => Promise.resolve(),
  revokeAiConsent: () => Promise.resolve(),
}));

jest.mock('../services/audioStreamService', () => ({
  __esModule: true,
  default: {
    isSupported: jest.fn().mockReturnValue(true),
    checkMicrophonePermission: jest.fn().mockResolvedValue(true),
    requestMicrophonePermission: jest.fn().mockResolvedValue(true),
    startCapture: jest.fn().mockResolvedValue(true),
    stopCapture: jest.fn().mockResolvedValue(undefined),
    initPlayback: jest.fn().mockResolvedValue(undefined),
    playChunk: jest.fn().mockResolvedValue(undefined),
    clearPlayback: jest.fn().mockResolvedValue(undefined),
    stopPlayback: jest.fn().mockResolvedValue(undefined),
  },
  audioStreamService: {
    isSupported: jest.fn().mockReturnValue(true),
    checkMicrophonePermission: jest.fn().mockResolvedValue(true),
    requestMicrophonePermission: jest.fn().mockResolvedValue(true),
    startCapture: jest.fn().mockResolvedValue(true),
    stopCapture: jest.fn().mockResolvedValue(undefined),
    initPlayback: jest.fn().mockResolvedValue(undefined),
    playChunk: jest.fn().mockResolvedValue(undefined),
    clearPlayback: jest.fn().mockResolvedValue(undefined),
    stopPlayback: jest.fn().mockResolvedValue(undefined),
  },
}));

// Mock API calls
const mockReleaseSession = jest.fn().mockResolvedValue({ released: true });
const mockRequestSessionToken = jest.fn().mockResolvedValue({
  token: 'mock-ephemeral-token',
  expireTime: '2026-10-27T12:00:00Z',
  liveEndpoint: 'wss://generativelanguage.googleapis.com/ws/live',
  model: 'gemini-3.8-live',
  authorizedFeatures: [
    { id: 'amenities_discover', name: 'Discover Amenities', description: 'Book sports courts', route: '/(resident)/amenities/discover' },
    { id: 'billing_wallet', name: 'Digital Wallet', description: 'Prepaid balance', route: '/(resident)/billing/wallet' },
    { id: 'complaints_raise_ticket', name: 'Raise Ticket', description: 'Submit complaint', route: '/(resident)/complaints/raise-ticket' },
  ],
  sessionDurationSeconds: 180,
});

jest.mock('../services/aiAssistantApi', () => ({
  fetchAssistantConfig: jest.fn().mockResolvedValue({ enabled: true }),
  requestSessionToken: () => mockRequestSessionToken(),
  releaseAssistantSession: () => mockReleaseSession(),
}));

// Mock expo-router
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, navigate: jest.fn() }),
}));

const createMockStore = (initialStateOverride = {}) => {
  return configureStore({
    reducer: {
      voiceAssistant: voiceAssistantReducer,
    },
    preloadedState: {
      voiceAssistant: {
        status: 'idle',
        mode: 'chat',
        isModalOpen: false,
        isMuted: false,
        isGeneratingText: false,
        errorMessage: null,
        transcriptSnippet: '',
        elapsedSeconds: 0,
        maxDurationSeconds: 180,
        authorizedFeatures: [],
        lastNavigatedScreen: null,
        conversationState: null,
        messages: [],
        ...initialStateOverride,
      },
    },
  });
};

describe('AI assistant data-sharing consent gate', () => {
  it('does not start live voice before consent and asks for it instead', async () => {
    const store = createMockStore({ isModalOpen: true, status: 'idle', mode: 'chat' });
    const { getByLabelText, findByText } = await render(
      <Provider store={store}>
        <VoiceAssistantModal />
      </Provider>
    );
    fireEvent.press(getByLabelText('Start live voice'));
    expect(store.getState().voiceAssistant.mode).toBe('chat');
    expect(store.getState().voiceAssistant.status).toBe('idle');
    expect(await findByText('Before you use the AI Assistant')).toBeTruthy();
  });
});
