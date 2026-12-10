import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { ThemeToggleSwitch } from '../ThemeToggleSwitch';

const t = (_key: string, fallback?: string) => fallback ?? _key;

describe('ThemeToggleSwitch (Settings > Theme Mode)', () => {
  it.each([
    ['light', 'Light Mode', 'Light'],
    ['dark', 'Dark Mode', 'Dark'],
    ['system', 'Phone Default', 'Auto'],
  ] as const)('shows %s as selected with the right caption', async (mode, caption, label) => {
    const { getByText, getByLabelText } = await render(
      <ThemeToggleSwitch themeMode={mode} onSelectMode={jest.fn()} t={t} />
    );
    expect(getByText(caption)).toBeTruthy();
    expect(getByLabelText(label).props.accessibilityState).toEqual({ selected: true });
  });

  it('marks only one option selected at a time', async () => {
    const { getByLabelText } = await render(
      <ThemeToggleSwitch themeMode="dark" onSelectMode={jest.fn()} t={t} />
    );
    expect(getByLabelText('Light').props.accessibilityState).toEqual({ selected: false });
    expect(getByLabelText('Auto').props.accessibilityState).toEqual({ selected: false });
    expect(getByLabelText('Dark').props.accessibilityState).toEqual({ selected: true });
  });

  // Keep interaction tests last: in this test-library version a press in one test leaves the next render empty.
  it('offers Light, Auto and Dark and reports the one pressed', async () => {
    const onSelectMode = jest.fn();
    const { getByLabelText } = await render(
      <ThemeToggleSwitch themeMode="light" onSelectMode={onSelectMode} t={t} />
    );
    fireEvent.press(getByLabelText('Dark'));
    fireEvent.press(getByLabelText('Auto'));
    fireEvent.press(getByLabelText('Light'));
    expect(onSelectMode.mock.calls.map((c) => c[0])).toEqual(['dark', 'system', 'light']);
  });
});
