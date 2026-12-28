import React from 'react';
import { Alert } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';

jest.mock('../../hooks/useComplaints', () => ({
  useComplaints: () => ({ createComplaint: jest.fn(), error: null, clearErrors: jest.fn() }),
}));
jest.mock('../../services/complaintService', () => ({ __esModule: true, default: {} }));
jest.mock('@/src/utils/i18n', () => ({
  ...jest.requireActual('@/src/utils/i18n'),
  __esModule: true,
  default: jest.requireActual('@/src/utils/i18n').default,
  useTranslation: () => ({
    t: (_k: string, fb?: string) => fb ?? _k,
    translateText: (s: string) => s,
  }),
}));
jest.mock('react-redux', () => ({
  ...jest.requireActual('react-redux'),
  useSelector: (fn: any) => fn({ auth: { user: { username: 'Tester', villaNumber: '101' } } }),
}));

import ResidentRaiseTicketScreen from '../ResidentRaiseTicketScreen';

describe('ResidentRaiseTicketScreen wizard', () => {
  it('starts on step 1 with a Continue button and no Back button', async () => {
    const { getByText, queryByText } = await render(<ResidentRaiseTicketScreen />);
    expect(getByText(/Step 1 of 3/)).toBeTruthy();
    expect(getByText('Continue')).toBeTruthy();
    expect(queryByText('Back')).toBeNull();
  });

  // Interaction tests last: a press in one test can leave the next render empty.
  it('blocks Continue on step 1 with inline error until a title is entered, then advances and goes back', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const { getByText, queryByText, getByPlaceholderText } = await render(<ResidentRaiseTicketScreen />);

    await fireEvent.press(getByText('Continue'));
    expect(getByText('Please enter an Issue Title / Subject.')).toBeTruthy();
    expect(getByText(/Step 1 of 3/)).toBeTruthy();

    await fireEvent.changeText(getByPlaceholderText('e.g. Water leak under kitchen sink'), 'Leak');
    expect(queryByText('Please enter an Issue Title / Subject.')).toBeNull();
    await fireEvent.press(getByText('Continue'));
    expect(getByText(/Step 2 of 3/)).toBeTruthy();

    await fireEvent.press(getByText('Back'));
    expect(getByText(/Step 1 of 3/)).toBeTruthy();
    alert.mockRestore();
  });
});
