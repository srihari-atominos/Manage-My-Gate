import React from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { TimePicker } from '../TimePicker';

describe('TimePicker Component', () => {
  const originalPlatform = Platform.OS;

  beforeEach(() => {
    Platform.OS = 'ios';
  });

  afterEach(() => {
    Platform.OS = originalPlatform;
  });

  it('renders with placeholder and opens modal on press', async () => {
    const handleChange = jest.fn();
    const { getByText, getByTestId } = await render(
      <TimePicker value={null} onChange={handleChange} placeholder="Select arrival time" />
    );

    expect(getByText('Select arrival time')).toBeTruthy();

    await act(async () => {
      fireEvent.press(getByTestId('time-picker-pressable'));
    });

    expect(getByText('Select Time')).toBeTruthy();
    expect(getByText('Set Time')).toBeTruthy();
  });

  it('allows selecting a custom minute via direct numeric input and stepper', async () => {
    const handleChange = jest.fn();
    const initialDate = new Date(2026, 10, 24, 14, 0, 0); // 02:00 PM
    const { getByText, getByPlaceholderText, getByTestId } = await render(
      <TimePicker value={initialDate} onChange={handleChange} />
    );

    // Open modal
    await act(async () => {
      fireEvent.press(getByTestId('time-picker-pressable'));
    });

    // Type a custom minute (e.g. '37')
    const minuteInput = getByPlaceholderText('00');
    await act(async () => {
      fireEvent.changeText(minuteInput, '37');
    });

    // Click Set Time
    await act(async () => {
      fireEvent.press(getByText('Set Time'));
    });

    expect(handleChange).toHaveBeenCalledTimes(1);
    const updatedDate: Date = handleChange.mock.calls[0][0];
    expect(updatedDate.getHours()).toBe(14); // 2 PM
    expect(updatedDate.getMinutes()).toBe(37);
  });

  it('allows stepping minute with - and + buttons', async () => {
    const handleChange = jest.fn();
    const initialDate = new Date(2026, 10, 24, 9, 15, 0); // 09:15 AM
    const { getByText, getByLabelText, getByTestId } = await render(
      <TimePicker value={initialDate} onChange={handleChange} />
    );

    // Open modal
    await act(async () => {
      fireEvent.press(getByTestId('time-picker-pressable'));
    });

    // Tap increase minute twice (+2)
    const plusBtn = getByLabelText('Increase minute');
    await act(async () => {
      fireEvent.press(plusBtn);
      fireEvent.press(plusBtn);
    });

    // Click Set Time
    await act(async () => {
      fireEvent.press(getByText('Set Time'));
    });

    expect(handleChange).toHaveBeenCalledTimes(1);
    const updatedDate: Date = handleChange.mock.calls[0][0];
    expect(updatedDate.getHours()).toBe(9);
    expect(updatedDate.getMinutes()).toBe(17); // 15 + 2 = 17
  });
});
