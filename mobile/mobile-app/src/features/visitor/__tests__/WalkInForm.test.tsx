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
jest.mock('../components/guard/IdCardPhotos', () => ({ IdCardPhotos: () => null }));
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
    expect(view.queryByText('Enter a valid phone number.')).toBeNull();
    expect(mockSend).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('asks for the vehicle number only when there is a vehicle, and sends every answer', async () => {
    const onDone = jest.fn();
    const view = await render(<WalkInForm onDone={onDone} />);
    await act(async () => mockSheet.onConfirmMulti([{ key: 'villa:v1', villaId: 'v1', villaName: 'Villa A-101' }]));
    await fireEvent.changeText(view.getByTestId('walkin-name'), 'Ravi');

    await fireEvent.press(view.getByText('Vehicle'));
    await fireEvent.changeText(view.getByTestId('walkin-plate'), 'KA01AB1234');
    await fireEvent.press(view.getByText(/^Walk-in$/i));
    expect(view.queryByTestId('walkin-plate')).toBeNull();
    await fireEvent.press(view.getByText('Vehicle'));
    await fireEvent.press(view.getByText('Send request'));

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(mockSend.mock.calls[0][0]).toMatchObject({
      visitorName: 'Ravi',
      phone: undefined,
      vehicleType: 'Vehicle',
      vehicleNumber: 'KA01AB1234',
      purpose: undefined,
      idProofNumber: undefined,
      walkIn: { passType: 'GUEST' },
    });
  });

  it('changes the ID number field with the kind of government ID', async () => {
    const view = await render(<WalkInForm onDone={jest.fn()} />);
    await act(async () => mockSheet.onConfirmMulti([{ key: 'villa:v1', villaId: 'v1', villaName: 'Villa A-101' }]));
    await fireEvent.changeText(view.getByTestId('walkin-name'), 'Ravi');
    await fireEvent.press(view.getByText(/^Walk-in$/i));
    expect(view.queryByTestId('walkin-id-number')).toBeNull();

    await pick(view, /^Government ID/i, /^Aadhaar card$/i);
    const field = () => view.getByTestId('walkin-id-number');
    expect(field().props.keyboardType).toBe('number-pad');
    await fireEvent.changeText(field(), '12345678');
    expect(field().props.value).toBe('1234 5678');

    await pick(view, /^Government ID/i, /^Other$/i);
    await fireEvent.changeText(view.getByTestId('walkin-id-name'), 'Passport');
    expect(field().props.value).toBe('');

    await pick(view, /^Government ID/i, /^PAN card$/i);
    expect(view.queryByTestId('walkin-id-name')).toBeNull();
    expect(field().props).toMatchObject({ value: '', keyboardType: 'default', placeholder: 'ABCDE1234F' });
    await fireEvent.changeText(field(), 'abcde12');
    await fireEvent.press(view.getByText('Send request'));
    expect(await view.findByText('Enter all 10 characters of the PAN, like ABCDE1234F.')).toBeTruthy();
    expect(mockSend).not.toHaveBeenCalled();

    await fireEvent.changeText(field(), 'abcde1234f');
    await fireEvent.press(view.getByText('Send request'));
    await waitFor(() => expect(mockSend).toHaveBeenCalled());
    expect(mockSend.mock.calls[0][0]).toMatchObject({ idProofType: 'PAN Card', idProofNumber: 'ABCDE1234F' });
  });

  it('changes its questions with the pass type and keeps what was typed', async () => {
    const onDone = jest.fn();
    const view = await render(<WalkInForm onDone={onDone} />);
    await act(async () => mockSheet.onConfirmMulti([{ key: 'villa:v1', villaId: 'v1', villaName: 'Villa A-101' }]));
    await fireEvent.changeText(view.getByTestId('walkin-name'), 'Ravi');

    await pick(view, /^Pass type/i, /^Delivery$/i);
    expect(view.getByTestId('walkin-name').props.value).toBe('Ravi');
    await fireEvent.press(view.getByText('Send request'));
    expect(await view.findByText('Select the delivery partner.')).toBeTruthy();
    expect(mockSend).not.toHaveBeenCalled();

    await pick(view, /^Delivery partner/i, 'Other');
    await fireEvent.changeText(view.getByTestId('walkin-partner-other'), 'Dunzo');
    await fireEvent.press(view.getByText(/^Leave at security gate$/i));
    await fireEvent.press(view.getByText('Send request'));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(mockSend.mock.calls[0][0].walkIn).toMatchObject({ passType: 'DELIVERY', provider: 'Dunzo', dropOff: 'LEAVE_AT_GATE' });
  });

  it('lets a guest visit for months, and once only for today', async () => {
    const view = await render(<WalkInForm onDone={jest.fn()} />);
    const entry = (mode: string) => view.getByTestId(`entry-${mode}`).props.accessibilityState.checked;
    expect(view.getByLabelText(/^Duration of visit\. 1 Day/i)).toBeTruthy();
    expect(entry('single')).toBe(true);

    await fireEvent.press(view.getByLabelText(/^Duration of visit/));
    await fireEvent.press(await view.findByText(/^3 months$/i));
    await fireEvent.press(view.getByText(/^Until /));
    expect(await view.findByLabelText(/^Duration of visit\. 3 months/i)).toBeTruthy();
    expect(entry('multiple')).toBe(true);

    await fireEvent.press(view.getByTestId('entry-single'));
    expect(view.getByLabelText(/^Duration of visit\. 1 Day/i)).toBeTruthy();
  });

  it('lets the guard type a length for a group', async () => {
    const view = await render(<WalkInForm onDone={jest.fn()} />);
    await pick(view, /^Pass type/i, /^Group visit$/i);
    await fireEvent.press(view.getByLabelText(/^Duration of visit/));
    await fireEvent.press(await view.findByTestId('duration-other'));
    await fireEvent.changeText(view.getByTestId('duration-count'), '900');
    expect(view.getByText('It can be 1 day to 1 year.')).toBeTruthy();
    await fireEvent.changeText(view.getByTestId('duration-count'), '45');
    await fireEvent.press(view.getByText(/^Until /));
    expect(await view.findByLabelText(/^Duration of visit\. 45 days/i)).toBeTruthy();
    expect(view.getByTestId('entry-multiple').props.accessibilityState.checked).toBe(true);
  });

  it('asks staff for a duration instead of a visit date', async () => {
    const view = await render(<WalkInForm onDone={jest.fn()} />);
    await pick(view, /^Pass type/i, /^Delivery$/i);
    expect(view.getByText(/^Visit date/i)).toBeTruthy();
    await pick(view, /^Pass type/i, /^Service \/ Maid staff$/i);
    expect(view.queryByText(/^Visit date/i)).toBeNull();
    await fireEvent.press(view.getByText('Send request'));
    expect(await view.findByText('Select how long the pass works.')).toBeTruthy();

    await fireEvent.press(view.getByLabelText(/^Duration of pass/));
    await fireEvent.press(await view.findByText(/^1 week$/i));
    await fireEvent.press(view.getByText(/^Until /));
    expect(await view.findByText(/^1 week · Until /i)).toBeTruthy();
    expect(view.queryByText('Select how long the pass works.')).toBeNull();
  });

  it('puts vehicle type and purpose in the request', () => {
    const body = walkInPayload(
      { visitorName: 'Ravi', phone: '9876543210', destinations: [{ key: 'k', villaId: 'v1', villaName: 'A' }], vehicleType: 'Car', purpose: 'Delivery', walkIn: { passType: 'GUEST', visitDate: '2026-12-29' } },
      'org1',
      'Main gate'
    );
    expect(body).toMatchObject({ destinations: [{ villaId: 'v1' }], snapshot: { vehicleType: 'Car', purpose: 'Delivery' } });
  });
});
