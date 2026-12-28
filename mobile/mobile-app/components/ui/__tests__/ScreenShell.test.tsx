import React from 'react';
import { BackHandler, View, Text } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';
import { ScreenShell } from '../ScreenShell';
import { useBackInterceptor } from '../../navigation/useBackInterceptor';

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

  describe('Android back button', () => {
    const StepFlow = ({ intercept }: { intercept: () => boolean }) => {
      useBackInterceptor(intercept);
      return <Text>Step</Text>;
    };

    const renderWithBack = async (intercept: () => boolean) => {
      const handlers: (() => boolean | null | undefined)[] = [];
      const spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((_: string, handler: any) => {
        handlers.push(handler);
        return { remove: () => handlers.splice(handlers.indexOf(handler), 1) };
      }) as any);
      const onBackPress = jest.fn();
      const ui = () => (
        <ScreenShell title="Wizard" onBackPress={() => onBackPress()}>
          <StepFlow intercept={intercept} />
        </ScreenShell>
      );
      const view = await render(ui());
      await view.rerender(ui());
      return { handlers, onBackPress, spy };
    };

    it('lets a step flow handle back before the screen closes', async () => {
      const { handlers, onBackPress, spy } = await renderWithBack(() => true);
      expect(handlers).toHaveLength(1);
      expect(handlers[0]()).toBe(true);
      expect(onBackPress).not.toHaveBeenCalled();
      spy.mockRestore();
    });

    it('leaves the screen when the step flow is on its first step', async () => {
      const { handlers, onBackPress, spy } = await renderWithBack(() => false);
      expect(handlers[0]()).toBe(true);
      expect(onBackPress).toHaveBeenCalledTimes(1);
      spy.mockRestore();
    });

    it('registers once, so re-renders cannot jump ahead of an open menu', async () => {
      const { spy } = await renderWithBack(() => false);
      expect(spy).toHaveBeenCalledTimes(1);
      spy.mockRestore();
    });
  });
});
