import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

import { useReducedMotion } from 'react-native-reanimated';

import { Button } from '../button';
import { Text } from '../text';

describe('Button', () => {
  it('exposes a button role and invokes its callback when enabled', async () => {
    const onPress = jest.fn();
    const { getByRole } = await render(
      <Button accessibilityLabel="Save changes" onPress={onPress}>Save</Button>,
    );

    const button = getByRole('button', { name: 'Save changes' });
    expect(button.props.accessibilityRole).toBe('button');

    fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('announces loading actions as disabled and busy, without invoking them', async () => {
    const onPress = jest.fn();
    const { getByRole } = await render(
      <Button accessibilityLabel="Save changes" loading onPress={onPress}>Save</Button>,
    );

    const button = getByRole('button', { name: 'Save changes' });
    expect(button.props.accessibilityState).toEqual({ disabled: true, busy: true });

    fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('supports custom numberOfLines and minimumFontScale on plain text child', async () => {
    const { getByText } = await render(
      <Button numberOfLines={2} minimumFontScale={0.6}>
        Multi-line Action Label
      </Button>
    );
    const textElement = getByText('Multi-line Action Label');
    expect(textElement.props.numberOfLines).toBe(2);
    expect(textElement.props.minimumFontScale).toBe(0.6);
  });

  it('preserves natural text dimensions on nested Text children without forcing shrink or auto-fit', async () => {
    const { getByText } = await render(
      <Button numberOfLines={2}>
        <Text>Nested Custom Text Label</Text>
      </Button>
    );
    const textElement = getByText('Nested Custom Text Label');
    expect(textElement.props.adjustsFontSizeToFit).toBe(false);
    expect(textElement.props.numberOfLines).toBe(2);
    expect(textElement.props.className).not.toContain('shrink min-w-0');
    expect(textElement.props.className).toContain('text-center');
  });

  it('honors adjustsFontSizeToFit when explicitly requested on button', async () => {
    const { getByText } = await render(
      <Button adjustsFontSizeToFit>
        <Text>Scaled Label</Text>
      </Button>
    );
    const textElement = getByText('Scaled Label');
    expect(textElement.props.adjustsFontSizeToFit).toBe(true);
  });
});

describe('Button press feedback', () => {
  const touchEvent = { nativeEvent: { touches: [], changedTouches: [], identifier: 1, timestamp: 0 }, persist: () => {} };
  const flat = (style: any): any[] => [].concat(style ?? []).flat(Infinity).filter(Boolean);

  it('attaches the spring press-scale animation to enabled buttons only', async () => {
    const hasScale = (button: any) => flat(button.props.style).some((s) => Array.isArray(s.transform));
    const enabled = await render(<Button accessibilityLabel="Go" onPress={jest.fn()}>Go</Button>);
    expect(hasScale(enabled.getByRole('button', { name: 'Go' }))).toBe(true);
    const disabled = await render(<Button accessibilityLabel="Off" disabled onPress={jest.fn()}>Off</Button>);
    expect(hasScale(disabled.getByRole('button', { name: 'Off' }))).toBe(false);
  });

  it('keeps caller style and onPressIn/onPressOut handlers', async () => {
    const onPressIn = jest.fn();
    const { getByRole } = await render(
      <Button accessibilityLabel="Go" style={{ marginTop: 7 }} onPressIn={onPressIn}>Go</Button>,
    );
    const button = getByRole('button', { name: 'Go' });
    expect(flat(button.props.style).some((s) => s.marginTop === 7)).toBe(true);
    await fireEvent(button, 'responderGrant', touchEvent);
    expect(onPressIn).toHaveBeenCalled();
    expect(flat(button.props.style).some((s) => s.marginTop === 7)).toBe(true);
  });

  it('does not apply press feedback while loading', async () => {
    const { getByRole } = await render(<Button accessibilityLabel="Go" loading onPress={jest.fn()}>Go</Button>);
    const button = getByRole('button', { name: 'Go' });
    await fireEvent(button, 'responderGrant', touchEvent);
    expect(flat(button.props.style).some((s) => Array.isArray(s.transform))).toBe(false);
  });

  it('does not scale while pressed when Reduce Motion is enabled', async () => {
    (useReducedMotion as jest.Mock).mockReturnValue(true);
    const onPress = jest.fn();
    const { getByRole } = await render(<Button accessibilityLabel="Go" onPress={onPress}>Go</Button>);
    const button = getByRole('button', { name: 'Go' });
    await fireEvent(button, 'responderGrant', touchEvent);
    expect(flat(button.props.style).some((s) => Array.isArray(s.transform))).toBe(false);
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  afterEach(() => {
    (useReducedMotion as jest.Mock).mockReturnValue(false);
  });
});
