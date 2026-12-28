import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

const mockLaunch = jest.fn();
let mockCanUse = true;

jest.mock('../useAiAssistantLauncher', () => ({
  useAiAssistantLauncher: () => ({ launch: mockLaunch }),
  canUseAiAssistant: () => mockCanUse,
}));
jest.mock('react-redux', () => ({
  __esModule: true,
  useSelector: (fn: any) => fn({ auth: { user: { role: 'Resident' } } }),
}));

import { FloatingAiButton } from '../FloatingAiButton';
import { takeLaunchOrigin } from '../launchOrigin';

/** Pressable renders as a host View, so match on the label rather than the type. */
const findButton = (renderer: any) =>
  renderer.root.findAll(
    (n: any) => typeof n.props?.accessibilityLabel === 'string'
      && /open the ai assistant/i.test(n.props.accessibilityLabel)
  );

const renderButton = () => {
  let renderer: any;
  act(() => {
    renderer = ReactTestRenderer.create(
      <GestureHandlerRootView>
        <FloatingAiButton />
      </GestureHandlerRootView>
    );
  });
  return renderer;
};

describe('FloatingAiButton', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCanUse = true;
  });

  it('opens the assistant when pressed', () => {
    const [button] = findButton(renderButton());
    act(() => {
      button.props.onPress();
    });
    expect(mockLaunch).toHaveBeenCalledTimes(1);
  });

  it('hands over where it was pressed, once, so the assistant can grow from there', () => {
    const [button] = findButton(renderButton());
    act(() => {
      button.props.onPressIn();
      button.props.onPress();
      button.props.onPressOut();
    });
    expect(takeLaunchOrigin()).toEqual({ x: expect.any(Number), y: expect.any(Number) });
    expect(takeLaunchOrigin()).toBeNull();
  });

  it('renders nothing for a role that cannot use the assistant', () => {
    mockCanUse = false;
    expect(findButton(renderButton())).toHaveLength(0);
  });

  it('is labelled for screen readers and says it can be moved', () => {
    const [button] = findButton(renderButton());
    expect(button.props.accessibilityRole).toBe('button');
    expect(button.props.accessibilityLabel).toMatch(/ai assistant/i);
    expect(button.props.accessibilityHint).toMatch(/drag/i);
  });
});
