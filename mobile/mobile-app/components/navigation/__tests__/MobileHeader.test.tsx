import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';

jest.mock('expo-notifications', () => ({
  setNotificationCategoryAsync: jest.fn().mockResolvedValue(true),
  addNotificationResponseReceivedListener: jest.fn().mockReturnValue({ remove: jest.fn() }),
  addNotificationReceivedListener: jest.fn().mockReturnValue({ remove: jest.fn() }),
  getPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  requestPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
}));

import { MobileHeader } from '../MobileHeader';

const mockPush = jest.fn();
const mockNavigate = jest.fn();
let mockPersona = 'default';

jest.mock('@/src/features/persona/useUiPersona', () => ({ useUiPersona: () => mockPersona }));

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    navigate: (...args: any[]) => mockNavigate(...args),
  }),
  useLocalSearchParams: () => ({}),
}));

jest.mock('@/src/features/auth/hooks/useAuth', () => ({
  useAuth: () => ({
    user: {
      name: 'Naveen Kumar',
      activeRole: 'Resident',
      unitNumber: 'Villa 101',
      communityName: 'Green Meadows',
      permissions: ['*'],
    },
  }),
}));

jest.mock('@/src/features/voiceAssistant', () => ({
  useVoiceAssistant: () => ({ startSession: jest.fn() }),
  VoiceAssistantModal: () => null,
  AiDataConsentModal: () => null,
  hasAiConsent: () => true,
  grantAiConsent: jest.fn(),
}));

jest.mock('@/src/features/notification/hooks/useNotifications', () => ({
  useNotifications: () => ({
    unreadCount: 5,
  }),
}));

describe('MobileHeader Component', () => {
  let store: any;

  beforeEach(() => {
    jest.clearAllMocks();
    mockPersona = 'default';
    store = configureStore({
      reducer: {
        auth: (state = { user: { activeRole: 'Resident' } }) => state,
        notification: (state = { unreadCount: 5 }) => state,
      },
    });
  });

  it('renders notification bell and pushes notifications route on click', async () => {
    const { getByLabelText } = await render(
      <Provider store={store}>
        <MobileHeader />
      </Provider>
    );

    const bellButton = getByLabelText('Notifications');
    expect(bellButton).toBeTruthy();

    fireEvent.press(bellButton);
    expect(mockPush).toHaveBeenCalledWith('/(resident)/notifications');
  });

  it('renders unread count badge with proper text and bounds', async () => {
    const { getByText } = await render(
      <Provider store={store}>
        <MobileHeader unreadNotificationCount={5} />
      </Provider>
    );

    const badgeText = getByText('5');
    expect(badgeText).toBeTruthy();
    expect(badgeText.props.className).toContain('text-micro');
    expect(badgeText.props.className).toContain('text-primary-foreground');
  });

  it('formats counts above 99 as 99+', async () => {
    const { getByText } = await render(
      <Provider store={store}>
        <MobileHeader unreadNotificationCount={120} />
      </Provider>
    );

    expect(getByText('99+')).toBeTruthy();
  });

  const renderHeader = () =>
    render(
      <Provider store={store}>
        <MobileHeader />
      </Provider>
    );

  it('gives a guard the language switch and Settings, not the theme toggle or profile', async () => {
    mockPersona = 'guard';
    const { getByLabelText, queryByLabelText } = await renderHeader();

    expect(getByLabelText('Select Language')).toBeTruthy();
    expect(queryByLabelText('Toggle Light and Dark Theme')).toBeNull();
    expect(queryByLabelText('Profile')).toBeNull();

    fireEvent.press(getByLabelText('Settings'));
    expect(mockNavigate).toHaveBeenCalledWith('/(resident)/settings');
  });

  it('keeps the theme toggle and profile for every other role', async () => {
    const { getByLabelText, queryByLabelText } = await renderHeader();

    expect(getByLabelText('Toggle Light and Dark Theme')).toBeTruthy();
    expect(queryByLabelText('Select Language')).toBeNull();
    expect(queryByLabelText('Settings')).toBeNull();

    fireEvent.press(getByLabelText('Profile'));
    expect(mockNavigate).toHaveBeenCalledWith('/(resident)/profile');
  });
});
