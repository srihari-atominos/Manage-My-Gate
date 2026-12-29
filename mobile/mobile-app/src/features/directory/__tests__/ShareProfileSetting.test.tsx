import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { ShareProfileSetting } from '../components/ShareProfileSetting';

const mockUpdate = jest.fn();
let mockUser: any = {};
jest.mock('@/src/features/auth/hooks/useAuth', () => ({ useAuth: () => ({ user: mockUser, updateProfile: mockUpdate }) }));

beforeEach(() => {
  mockUser = {};
  mockUpdate.mockReset().mockResolvedValue({ meta: { requestStatus: 'fulfilled' } });
});

it('is off until the resident turns it on, which shares the number too', async () => {
  const view = await render(<ShareProfileSetting />);
  expect(view.getByRole('switch').props.accessibilityState?.checked ?? view.getByRole('switch').props.value).toBe(false);
  await fireEvent(view.getByRole('switch'), 'valueChange', true);
  expect(mockUpdate).toHaveBeenCalledWith({ shareProfileInDirectory: true, showPhoneInDirectory: true });
});

it('changes nothing else when turned off, and says when it was not saved', async () => {
  mockUser = { shareProfileInDirectory: true };
  mockUpdate.mockResolvedValue({ meta: { requestStatus: 'rejected' } });
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const view = await render(<ShareProfileSetting />);
  await fireEvent(view.getByRole('switch'), 'valueChange', false);
  expect(mockUpdate).toHaveBeenCalledWith({ shareProfileInDirectory: false });
  await waitFor(() => expect(alert).toHaveBeenCalled());
});
