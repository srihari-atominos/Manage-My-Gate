import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import authService from '@/src/features/auth/services/authService';
import { ContactChangeWizardModal } from '../ContactChangeWizardModal';

jest.mock('@/src/features/auth/services/authService', () => ({
  __esModule: true,
  default: {
    requestCurrentContactOtp: jest.fn(),
    verifyCurrentContactOtp: jest.fn(),
    requestPhoneChangeOtp: jest.fn(),
    requestEmailChangeOtp: jest.fn(),
  },
}));
const service = authService as unknown as Record<string, jest.Mock>;

const reachNewCodeStep = async (type: 'email' | 'phone', currentChannel: 'email' | 'phone', newContact: string) => {
  service.requestCurrentContactOtp.mockResolvedValue({ data: { type: currentChannel } });
  service.verifyCurrentContactOtp.mockResolvedValue({ data: { updateAuthToken: 'token' } });
  service.requestPhoneChangeOtp.mockResolvedValue({});
  service.requestEmailChangeOtp.mockResolvedValue({});
  const onSuccess = jest.fn();
  const view = await render(<ContactChangeWizardModal visible type={type} onClose={jest.fn()} onSuccess={onSuccess} />);
  await fireEvent.press(view.getByText('Send OTP to Current Contact'));
  const length = currentChannel === 'email' ? 6 : 4;
  await fireEvent.changeText(await view.findByLabelText(`Enter ${length}-digit verification code`), '123456'.slice(0, length));
  await fireEvent.press(view.getByText('Verify Current Contact'));
  await fireEvent.changeText(await view.findByLabelText('New contact'), newContact);
  await fireEvent.press(view.getByText('Send Verification OTP'));
  await view.findByText('Update Profile');
  return { view, onSuccess };
};

describe('ContactChangeWizardModal', () => {
  beforeEach(() => jest.clearAllMocks());

  it('accepts the 4-digit SMS code for a new phone number', async () => {
    const { view, onSuccess } = await reachNewCodeStep('phone', 'email', '+919800000001');
    await fireEvent.changeText(view.getByLabelText('Enter 4-digit verification code'), '4321');
    await fireEvent.press(view.getByText('Update Profile'));
    await waitFor(() =>
      expect(onSuccess).toHaveBeenCalledWith({ updateAuthToken: 'token', phone: '+919800000001', phoneOtp: '4321' })
    );
  });

  it('lets a phone-only user confirm with a 4-digit code, then asks for 6 digits by email', async () => {
    const { view, onSuccess } = await reachNewCodeStep('email', 'phone', 'new@example.com');
    await fireEvent.changeText(view.getByLabelText('Enter 6-digit verification code'), '12345');
    await fireEvent.press(view.getByText('Update Profile'));
    expect(await view.findByText('Please enter a valid 6-digit OTP.')).toBeTruthy();
    expect(onSuccess).not.toHaveBeenCalled();
  });
});
