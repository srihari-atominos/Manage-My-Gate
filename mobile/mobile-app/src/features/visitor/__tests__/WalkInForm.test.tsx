import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { WalkInForm } from '../components/guard/WalkInForm';
import { walkInPayload } from '../hooks/useSendWalkIn';

const mockSend = jest.fn();
let mockSheet: any = null;
jest.mock('react-redux', () => ({ ...jest.requireActual('react-redux'), useSelector: () => 'org1' }));
jest.mock('../hooks/useSendWalkIn', () => ({
  ...jest.requireActual('../hooks/useSendWalkIn'),
  useSendWalkIn: () => ({ send: mockSend, sending: false }),
}));
jest.mock('../hooks/useGateFlats', () => ({ useGateFlats: () => ({ flats: [], reload: jest.fn() }) }));
jest.mock('../hooks/useVisitorPass', () => ({
  useVisitorPass: () => ({ walkInSettings: { maxDestinations: 3 }, loadWalkInSettings: jest.fn() }),
}));
jest.mock('../offline/useOfflineGate', () => ({ useOfflineGate: () => ({ isOffline: false }), isGateOfflineNow: () => false }));
jest.mock('../components/admin/AdminVillaFilterSheet', () => ({
  AdminVillaFilterSheet: (props: any) => {
    mockSheet = props;
    return null;
  },
}));
jest.mock('../components/guard/VisitorPhotoCapture', () => ({ VisitorPhotoCapture: () => null }));

const { act } = jest.requireActual('@testing-library/react-native');

const pick = async (view: any, field: RegExp, option: string | RegExp) => {
  await fireEvent.press(view.getByLabelText(field));
  await fireEvent.press(await view.findByText(option));
};

describe('walk-in form', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSend.mockResolvedValue({ ok: true, saved: false });
  });

  it('sends nothing until the required fields are filled', async () => {
    const onDone = jest.fn();
    const view = await render(<WalkInForm onDone={onDone} />);
    await fireEvent.press(view.getByText('Send request'));

    expect(await view.findByText('Select a villa or resident.')).toBeTruthy();
    expect(view.getByText("Enter the visitor's name.")).toBeTruthy();
    expect(view.getByText('Select how the visitor came.')).toBeTruthy();
    expect(view.getByText('Select the purpose of the visit.')).toBeTruthy();
    expect(mockSend).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('asks for the vehicle number only when there is a vehicle, and sends every answer', async () => {
    const onDone = jest.fn();
    const view = await render(<WalkInForm onDone={onDone} />);
    await act(async () => mockSheet.onConfirmMulti([{ key: 'villa:v1', villaId: 'v1', villaName: 'Villa A-101' }]));
    await fireEvent.changeText(view.getByTestId('walkin-name'), 'Ravi');
    await fireEvent.changeText(view.getByTestId('walkin-phone'), '9876543210');

    await pick(view, /^Vehicle type/i, /^By walk$/i);
    expect(view.queryByPlaceholderText('KA 01 AB 1234')).toBeNull();
    await pick(view, /^Vehicle type/i, 'Bike');
    await fireEvent.changeText(view.getByPlaceholderText('KA 01 AB 1234'), 'KA01AB1234');
    await pick(view, /^Purpose of visit/i, 'Delivery');
    await fireEvent.press(view.getByText('Send request'));

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(mockSend.mock.calls[0][0]).toMatchObject({
      visitorName: 'Ravi',
      vehicleType: 'Bike',
      vehicleNumber: 'KA01AB1234',
      purpose: 'Delivery',
      idProofNumber: undefined,
    });
  });

  it('puts vehicle type and purpose in the request', () => {
    const body = walkInPayload(
      { visitorName: 'Ravi', phone: '9876543210', destinations: [{ key: 'k', villaId: 'v1', villaName: 'A' }], vehicleType: 'Car', purpose: 'Delivery' },
      'org1',
      'Main gate'
    );
    expect(body).toMatchObject({ destinations: [{ villaId: 'v1' }], snapshot: { vehicleType: 'Car', purpose: 'Delivery' } });
  });
});
