import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Dimensions, Keyboard, Platform, View, type KeyboardEvent, type LayoutChangeEvent, type ViewProps } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { KeyboardLiftContext } from './KeyboardAwareScrollView';
import { getKeyboardTop } from './keyboardGeometry';

export interface KeyboardAvoidingContainerProps extends ViewProps {
  children?: React.ReactNode;
  /** Space kept between the content and the keyboard while it is open (e.g. centred dialogs). */
  keyboardGap?: number;
}

// Test doubles of the safe-area module may not export the context.
const InsetsContext = SafeAreaInsetsContext ?? React.createContext(null);

/**
 * Keeps its children above the keyboard on both platforms. Use it instead of React Native's
 * KeyboardAvoidingView, which gets two things wrong for this app:
 *
 *  - Android draws edge-to-edge, so neither the activity nor a Modal shrinks when the keyboard opens.
 *    `behavior={undefined}` on Android therefore left inputs and buttons behind the keyboard.
 *  - It measures itself relative to its parent, so below a header it lifts too little.
 *
 * This measures where the container really ends on screen and pads only by the part the keyboard
 * covers. If the window did shrink, or a parent already lifted it, that part is zero.
 */
export function KeyboardAvoidingContainer({
  children,
  keyboardGap = 0,
  style,
  onLayout,
  ...props
}: KeyboardAvoidingContainerProps) {
  const viewRef = useRef<React.ComponentRef<typeof View>>(null);
  const keyboardTopRef = useRef<number | null>(null);
  const bottomInset = useContext(InsetsContext)?.bottom ?? 0;
  const [lift, setLift] = useState(0);

  const updateLift = useCallback(() => {
    if (keyboardTopRef.current === null) return;
    viewRef.current?.measureInWindow?.((_x, y, _width, height) => {
      const keyboardTop = keyboardTopRef.current;
      if (keyboardTop === null || !height) return;
      const covered = Math.max(0, Math.round(y + height - keyboardTop));
      setLift((previous) => (Math.abs(previous - covered) > 1 ? covered : previous));
    });
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const isIos = Platform.OS === 'ios';

    const handleShow = (event: KeyboardEvent) => {
      keyboardTopRef.current = getKeyboardTop(event?.endCoordinates, Dimensions.get('screen').height, bottomInset);
      if (isIos && event) Keyboard.scheduleLayoutAnimation?.(event);
      updateLift();
    };
    const handleHide = (event: KeyboardEvent) => {
      keyboardTopRef.current = null;
      if (isIos && event) Keyboard.scheduleLayoutAnimation?.(event);
      setLift(0);
    };

    const show = Keyboard.addListener(isIos ? 'keyboardWillShow' : 'keyboardDidShow', handleShow);
    const hide = Keyboard.addListener(isIos ? 'keyboardWillHide' : 'keyboardDidHide', handleHide);
    return () => {
      show?.remove?.();
      hide?.remove?.();
    };
  }, [bottomInset, updateLift]);

  const handleLayout = (event: LayoutChangeEvent) => {
    onLayout?.(event);
    // A parent may have moved or resized this container after the keyboard opened.
    updateLift();
  };

  return (
    <KeyboardLiftContext.Provider value>
      <View
        ref={viewRef}
        {...props}
        onLayout={handleLayout}
        style={lift > 0 ? [style, { paddingBottom: lift + keyboardGap }] : style}
      >
        {children}
      </View>
    </KeyboardLiftContext.Provider>
  );
}

export default KeyboardAvoidingContainer;
