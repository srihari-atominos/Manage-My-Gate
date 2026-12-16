import React from 'react';
import { act, renderHook } from '@testing-library/react-native';
import {
  BottomNavScrollProvider,
  useBottomNavScroll,
  setGlobalBottomNavCompact,
} from '../../components/navigation/BottomNavScrollContext';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <BottomNavScrollProvider>{children}</BottomNavScrollProvider>
);
const at = (y: number) => ({ nativeEvent: { contentOffset: { y } } });

describe('bottom bar hides on a long scroll down and returns on scroll up', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    setGlobalBottomNavCompact(false);
  });
  afterEach(() => jest.useRealTimers());

  const setup = () => renderHook(() => useBottomNavScroll(), { wrapper });
  // Events arrive over time; the bar ignores the scroll events its own animation causes for 280ms.
  const scrollTo = async (r: ReturnType<typeof setup>, ys: number[]) => {
    for (const y of ys) {
      await act(async () => {
        r.result.current.handleScroll(at(y));
        jest.advanceTimersByTime(300);
      });
    }
  };

  it('stays visible for a short scroll', async () => {
    const r = await setup();
    await scrollTo(r, [20, 60, 100, 140]);
    expect(r.result.current.isCompact).toBe(false);
  });

  it('hides after a long scroll down', async () => {
    const r = await setup();
    await scrollTo(r, [100, 200, 300, 400, 500, 600]);
    expect(r.result.current.isCompact).toBe(true);
  });

  it('returns as soon as the user scrolls up a little', async () => {
    const r = await setup();
    await scrollTo(r, [100, 200, 300, 400, 500, 600]);
    expect(r.result.current.isCompact).toBe(true);
    await scrollTo(r, [590, 580]);
    expect(r.result.current.isCompact).toBe(false);
  });

  it('is always visible at the top of the page', async () => {
    const r = await setup();
    await scrollTo(r, [100, 200, 300, 400, 500, 600, 0]);
    expect(r.result.current.isCompact).toBe(false);
  });
});
