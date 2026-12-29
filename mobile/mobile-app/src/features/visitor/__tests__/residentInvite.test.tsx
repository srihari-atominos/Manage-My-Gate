import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { VisitorPassWizard } from '../components/wizard/VisitorPassWizard';
import { toLocalDateKey } from '../utils/localDate';
import { addDays } from '../utils/calendar';

let mockResident = true;
const mockUser = { permissions: ['visitor:resident'] };
jest.mock('@/src/features/persona/residentLook', () => ({ useResidentLook: () => mockResident }));
jest.mock('@/src/features/auth/hooks/useAuth', () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock('../hooks/useLiveVisitorConfig', () => ({ useLiveVisitorConfig: (user: any) => user }));
jest.mock('../utils/visitorPassPermissions', () => ({
  ...jest.requireActual('../utils/visitorPassPermissions'),
  getAllowedVisitorPassTypes: () => ['GUEST', 'GROUP', 'CAB', 'DELIVERY', 'SERVICE'],
}));
jest.mock('../components/shared/GeneratedPassView', () => ({ GeneratedPassView: () => null }));
jest.mock('../components/guard/VisitorPhotoCapture', () => ({ VisitorPhotoCapture: () => null }));

const send = jest.fn();
const open = () =>
  render(<VisitorPassWizard roleContext={{ role: 'RESIDENT', villaId: 'v1' } as any} onSubmitPass={send} onClose={jest.fn()} />);
const pick = async (view: any, field: RegExp, option: RegExp) => {
  await fireEvent.press(view.getByLabelText(field));
  const found = await view.findAllByText(option);
  await fireEvent.press(found[found.length - 1]);
};
const create = async (view: any) => fireEvent.press(view.getByTestId('invite-create'));

describe('resident invite on one page', () => {
  beforeEach(() => {
    mockResident = true;
    send.mockReset().mockResolvedValue({ data: { _id: 'p1', shortKey: '482913' } });
  });

  it('sends a guest who comes and goes for a week', async () => {
    const view = await open();
    await fireEvent.changeText(view.getByTestId('invite-name'), 'Ravi');
    await fireEvent.changeText(view.getByTestId('invite-phone'), '9876543210');
    await fireEvent.press(view.getByTestId('entry-multiple'));
    await fireEvent.press(view.getByLabelText('7 days'));
    await create(view);

    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    const pass = send.mock.calls[0][0];
    expect(pass).toMatchObject({ passType: 'GUEST', villaId: 'v1', visitorDetails: { name: 'Ravi' }, usageLimit: { maxUses: 99 } });
    expect(toLocalDateKey(new Date(pass.validity.startDate))).toBe(toLocalDateKey());
    expect(toLocalDateKey(new Date(pass.validity.endDate))).toBe(toLocalDateKey(addDays(new Date(), 6)));
  });

  it('changes its questions with the pass type, and clears the old error', async () => {
    const view = await open();
    await create(view);
    expect(view.getByText(/visitor.*name|name.*visitor|guest.*name.*\./i)).toBeTruthy();
    await pick(view, /^Pass type/i, /^Cab \/ Auto$/);
    expect(view.queryByText(/^Please/)).toBeNull();
    expect(view.queryByTestId('invite-name')).toBeNull();
    await create(view);
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send.mock.calls[0][0]).toMatchObject({ passType: 'CAB', usageLimit: { maxUses: 1 } });
  });

  it('asks staff for a name and a service before sending', async () => {
    const view = await open();
    await pick(view, /^Pass type/i, /^Service \/ Maid staff$/);
    await create(view);
    expect(view.getByText('Please enter the service staff / contractor name.')).toBeTruthy();
    await fireEvent.changeText(view.getByTestId('invite-staff-name'), 'Lakshmi');
    await create(view);
    expect(view.getByText('Select the service category.')).toBeTruthy();
    expect(send).not.toHaveBeenCalled();
  });

  it('leaves the steps of other roles alone', async () => {
    mockResident = false;
    const view = await open();
    expect(view.queryByTestId('invite-create')).toBeNull();
    expect(view.queryByLabelText(/^Pass type/i)).toBeNull();
  });
});
