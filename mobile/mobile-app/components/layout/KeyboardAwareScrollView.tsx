import React, { useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import {
  ScrollView,
  ScrollViewProps,
  Keyboard,
  Platform,
  TextInput as RNTextInput,
  findNodeHandle,
  UIManager,
  NativeModules,
  View,
  KeyboardAvoidingView,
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
      ...props
    },
    ref
  ) => {
    const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
    const containerRef = useRef<React.ComponentRef<typeof View>>(null);
    const { keyboardShown, keyboardHeight } = useKeyboard();

    useImperativeHandle(
      ref,
      () => scrollViewRef.current as React.ComponentRef<typeof ScrollView>
    );

    // Keep the keyboard fixed and scroll only the focused field into view.
    // This avoids the whole page jumping when a lower form field receives focus.
    useEffect(() => {
      if (Platform.OS === 'web') return;

      const showSubscription = Keyboard.addListener('keyboardDidShow', (event) => {
        const focusedInput = RNTextInput.State.currentlyFocusedInput?.();
        const focusedHandle = focusedInput ? findNodeHandle(focusedInput as any) : null;
        const scrollHandle = findNodeHandle(scrollViewRef.current);
        if (!focusedHandle || !scrollHandle) return;
        const visibleKeyboardHeight = event.endCoordinates?.height || keyboardHeight;

        setTimeout(() => {
          UIManager.measureLayout(
            focusedHandle,
            scrollHandle,
            () => undefined,
            (_x, y, _width, height) => {
              const desiredTop = Math.max(0, y + height - visibleKeyboardHeight - extraScrollHeight);
              scrollViewRef.current?.scrollTo({ y: desiredTop, animated: true });
            },
          );
        }, 80);
      });

      const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
      const hideSubscription = Keyboard.addListener(hideEvent, () => {
        if (enableResetScrollToCoords) {
          scrollViewRef.current?.scrollTo({ y: 0, animated: true });
        }
      });

      return () => {
        showSubscription.remove();
        hideSubscription.remove();
      };
    }, [extraScrollHeight, keyboardHeight, enableResetScrollToCoords]);

    const dismissAnyKeyboard = () => {
      Keyboard.dismiss();
      if (Platform.OS === 'web' && typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    };

    const iosKeyboardInset =
      Platform.OS === 'ios' && keyboardShown && props.automaticallyAdjustKeyboardInsets !== true
        ? { bottom: keyboardHeight }
        : undefined;

    const scrollView = (
      <ScrollView
        ref={scrollViewRef}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        keyboardDismissMode={keyboardDismissMode}
        showsVerticalScrollIndicator={showsVerticalScrollIndicator}
        automaticallyAdjustKeyboardInsets={false}
        // iOS does not resize the window for the keyboard. Reserve its height at the bottom
        // so the last field and any button under it can always be scrolled into view.
        contentInset={iosKeyboardInset}
        scrollIndicatorInsets={iosKeyboardInset}
        decelerationRate="normal"
        scrollEventThrottle={16}
        alwaysBounceVertical={false}
        overScrollMode="never"
        directionalLockEnabled={true}
        contentContainerStyle={[
          { flexGrow: 1 },
          contentContainerStyle,
        ]}
        {...props}
      >
        <View
          ref={containerRef}
          style={{ flexGrow: 1 }}
        >
          {children}
        </View>
      </ScrollView>
    );

    return scrollView;
  }
);

KeyboardAwareScrollView.displayName = 'KeyboardAwareScrollView';
export default KeyboardAwareScrollView;
