import React from 'react';
import { Dimensions, Keyboard, Platform, StyleSheet, Text } from 'react-native';
import { act, render } from '@testing-library/react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { KeyboardAvoidingContainer } from '../KeyboardAvoidingContainer';
import { getKeyboardTop } from '../keyboardGeometry';

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaInsetsContext: jest.requireActual('react').createContext(null),
}));

const nativeMethods = require('@react-native/jest-preset/jest/MockNativeMethods').default;

const SCREEN = 800;
const NAV_BAR = 48;
const originalOS = Platform.OS;
let listeners: Record<string, (event?: any) => void>;
let frame: { y: number; height: number };

const setOS = (os: string) => Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });
const emit = (name: string, event?: any) => act(async () => listeners[name]?.(event));

beforeEach(() => {
  listeners = {};
  frame = { y: 0, height: SCREEN };
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 400, height: SCREEN, scale: 1, fontScale: 1 });
  jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, handler: any) => {
    listeners[name] = handler;
    return { remove: () => delete listeners[name] };
  }) as any);
  nativeMethods.measureInWindow.mockImplementation((cb: any) => cb(0, frame.y, 400, frame.height));
});

afterEach(() => {
  jest.restoreAllMocks();
  nativeMethods.measureInWindow.mockReset();
  setOS(originalOS);
});

describe('getKeyboardTop', () => {
  it('adds back the Android navigation bar that the reported height leaves out', () => {
    setOS('android');
    expect(getKeyboardTop({ height: 300, screenY: 500 }, SCREEN, NAV_BAR)).toBe(SCREEN - 300 - NAV_BAR);
  });

  it('uses the reported position on iOS, and the height when the position is 0 (cross-fade)', () => {
    setOS('ios');
    expect(getKeyboardTop({ height: 336, screenY: 464 }, SCREEN, 34)).toBe(464);
    expect(getKeyboardTop({ height: 336, screenY: 0 }, SCREEN, 34)).toBe(464);
  });

  it('ignores events without a usable height', () => {
    expect(getKeyboardTop(undefined, SCREEN, 0)).toBeNull();
    expect(getKeyboardTop({ height: 0, screenY: 0 }, SCREEN, 0)).toBeNull();
  });
});

describe('KeyboardAvoidingContainer', () => {
  const show = async (gap?: number) => {
    const view = await render(
      <SafeAreaInsetsContext.Provider value={{ top: 24, bottom: Platform.OS === 'android' ? NAV_BAR : 34, left: 0, right: 0 }}>
        <KeyboardAvoidingContainer testID="box" keyboardGap={gap}>
          <Text>Form</Text>
        </KeyboardAvoidingContainer>
      </SafeAreaInsetsContext.Provider>
    );
    return () => StyleSheet.flatten(view.getByTestId('box').props.style)?.paddingBottom ?? 0;
  };

  it('Android edge-to-edge: lifts by the keyboard and the navigation bar, then resets', async () => {
    setOS('android');
    const padding = await show();
    expect(padding()).toBe(0);
    await emit('keyboardDidShow', { endCoordinates: { height: 300, screenY: 500 } });
    expect(padding()).toBe(300 + NAV_BAR);
    await emit('keyboardDidHide');
    expect(padding()).toBe(0);
  });

  it('Android: adds nothing when the window already shrank above the keyboard', async () => {
    setOS('android');
    frame = { y: 0, height: SCREEN - 300 - NAV_BAR };
    const padding = await show();
    await emit('keyboardDidShow', { endCoordinates: { height: 300, screenY: 500 } });
    expect(padding()).toBe(0);
  });

  it('iOS: lifts by the full overlap even when it starts below a header', async () => {
    setOS('ios');
    frame = { y: 100, height: SCREEN - 100 };
    const padding = await show();
    await emit('keyboardWillShow', { endCoordinates: { height: 336, screenY: 464 } });
    expect(padding()).toBe(336);
  });

  it('keeps the requested gap above the keyboard', async () => {
    setOS('ios');
    const padding = await show(16);
    await emit('keyboardWillShow', { endCoordinates: { height: 336, screenY: 464 } });
    expect(padding()).toBe(352);
  });
});
