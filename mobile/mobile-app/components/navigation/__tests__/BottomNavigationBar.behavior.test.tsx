import React from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

const mockReplace = jest.fn();
const mockLaunch = jest.fn();
let mockPath = '/dashboard';
let mockSegments: string[] = [];

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn(), navigate: jest.fn(), prefetch: jest.fn(), back: jest.fn() }),
  usePathname: () => mockPath,
  useSegments: () => mockSegments,
}));
jest.mock('expo-blur', () => ({ BlurView: () => null }));
jest.mock('@/src/features/auth/hooks/useAuth', () => ({
  useAuth: () => ({ user: { role: 'Resident', permissions: ['*'] } }),
}));
jest.mock('@/components/ai/useAiAssistantLauncher', () => ({
  useAiAssistantLauncher: () => ({ launch: mockLaunch, consentModal: null }),
  canUseAiAssistant: () => true,
}));
jest.mock('../../../src/utils/rbac', () => ({
  ...jest.requireActual('../../../src/utils/rbac'),
  isFeatureAllowedForUser: () => true,
}));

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
    mockSegments = [];
  });

  it('keeps the tab a page was opened from selected', async () => {
    mockPath = '/amenities/discover';
    mockSegments = ['(resident)', '(menu)', 'amenities', 'discover'];
    const { getByLabelText } = await renderBar();
    expect(getByLabelText('View All').props.accessibilityState.selected).toBe(true);
    expect(getByLabelText('Home').props.accessibilityState.selected).toBe(false);
  });

  it('shows Home, View All, Directory and Settings in one dock', async () => {
    const { getByLabelText } = await renderBar();
    ['Home', 'View All', 'Directory', 'Settings'].forEach((label) => {
      expect(getByLabelText(new RegExp(label, 'i'))).toBeTruthy();
    });
  });

  it('has no AI tab: the assistant is a floating button, not a destination', async () => {
    const { queryByLabelText } = await renderBar();
    expect(queryByLabelText(/^ai$/i)).toBeNull();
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
