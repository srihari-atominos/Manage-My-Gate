import React, { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react';
import { NativeSyntheticEvent, NativeScrollEvent } from 'react-native';
import { usePathname } from 'expo-router';
import Animated, {
  useSharedValue,
  withTiming,
  Easing,
  type SharedValue,
} from 'react-native-reanimated';

export type ScrollRef = React.RefObject<any> | any;

export interface BottomNavScrollContextType {
  isCompact: boolean;
  setIsCompact: (compact: boolean) => void;
  handleScroll: (event: any) => void;
  scrollHandlerProps: {
    onScroll: (event: any) => void;
    scrollEventThrottle: number;
  };
  headerTranslateY: SharedValue<number>;
  bottomNavTranslateY: SharedValue<number>;
  scrollY: SharedValue<number>;
  registerScrollRef: (ref: ScrollRef) => () => void;
  scrollToTop: (animated?: boolean) => void;
}

const BottomNavScrollContext = createContext<BottomNavScrollContextType | null>(null);

let globalIsCompact = false;
const globalListeners = new Set<(compact: boolean) => void>();
const globalScrollRefs = new Set<ScrollRef>();

export const setGlobalBottomNavCompact = (compact: boolean) => {
  if (globalIsCompact !== compact) {
    globalIsCompact = compact;
    globalListeners.forEach((listener) => listener(compact));
  }
};

export const subscribeGlobalBottomNavCompact = (listener: (compact: boolean) => void) => {
  globalListeners.add(listener);
  return () => {
    globalListeners.delete(listener);
  };
};

export const registerGlobalScrollRef = (ref: ScrollRef) => {
  if (!ref) return () => {};
  globalScrollRefs.add(ref);
  return () => {
    globalScrollRefs.delete(ref);
  };
};

export const scrollGlobalToTop = (animated: boolean = true) => {
  setGlobalBottomNavCompact(false);
  globalScrollRefs.forEach((ref) => {
    const current = ref?.current || ref;
    if (!current) return;
    try {
      if (typeof current.scrollToOffset === 'function') {
        current.scrollToOffset({ offset: 0, animated });
      } else if (typeof current.scrollTo === 'function') {
        current.scrollTo({ y: 0, animated });
      } else if (typeof current.scrollToPosition === 'function') {
        current.scrollToPosition(0, 0, animated);
      }
    } catch {
      // Ignored if ref is unmounted
    }
  });
};

export const extractScrollY = (event: any): number => {
  if (typeof event === 'number') return event;
  if (!event) return 0;
  if (typeof event.nativeEvent?.contentOffset?.y === 'number') {
    return event.nativeEvent.contentOffset.y;
  }
  if (typeof event.contentOffset?.y === 'number') {
    return event.contentOffset.y;
  }
  return 0;
};

// YouTube Interaction Physics Configuration
export const YOUTUBE_PHYSICS = {
  HEADER_HEIGHT: 56,
  BOTTOM_NAV_HEIGHT: 84,
  SCROLL_DOWN_THRESHOLD: 180, // hide only after a long scroll down
  SCROLL_UP_REVEAL_THRESHOLD: -2, // any real scroll up brings it straight back
  TOP_ANCHOR_THRESHOLD: 120,
  MIN_SCROLLABLE_RANGE: 80,
  TRANSITION_LOCK_MS: 280,
};

export const BottomNavScrollProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isCompact, setIsCompactState] = useState<boolean>(globalIsCompact);
  const isCompactRef = useRef<boolean>(globalIsCompact);
  const transitionLockUntilRef = useRef<number>(0);
  const lastScrollY = useRef<number>(0);
  // Movement accumulated in one direction; slow scrolls send many small events
  const downAccum = useRef<number>(0);
  const upAccum = useRef<number>(0);

  const headerTranslateY = useSharedValue(0);
  const bottomNavTranslateY = useSharedValue(0);
  const scrollY = useSharedValue(0);

  const setIsCompact = useCallback((compact: boolean) => {
    if (isCompactRef.current === compact) return;
    isCompactRef.current = compact;
    transitionLockUntilRef.current = Date.now() + YOUTUBE_PHYSICS.TRANSITION_LOCK_MS;
    setIsCompactState(compact);
    setGlobalBottomNavCompact(compact);

    if (compact) {
      headerTranslateY.value = withTiming(-YOUTUBE_PHYSICS.HEADER_HEIGHT, {
        duration: 180,
        easing: Easing.bezier(0.25, 0.1, 0.25, 1),
      });
      bottomNavTranslateY.value = withTiming(YOUTUBE_PHYSICS.BOTTOM_NAV_HEIGHT, {
        duration: 180,
        easing: Easing.bezier(0.25, 0.1, 0.25, 1),
      });
    } else {
      headerTranslateY.value = withTiming(0, {
        duration: 160,
        easing: Easing.bezier(0.25, 0.1, 0.25, 1),
      });
      bottomNavTranslateY.value = withTiming(0, {
        duration: 160,
        easing: Easing.bezier(0.25, 0.1, 0.25, 1),
      });
    }
  }, [headerTranslateY, bottomNavTranslateY]);

  const scrollToTop = useCallback((animated: boolean = true) => {
    headerTranslateY.value = withTiming(0, { duration: 160, easing: Easing.out(Easing.quad) });
    bottomNavTranslateY.value = withTiming(0, { duration: 160, easing: Easing.out(Easing.quad) });
    if (isCompactRef.current) {
      setIsCompact(false);
    }
    scrollGlobalToTop(animated);
  }, [headerTranslateY, bottomNavTranslateY, setIsCompact]);

  const handleScroll = useCallback(
    (event: any) => {
      const currentY = extractScrollY(event);
      scrollY.value = currentY;

      const layoutHeight = Number(event?.nativeEvent?.layoutMeasurement?.height ?? 0);
      const contentHeight = Number(event?.nativeEvent?.contentSize?.height ?? 0);
      const hasMetrics = layoutHeight > 0 && contentHeight > 0;
      const maxScroll = hasMetrics ? contentHeight - layoutHeight : Infinity;

      // Short-list guard: never collapse when total scrollable overflow is smaller than header+threshold
      if (hasMetrics && maxScroll < YOUTUBE_PHYSICS.MIN_SCROLLABLE_RANGE) {
        if (isCompactRef.current) {
          setIsCompact(false);
        }
        lastScrollY.current = Math.max(0, currentY);
        return;
      }

      // Transition cooldown: ignore synthetic onScroll clamps while header/nav resize animates
      if (Date.now() < transitionLockUntilRef.current) {
        lastScrollY.current = Math.max(0, currentY);
        return;
      }

      // Top of screen anchor: Always pin header & bottom bar at top with zero bounce distortion
      if (currentY <= 0) {
        if (isCompactRef.current) {
          setIsCompact(false);
        } else {
          headerTranslateY.value = withTiming(0, { duration: 120 });
          bottomNavTranslateY.value = withTiming(0, { duration: 120 });
        }
        lastScrollY.current = 0;
        return;
      }

      // Safe header zone for first 60px
      if (currentY <= YOUTUBE_PHYSICS.TOP_ANCHOR_THRESHOLD) {
        if (isCompactRef.current) {
          setIsCompact(false);
        }
        lastScrollY.current = Math.max(0, currentY);
        return;
      }

      const delta = currentY - lastScrollY.current;
      lastScrollY.current = currentY;

      // Scroll down past the threshold tucks the header up and the bottom bar away.
      // Movement adds up per direction, so a slow drag still hides the bar.
      if (delta > 0) {
        upAccum.current = 0;
        downAccum.current += delta;
        if (downAccum.current > YOUTUBE_PHYSICS.SCROLL_DOWN_THRESHOLD && !isCompactRef.current) {
          downAccum.current = 0;
          setIsCompact(true);
        }
      }
      // Scroll up brings both back, however slowly the user moves.
      else if (delta < 0) {
        downAccum.current = 0;
        upAccum.current += delta;
        // Ignore the bounce-back at the bottom edge so the bar doesn't pop back on overscroll.
        const isAtBottomEdge = hasMetrics && currentY + layoutHeight >= contentHeight - 8;
        if (!isAtBottomEdge && upAccum.current < YOUTUBE_PHYSICS.SCROLL_UP_REVEAL_THRESHOLD && isCompactRef.current) {
          upAccum.current = 0;
          setIsCompact(false);
        }
      }
    },
    [setIsCompact, headerTranslateY, bottomNavTranslateY, scrollY]
  );

  // A new screen always starts with the header and bottom bar showing. Without this, a bar hidden
  // by scrolling one page stayed hidden on the next, and short pages could not scroll to bring it back.
  const pathname = usePathname();
  useEffect(() => {
    lastScrollY.current = 0;
    downAccum.current = 0;
    upAccum.current = 0;
    headerTranslateY.value = withTiming(0, { duration: 160 });
    bottomNavTranslateY.value = withTiming(0, { duration: 160 });
    if (isCompactRef.current) setIsCompact(false);
    // Only a new route should reset the bars; re-running on any other change would un-hide them mid-scroll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const scrollHandlerProps = {
    onScroll: handleScroll,
    scrollEventThrottle: 16,
  };

  return (
    <BottomNavScrollContext.Provider
      value={{
        isCompact,
        setIsCompact,
        handleScroll,
        scrollHandlerProps,
        headerTranslateY,
        bottomNavTranslateY,
        scrollY,
        registerScrollRef: registerGlobalScrollRef,
        scrollToTop,
      }}
    >
      {children}
    </BottomNavScrollContext.Provider>
  );
};

export const useBottomNavCompact = () => {
  const [compact, setCompact] = useState(globalIsCompact);

  useEffect(() => {
    let isMounted = true;
    const unsub = subscribeGlobalBottomNavCompact((val) => {
      if (isMounted) {
        setCompact(val);
      }
    });
    return () => {
      isMounted = false;
      unsub();
    };
  }, []);

  return compact;
};

export const useBottomNavScroll = () => {
  const context = useContext(BottomNavScrollContext);
  const localLastY = useRef(0);

  // Fallback shared values if used outside a provider
  const fallbackHeaderTranslateY = useSharedValue(0);
  const fallbackBottomNavTranslateY = useSharedValue(0);
  const fallbackScrollY = useSharedValue(0);

  const handleLocalScroll = useCallback((event: any) => {
    const currentY = extractScrollY(event);
    fallbackScrollY.value = currentY;

    if (currentY <= 0) {
      if (globalIsCompact) {
        setGlobalBottomNavCompact(false);
      }
      fallbackHeaderTranslateY.value = withTiming(0, { duration: 120 });
      fallbackBottomNavTranslateY.value = withTiming(0, { duration: 120 });
      localLastY.current = 0;
      return;
    }

    if (currentY <= YOUTUBE_PHYSICS.TOP_ANCHOR_THRESHOLD) {
      if (globalIsCompact) {
        setGlobalBottomNavCompact(false);
      }
      localLastY.current = Math.max(0, currentY);
      return;
    }

    const delta = currentY - localLastY.current;

    if (delta > YOUTUBE_PHYSICS.SCROLL_DOWN_THRESHOLD) {
      if (!globalIsCompact) {
        setGlobalBottomNavCompact(true);
      }
      fallbackHeaderTranslateY.value = withTiming(-YOUTUBE_PHYSICS.HEADER_HEIGHT, { duration: 180 });
      fallbackBottomNavTranslateY.value = withTiming(YOUTUBE_PHYSICS.BOTTOM_NAV_HEIGHT, { duration: 180 });
      localLastY.current = currentY;
    } else if (delta < YOUTUBE_PHYSICS.SCROLL_UP_REVEAL_THRESHOLD) {
      if (globalIsCompact) {
        setGlobalBottomNavCompact(false);
      }
      fallbackHeaderTranslateY.value = withTiming(0, { duration: 160 });
      fallbackBottomNavTranslateY.value = withTiming(0, { duration: 160 });
      localLastY.current = currentY;
    }
  }, [fallbackHeaderTranslateY, fallbackBottomNavTranslateY, fallbackScrollY]);

  const localScrollToTop = useCallback((animated: boolean = true) => {
    fallbackHeaderTranslateY.value = withTiming(0, { duration: 160 });
    fallbackBottomNavTranslateY.value = withTiming(0, { duration: 160 });
    scrollGlobalToTop(animated);
  }, [fallbackHeaderTranslateY, fallbackBottomNavTranslateY]);

  if (context) {
    return context;
  }

  return {
    isCompact: globalIsCompact,
    setIsCompact: setGlobalBottomNavCompact,
    handleScroll: handleLocalScroll,
    scrollHandlerProps: {
      onScroll: handleLocalScroll,
      scrollEventThrottle: 16,
    },
    headerTranslateY: fallbackHeaderTranslateY,
    bottomNavTranslateY: fallbackBottomNavTranslateY,
    scrollY: fallbackScrollY,
    registerScrollRef: registerGlobalScrollRef,
    scrollToTop: localScrollToTop,
  };
};

export default BottomNavScrollContext;
