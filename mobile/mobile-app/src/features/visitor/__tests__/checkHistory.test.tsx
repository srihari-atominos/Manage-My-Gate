import React from 'react';
import { Clipboard } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { VisitorLogDetailsModal } from '../components/history/VisitorLogDetailsModal';
import { AdminGateLogCard } from '../components/admin/AdminGateLogCard';
import visitorService from '../services/visitorService';

let mockPersona = 'guard';
jest.mock('@/src/features/persona/useUiPersona', () => ({ useUiPersona: () => mockPersona }));
jest.mock('@/src/features/auth/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));
jest.mock('../hooks/useVisitorPass', () => ({ useVisitorPass: () => ({ revokePass: jest.fn(), actionStatus: 'idle' }) }));
jest.mock('../components/shared/VisitorGateTimeline', () => ({ VisitorGateTimeline: () => null }));
jest.mock('../services/visitorService', () => ({ __esModule: true, default: { getPassDetails: jest.fn() } }));

const pass: any = { _id: '6b33501f7ffeace1061a03d3', visitorName: 'Harish', passType: 'SERVICE', status: 'ACTIVE' };
const details = visitorService.getPassDetails as jest.Mock;
const open = () => render(<VisitorLogDetailsModal visible pass={pass} onClose={jest.fn()} />);

describe('Check History', () => {
  beforeEach(() => {
    mockPersona = 'guard';
    details.mockReset();
    (Clipboard as any).setString = jest.fn();
  });

  it('shows and copies the real pass code, not one made from the pass id', async () => {
    details.mockResolvedValue({ success: true, data: { shortKey: '482913' } });
    const page = await open();
    await waitFor(() => expect(page.getByText('482 913')).toBeTruthy());
    expect(page.queryByText('1A0 3D3')).toBeNull();
    await act(async () => {
      fireEvent.press(page.getByLabelText('Copy Code'));
    });
    expect(Clipboard.setString).toHaveBeenCalledWith('482913');
    expect(page.getByLabelText('Copied')).toBeTruthy();
  });

  it('offers no code, copy or QR when the pass has none', async () => {
    details.mockRejectedValue(new Error('gone'));
    const page = await open();
    await waitFor(() => expect(details).toHaveBeenCalled());
    expect(page.queryByLabelText('Copy Code')).toBeNull();
    expect(page.queryByText('View QR')).toBeNull();
  });

  it.each([
    ['guard', 'Check Out', 'Check History'],
    ['default', 'Force Check-Out', 'Inspect Trail'],
  ])('names the log buttons for %s', async (persona, out, history) => {
    mockPersona = persona;
    const card = await render(
      <AdminGateLogCard log={{ _id: '1', status: 'INSIDE' }} onPress={jest.fn()} onForceCheckout={jest.fn()} />
    );
    expect(card.getByText(out)).toBeTruthy();
    expect(card.getByText(history)).toBeTruthy();
  });
});
