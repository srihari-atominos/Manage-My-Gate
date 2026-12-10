import React from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

const mockReplace = jest.fn();
const mockLaunch = jest.fn();
let mockPath = '/dashboard';

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn(), navigate: jest.fn(), prefetch: jest.fn(), back: jest.fn() }),
  usePathname: () => mockPath,
}));
jest.mock('expo-blur', () => ({ BlurView: () => null }));
jest.mock('@/src/features/auth/hooks/useAuth', () => ({
  useAuth: () => ({ user: { role: 'Resident', permissions: ['*'] } }),
}));
jest.mock('@/components/ai/useAiAssistantLauncher', () => ({
  useAiAssistantLauncher: () => ({ launch: mockLaunch, consentModal: null }),
  canUseAiAssistant: () => true,
}));
jest.mock('../../../src/utils/rbac', () => ({ isFeatureAllowedForUser: () => true }));

import { BottomNavigationBar } from '../BottomNavigationBar';

const renderBar = () =>
  render(
    <GestureHandlerRootView style={{ flex: 1 }}>
      <BottomNavigationBar />
    </GestureHandlerRootView>
  );

describe('BottomNavigationBar (iOS dock)', () => {
  afterEach(async () => {
    // let pending animation/state work settle so the next test starts from a clean tree
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockPath = '/dashboard';
  });

  it('shows Home, All, Directory and AI in the dock and Settings on its own', async () => {
    const { getByLabelText } = await renderBar();
    ['Home', 'All', 'Directory', 'AI', 'Settings'].forEach((label) => {
      expect(getByLabelText(new RegExp(label, 'i'))).toBeTruthy();
    });
  });

  it('opens the AI assistant instead of navigating', async () => {
    const r = await renderBar();
    console.log('TJ ' + JSON.stringify(r.toJSON()).slice(0, 300));
    const { getByLabelText } = r;
    fireEvent.press(getByLabelText(/^ai/i));
    expect(mockLaunch).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('switches page once on touch-down and ignores the matching release', async () => {
    const { getByLabelText } = await renderBar();
    const directory = getByLabelText(/directory/i);
    fireEvent(directory, 'pressIn');
    fireEvent.press(directory);
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith('/(resident)/directory');
  });
});
