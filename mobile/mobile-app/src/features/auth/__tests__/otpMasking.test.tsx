import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { OtpInputField } from '@/components/auth/OtpInputField';

/**
 * The verification code on the login screen is hidden by default and revealed with the eye.
 * These tests pin the two halves of that: the cells draw dots while masked, the real digits
 * once revealed, and the underlying value never changes either way — so paste, auto-fill and
 * the auto-submit at full length keep working while the code is hidden.
 */
describe('OtpInputField masking', () => {
  const digits = '4821';

  it('draws a dot in place of every typed digit when masked', async () => {
    await render(
      <OtpInputField length={4} value={digits} onValueChange={jest.fn()} masked />
    );

    expect(screen.getAllByText('•')).toHaveLength(4);
    digits.split('').forEach((digit) => expect(screen.queryByText(digit)).toBeNull());
  });

  it('draws the digits once revealed', async () => {
    await render(
      <OtpInputField length={4} value={digits} onValueChange={jest.fn()} masked={false} />
    );

    digits.split('').forEach((digit) => expect(screen.getByText(digit)).toBeTruthy());
    expect(screen.queryByText('•')).toBeNull();
  });

  it('masks only the filled cells, leaving the empty ones blank', async () => {
    await render(
      <OtpInputField length={6} value="12" onValueChange={jest.fn()} masked />
    );

    expect(screen.getAllByText('•')).toHaveLength(2);
  });

  it('keeps the real code in the input so auto-fill and auto-submit still work while hidden', async () => {
    await render(
      <OtpInputField length={6} value="123456" onValueChange={jest.fn()} masked />
    );

    expect(screen.getByLabelText('Enter 6-digit verification code').props.value).toBe('123456');
  });

  it('shows the digits when the masked prop is left off, so other screens are unaffected', async () => {
    await render(
      <OtpInputField length={4} value={digits} onValueChange={jest.fn()} />
    );

    expect(screen.getByText('4')).toBeTruthy();
  });
});
