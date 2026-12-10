import {
  setGlobalBottomNavCompact,
  subscribeGlobalBottomNavCompact,
  registerGlobalScrollRef,
  scrollGlobalToTop,
  extractScrollY,
  YOUTUBE_PHYSICS,
} from '@/components/navigation/BottomNavScrollContext';

describe('YouTube Navigation & Scroll Animation Architecture', () => {
  beforeEach(() => {
    setGlobalBottomNavCompact(false);
  });

  describe('extractScrollY event parser', () => {
    it('handles direct numeric scroll offsets', () => {
      expect(extractScrollY(150)).toBe(150);
      expect(extractScrollY(0)).toBe(0);
      expect(extractScrollY(-25)).toBe(-25);
    });

    it('extracts offset from nativeEvent.contentOffset.y', () => {
      const event = {
        nativeEvent: {
          contentOffset: { y: 320 },
        },
      };
      expect(extractScrollY(event)).toBe(320);
    });

    it('extracts offset from direct contentOffset.y (Reanimated worklet event format)', () => {
      const event = {
        contentOffset: { y: 480 },
      };
      expect(extractScrollY(event)).toBe(480);
    });

    it('safely falls back to 0 for null/undefined/malformed events', () => {
      expect(extractScrollY(null)).toBe(0);
      expect(extractScrollY(undefined)).toBe(0);
      expect(extractScrollY({})).toBe(0);
    });
  });

  describe('YouTube Scroll Physics Constants', () => {
    it('defines standard YouTube collapsible metrics', () => {
      expect(YOUTUBE_PHYSICS.HEADER_HEIGHT).toBe(56);
      expect(YOUTUBE_PHYSICS.BOTTOM_NAV_HEIGHT).toBe(84);
      expect(YOUTUBE_PHYSICS.SCROLL_DOWN_THRESHOLD).toBe(180);
      expect(YOUTUBE_PHYSICS.SCROLL_UP_REVEAL_THRESHOLD).toBe(-2);
      expect(YOUTUBE_PHYSICS.TOP_ANCHOR_THRESHOLD).toBe(120);
    });
  });

  describe('Active Scroll Target Registry & Scroll-to-Top Navigation', () => {
    it('registers a FlatList ref and triggers scrollToOffset(0) on scrollGlobalToTop', () => {
      const mockFlatListRef = {
        current: {
          scrollToOffset: jest.fn(),
        },
      };

      const unregister = registerGlobalScrollRef(mockFlatListRef);

      scrollGlobalToTop(true);
      expect(mockFlatListRef.current.scrollToOffset).toHaveBeenCalledWith({
        offset: 0,
        animated: true,
      });

      // Cleanup
      unregister();
      mockFlatListRef.current.scrollToOffset.mockClear();

      scrollGlobalToTop(true);
      expect(mockFlatListRef.current.scrollToOffset).not.toHaveBeenCalled();
    });

    it('registers a ScrollView ref and triggers scrollTo({ y: 0 }) on scrollGlobalToTop', () => {
      const mockScrollViewRef = {
        current: {
          scrollTo: jest.fn(),
        },
      };

      const unregister = registerGlobalScrollRef(mockScrollViewRef);

      scrollGlobalToTop(false);
      expect(mockScrollViewRef.current.scrollTo).toHaveBeenCalledWith({
        y: 0,
        animated: false,
      });

      unregister();
    });

    it('safely handles empty or unmounted refs without throwing', () => {
      const nullRef = { current: null };
      const unregister = registerGlobalScrollRef(nullRef);

      expect(() => {
        scrollGlobalToTop(true);
      }).not.toThrow();

      unregister();
    });

    it('resets global compact state to false when scrolling to top', () => {
      setGlobalBottomNavCompact(true);

      const listener = jest.fn();
      const unsub = subscribeGlobalBottomNavCompact(listener);

      scrollGlobalToTop(true);
      expect(listener).toHaveBeenCalledWith(false);

      unsub();
    });
  });

  describe('YouTube Directional Scroll Logic Simulation', () => {
    it('hides chrome on downward scroll and reveals immediately on reverse scroll up', () => {
      let isCompact = false;
      let lastScrollY = 0;

      const simulateScroll = (currentY: number) => {
        if (currentY <= 0) {
          isCompact = false;
          lastScrollY = 0;
          return;
        }

        if (currentY <= YOUTUBE_PHYSICS.TOP_ANCHOR_THRESHOLD) {
          isCompact = false;
          lastScrollY = Math.max(0, currentY);
          return;
        }

        const delta = currentY - lastScrollY;

        if (delta > YOUTUBE_PHYSICS.SCROLL_DOWN_THRESHOLD) {
          isCompact = true;
          lastScrollY = currentY;
        } else if (delta < YOUTUBE_PHYSICS.SCROLL_UP_REVEAL_THRESHOLD) {
          isCompact = false;
          lastScrollY = currentY;
        }
      };

      // 1. Resting at top of screen (scrollY = 30)
      simulateScroll(30);
      expect(isCompact).toBe(false);

      // 2. A long scroll down past the 120px anchor (scrollY = 400) -> Chrome tucks away!
      simulateScroll(400);
      expect(isCompact).toBe(true);

      // 3. Keep scrolling down deep into the feed (scrollY = 500, 1000)
      simulateScroll(500);
      expect(isCompact).toBe(true);
      simulateScroll(1000);
      expect(isCompact).toBe(true);

      // 4. Reverse scroll UP by 18px anywhere in the feed (scrollY: 1000 -> 982) -> Chrome reveals immediately!
      simulateScroll(982);
      expect(isCompact).toBe(false);

      // 5. Overscroll bounce past top (scrollY = -15) -> Clamped and revealed!
      simulateScroll(-15);
      expect(isCompact).toBe(false);
    });
  });
});
