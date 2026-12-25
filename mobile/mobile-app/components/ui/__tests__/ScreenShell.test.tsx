import React from 'react';
import { View, Text } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';
import { ScreenShell } from '../ScreenShell';

const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    canGoBack: () => true,
    replace: jest.fn(),
  }),
  usePathname: () => '/(resident)/notifications',
  useNavigation: () => ({
    canGoBack: () => true,
    goBack: mockBack,
    getParent: () => null,
  }),
}));

jest.mock('../../navigation/BottomNavigationBar', () => ({
  BottomNavigationBar: () => null,
}));

jest.mock('../../navigation/BottomNavScrollContext', () => ({
  useBottomNavCompact: () => false,
  useBottomNavScroll: () => ({
    isCompact: false,
    setIsCompact: jest.fn(),
    handleScroll: jest.fn(),
    scrollHandlerProps: { onScroll: jest.fn(), scrollEventThrottle: 16 },
    headerTranslateY: { value: 0 },
    bottomNavTranslateY: { value: 0 },
    scrollY: { value: 0 },
    registerScrollRef: jest.fn(() => () => {}),
    scrollToTop: jest.fn(),
  }),
}));

describe('ScreenShell Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders one title size that wraps instead of shrinking, and keeps the subtitle for screen readers only', async () => {
    const { getByText, queryByText, getByLabelText } = await render(
      <ScreenShell
        title="Notifications"
        subtitle="All alerts and logs"
        showBackButton={true}
      >
        <View testID="content-child">
          <Text>Content</Text>
        </View>
      </ScreenShell>
    );

    const titleEl = getByText('Notifications');
    expect(titleEl.props.className).toContain('text-lg');
    expect(titleEl.props.className).toContain('font-extrabold');
    expect(titleEl.props.adjustsFontSizeToFit).toBeFalsy();
    expect(titleEl.props.numberOfLines).toBe(2);
    // Headers show only the feature name; the description is not displayed…
    expect(queryByText('All alerts and logs')).toBeNull();
    // …but is still announced with the title.
    expect(getByLabelText(/All alerts and logs/)).toBeTruthy();
  });

  it('renders back button and triggers navigation on press', async () => {
    const onBackPress = jest.fn();
    const { getByLabelText } = await render(
      <ScreenShell
        title="Settings"
        showBackButton={true}
        onBackPress={onBackPress}
      >
        <Text>Settings Content</Text>
      </ScreenShell>
    );

    const backBtn = getByLabelText('Go back');
    expect(backBtn).toBeTruthy();

    fireEvent.press(backBtn);
    expect(onBackPress).toHaveBeenCalledTimes(1);
  });

  it('renders headerRight action slot when provided', async () => {
    const { getByText } = await render(
      <ScreenShell
        title="Filters"
        headerRight={<Text testID="custom-action">Filter Action</Text>}
      >
        <Text>Filtered Data</Text>
      </ScreenShell>
    );

    expect(getByText('Filter Action')).toBeTruthy();
  });

  it('honors collapsibleHeader={false} cleanly without distortion', async () => {
    const { getByText } = await render(
      <ScreenShell
        title="Notifications"
        collapsibleHeader={false}
      >
        <Text>Fixed Header View</Text>
      </ScreenShell>
    );

    expect(getByText('Notifications')).toBeTruthy();
    expect(getByText('Fixed Header View')).toBeTruthy();
  });
});
