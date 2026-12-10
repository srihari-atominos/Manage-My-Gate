import React, { useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import {
  ScrollView,
  ScrollViewProps,
  Keyboard,
  Platform,
  TextInput as RNTextInput,
  useWindowDimensions,
  StyleSheet,
} from 'react-native';
import { useKeyboard } from './useKeyboard';

export interface KeyboardAwareScrollViewProps extends ScrollViewProps {
  children: React.ReactNode;
  extraScrollHeight?: number;
  enableAutoScroll?: boolean;
  enableResetScrollToCoords?: boolean;
}

export const KeyboardAwareScrollView = forwardRef<React.ComponentRef<typeof ScrollView>, KeyboardAwareScrollViewProps>(
  (
    {
      children,
      extraScrollHeight = 40,
      enableAutoScroll = true,
      enableResetScrollToCoords = false,
      contentContainerStyle,
      keyboardShouldPersistTaps = 'handled',
      keyboardDismissMode = 'on-drag',
      showsVerticalScrollIndicator = false,
      onLayout,
      onScroll,
      onTouchEndCapture,
      onTouchStartCapture,
      ...props
    },
    ref
  ) => {
    const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
    const scrollYRef = useRef<number>(0);
    const keyboardShownRef = useRef<boolean>(false);
    const activeKeyboardHeightRef = useRef<number>(0);
    const lastFocusedRef = useRef<any>(null);
    const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const touchStartRef = useRef<{ x: number; y: number } | null>(null);
    const { height: windowHeight } = useWindowDimensions();
    const { keyboardHeight } = useKeyboard();
    const [needsKeyboardPadding, setNeedsKeyboardPadding] = React.useState(false);

    useImperativeHandle(ref, () => scrollViewRef.current as React.ComponentRef<typeof ScrollView>);

    const scrollToFocusedInput = React.useCallback((overrideKbHeight?: number) => {
      if (Platform.OS === 'web' || !enableAutoScroll) return;
      const focusedInput = (RNTextInput.State.currentlyFocusedInput?.() || lastFocusedRef.current) as any;
      const scrollNode = scrollViewRef.current as any;
      if (!focusedInput?.measureInWindow || !scrollNode?.measureInWindow) return;

      const kbHeight = overrideKbHeight ?? activeKeyboardHeightRef.current ?? keyboardHeight;

      scrollNode.measureInWindow((_sx: number, scrollYOnScreen: number, _sw: number, scrollHeightOnScreen: number) => {
        if (!scrollHeightOnScreen || scrollHeightOnScreen <= 0) return;
        const scrollBottom = scrollYOnScreen + scrollHeightOnScreen;
        const keyboardTop = kbHeight > 0 ? windowHeight - kbHeight : scrollBottom;

        if (kbHeight > 0 && scrollBottom > keyboardTop + 16) {
          setNeedsKeyboardPadding(true);
        }

        const effectiveScrollBottom = Math.min(scrollBottom, keyboardTop);

        focusedInput.measureInWindow((_ix: number, inputYOnScreen: number, _iw: number, inputHeight: number) => {
          const inputBottom = inputYOnScreen + inputHeight + extraScrollHeight;

          if (inputBottom > effectiveScrollBottom) {
            const delta = inputBottom - effectiveScrollBottom;
            scrollViewRef.current?.scrollTo({
              y: Math.max(0, scrollYRef.current + delta),
              animated: true,
            });
          } else if (inputYOnScreen < scrollYOnScreen + 12) {
            const delta = inputYOnScreen - (scrollYOnScreen + 12);
            scrollViewRef.current?.scrollTo({
              y: Math.max(0, scrollYRef.current + delta),
              animated: true,
            });
          }
        });
      });
    }, [enableAutoScroll, extraScrollHeight, keyboardHeight, windowHeight]);

    useEffect(() => {
      if (needsKeyboardPadding && keyboardShownRef.current) {
        const t = setTimeout(() => scrollToFocusedInput(), 60);
        return () => clearTimeout(t);
      }
    }, [needsKeyboardPadding, scrollToFocusedInput]);

    // Keep the keyboard fixed and scroll only the focused field into view.
    useEffect(() => {
      if (Platform.OS === 'web' || !enableAutoScroll) return;

      const showSubscription = Keyboard.addListener('keyboardDidShow', (event) => {
        keyboardShownRef.current = true;
        const kbHeight = event?.endCoordinates?.height || 0;
        if (kbHeight > 0) activeKeyboardHeightRef.current = kbHeight;
        if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
        scrollTimerRef.current = setTimeout(() => scrollToFocusedInput(kbHeight), 120);
      });

      const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
      const hideSubscription = Keyboard.addListener(hideEvent, () => {
        keyboardShownRef.current = false;
        activeKeyboardHeightRef.current = 0;
        setNeedsKeyboardPadding(false);
        if (enableResetScrollToCoords) {
          scrollViewRef.current?.scrollTo({ y: 0, animated: true });
        }
      });

      return () => {
        showSubscription.remove();
        hideSubscription.remove();
        if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
      };
    }, [enableAutoScroll, enableResetScrollToCoords, scrollToFocusedInput]);

    const dismissAnyKeyboard = () => {
      Keyboard.dismiss();
      if (Platform.OS === 'web' && typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    };

    const { onScrollBeginDrag: _ownDrag, ...scrollProps } = props;
    const activeKbHeight = activeKeyboardHeightRef.current || keyboardHeight;
    const flattenedContentStyle = StyleSheet.flatten(contentContainerStyle) as any;
    const basePaddingBottom = typeof flattenedContentStyle?.paddingBottom === 'number' ? flattenedContentStyle.paddingBottom : 0;

    const scrollView = (
      <ScrollView
        ref={scrollViewRef}
        onLayout={(e) => {
          onLayout?.(e);
        }}
        onScroll={(e) => {
          scrollYRef.current = e.nativeEvent.contentOffset.y;
          onScroll?.(e);
        }}
        onTouchStartCapture={(e) => {
          const n = e?.nativeEvent;
          touchStartRef.current = n ? { x: n.pageX, y: n.pageY } : null;
          onTouchStartCapture?.(e);
        }}
        onScrollBeginDrag={(e) => {
          // The person is scrolling on purpose: drop any pending jump back to the focused field.
          if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
          props.onScrollBeginDrag?.(e);
        }}
        onTouchEndCapture={(e) => {
          // Only a tap re-reveals the focused field. Doing it after a swipe snapped the form back
          // and made it impossible to scroll while the keyboard was open.
          const start = touchStartRef.current;
          const n = e?.nativeEvent;
          const swiped = Boolean(start && n && (Math.abs(n.pageY - start.y) > 8 || Math.abs(n.pageX - start.x) > 8));
          if (keyboardShownRef.current && !swiped) {
            if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
            scrollTimerRef.current = setTimeout(() => scrollToFocusedInput(), 120);
          }
          onTouchEndCapture?.(e);
        }}
        onFocusCapture={(e: any) => {
          if (e?.target) {
            lastFocusedRef.current = e.target;
          }
          if (keyboardShownRef.current) {
            if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
            scrollTimerRef.current = setTimeout(() => scrollToFocusedInput(), 120);
          }
        }}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        keyboardDismissMode={keyboardDismissMode}
        showsVerticalScrollIndicator={showsVerticalScrollIndicator}
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        decelerationRate="normal"
        scrollEventThrottle={16}
        alwaysBounceVertical={false}
        overScrollMode="never"
        directionalLockEnabled={true}
        contentContainerStyle={[
          { flexGrow: 1 },
          contentContainerStyle,
          needsKeyboardPadding && activeKbHeight > 0
            ? { paddingBottom: Math.max(basePaddingBottom, activeKbHeight + 40) }
            : undefined,
        ]}
        {...scrollProps}
      >
        {children}
      </ScrollView>
    );

    return scrollView;
  }
);

KeyboardAwareScrollView.displayName = 'KeyboardAwareScrollView';
export default KeyboardAwareScrollView;
