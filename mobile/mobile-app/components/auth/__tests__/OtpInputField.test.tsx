import React from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';
import { OtpInputField } from '../OtpInputField';

describe('OtpInputField masking', () => {
  it('hides the digits until the eye is tapped, and hides them again on a second tap', async () => {
    const { queryByText, queryAllByText, getByLabelText } = await render(
      <OtpInputField value="123456" onValueChange={() => {}} />
    );
    expect(queryByText('1')).toBeNull();
    expect(queryAllByText('•')).toHaveLength(6);

    await act(async () => {
      fireEvent.press(getByLabelText('Show code'));
    });
    expect(queryByText('1')).not.toBeNull();
    expect(queryByText('6')).not.toBeNull();

    await act(async () => {
      fireEvent.press(getByLabelText('Hide code'));
    });
    expect(queryByText('1')).toBeNull();
  });

  it('can be left unmasked, with no eye button', async () => {
    const { queryByText, queryByLabelText } = await render(
      <OtpInputField value="42" length={4} maskable={false} onValueChange={() => {}} />
    );
    expect(queryByText('4')).not.toBeNull();
    expect(queryByLabelText('Show code')).toBeNull();
  });
});
