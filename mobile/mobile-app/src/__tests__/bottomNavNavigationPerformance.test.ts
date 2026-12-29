import React from 'react';
import { renderHook, act } from '@testing-library/react-native';
import {
  BottomNavScrollProvider,
  useBottomNavScroll,
  setGlobalBottomNavCompact,
  subscribeGlobalBottomNavCompact,
  useBottomNavCompact,
} from '@/components/navigation/BottomNavScrollContext';

describe('BottomNavigationBar & Scroll Performance Hardening', () => {
  const normalizeRoute = (path: string): string => {
    if (!path) return '';
    return path
      .replace(/\/\([^)]+\)/g, '')
      .replace(/\/index$/, '')
      .replace(/\/$/, '') || '/';
  };

  describe('Route normalization for Tab Bar', () => {
    it('normalizes group routes with and without /index to match usePathname()', () => {
      expect(normalizeRoute('/(resident)/profile')).toBe('/profile');
      expect(normalizeRoute('/(resident)/profile/index')).toBe('/profile');
      expect(normalizeRoute('/profile')).toBe('/profile');
      expect(normalizeRoute('/profile/')).toBe('/profile');
    });

    it('correctly matches dashboard and view-all routes', () => {
      expect(normalizeRoute('/(resident)/dashboard')).toBe('/dashboard');
      expect(normalizeRoute('/dashboard')).toBe('/dashboard');
      expect(normalizeRoute('/(resident)/all-features')).toBe('/all-features');
      expect(normalizeRoute('/all-features')).toBe('/all-features');
    });

    it('identifies identical tab routes to prevent duplicate page re-openings', () => {
      const currentPath = '/profile'; // what usePathname() returns
      const tabTarget = '/(resident)/profile'; // what TAB_ITEMS.route is

      const isSameScreen = normalizeRoute(currentPath) === normalizeRoute(tabTarget);
      expect(isSameScreen).toBe(true);
    });

    it('distinguishes sub-routes from parent tab route', () => {
      const currentPath = '/account';
      const tabTarget = '/(resident)/profile';

      const isSameScreen = normalizeRoute(currentPath) === normalizeRoute(tabTarget);
      expect(isSameScreen).toBe(false);
    });
  });

  describe('BottomNavScrollContext subscriber isolation', () => {
    it('catches a reset that lands between a new screen rendering and subscribing', async () => {
      setGlobalBottomNavCompact(true);
      const { result } = await renderHook(() => {
        const compact = useBottomNavCompact();
        // Layout effects run before the hook's own subscription effect.
        React.useLayoutEffect(() => setGlobalBottomNavCompact(false), []);
        return compact;
      });
      expect(result.current).toBe(false);
    });

    it('notifies subscribers only when compact state changes', () => {
      const listener = jest.fn();
      const unsub = subscribeGlobalBottomNavCompact(listener);

      setGlobalBottomNavCompact(true);
      expect(listener).toHaveBeenCalledWith(true);

      listener.mockClear();
      // Calling with same state should NOT notify
      setGlobalBottomNavCompact(true);
      expect(listener).not.toHaveBeenCalled();

      // Calling with new state should notify
      setGlobalBottomNavCompact(false);
      expect(listener).toHaveBeenCalledWith(false);

      unsub();
      listener.mockClear();
      setGlobalBottomNavCompact(true);
      expect(listener).not.toHaveBeenCalled();
      setGlobalBottomNavCompact(false);
    });
  });

  describe('Scroll feedback-loop guards', () => {
    async function mountHarness() {
      const { result } = await renderHook(() => useBottomNavScroll(), {
        wrapper: BottomNavScrollProvider,
      });
      return () => result.current;
    }

    const scrollEvent = (y: number, layoutHeight = 600, contentHeight = 1400) => ({
      nativeEvent: {
        contentOffset: { y },
        layoutMeasurement: { height: layoutHeight },
        contentSize: { height: contentHeight },
      },
    });

    it('does not collapse on short lists where maxScroll < 140', async () => {
      setGlobalBottomNavCompact(false);
      const getApi = await mountHarness();
      await act(async () => {
        getApi().handleScroll(scrollEvent(90, 600, 700)); // maxScroll = 100 < 140
      });
      expect(getApi().isCompact).toBe(false);
    });

    it('ignores synthetic clamp deltas during the 280ms transition cooldown', async () => {
      setGlobalBottomNavCompact(false);
      const getApi = await mountHarness();
      jest.useFakeTimers();

      // A long scroll down (past the 180px threshold) collapses the bars
      for (const y of [100, 200, 300]) {
        await act(async () => {
          getApi().handleScroll(scrollEvent(y));
        });
      }
      expect(getApi().isCompact).toBe(true);

      // Immediate synthetic clamp (-40px) within 280ms must NOT flip back to false
      await act(async () => {
        jest.advanceTimersByTime(100);
        getApi().handleScroll(scrollEvent(260));
      });
      expect(getApi().isCompact).toBe(true);

      // After the cooldown, a genuine upward scroll reveals the bars
      await act(async () => {
        jest.advanceTimersByTime(250);
        getApi().handleScroll(scrollEvent(300)); // establish anchor
      });
      await act(async () => {
        getApi().handleScroll(scrollEvent(250));
      });
      expect(getApi().isCompact).toBe(false);
      jest.useRealTimers();
    });

    it('ignores upward bounce deltas at the bottom edge', async () => {
      setGlobalBottomNavCompact(false);
      const getApi = await mountHarness();
      jest.useFakeTimers();

      for (const y of [100, 200, 300]) {
        await act(async () => {
          getApi().handleScroll(scrollEvent(y, 600, 1400));
        });
      }
      expect(getApi().isCompact).toBe(true);

      await act(async () => {
        jest.advanceTimersByTime(350);
        getApi().handleScroll(scrollEvent(820, 600, 1400)); // overscroll past 800
      });
      await act(async () => {
        // Bounce back to 796 (still within 8px of bottom edge 800)
        getApi().handleScroll(scrollEvent(796, 600, 1400));
      });
      expect(getApi().isCompact).toBe(true);
      jest.useRealTimers();
    });
  });
});
