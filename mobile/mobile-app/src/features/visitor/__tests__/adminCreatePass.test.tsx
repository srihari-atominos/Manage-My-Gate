import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { VisitorPassWizard } from '../components/wizard/VisitorPassWizard';
import { PassPurposePicker } from '../components/admin/PassPurposePicker';
import { passPurposesFor, type PassPurpose } from '../utils/passPurpose';
import { addDays } from '../utils/calendar';
import { toLocalDateKey } from '../utils/localDate';
import type { PassTypeKey } from '../mocks/visitorMocks';

const ALL: PassTypeKey[] = ['GUEST', 'GROUP', 'CAB', 'DELIVERY', 'SERVICE'];
const mockUser = { permissions: ['visitor:admin'] };
const mockHomes = [{ key: 'v1', villaId: 'v1', villaName: 'Villa A-101', residentId: 'r1', residentName: 'Anita Rao' }];
jest.mock('@/src/features/persona/residentLook', () => ({ useResidentLook: () => false }));
jest.mock('@/src/features/auth/hooks/useAuth', () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock('../hooks/useLiveVisitorConfig', () => ({ useLiveVisitorConfig: (user: any) => user }));
jest.mock('../components/shared/GeneratedPassView', () => ({ GeneratedPassView: () => null }));
jest.mock('../components/guard/VisitorPhotoCapture', () => ({ VisitorPhotoCapture: () => null }));
jest.mock('../components/admin/AdminVillaFilterSheet', () => {
  const { Pressable } = jest.requireActual('react-native');
  return {
    AdminVillaFilterSheet: ({ visible, onConfirmMulti }: any) =>
      visible ? <Pressable testID="confirm-home" onPress={() => onConfirmMulti(mockHomes)} /> : null,
  };
});

const send = jest.fn();
const open = (purpose: PassPurpose) => {
  const choice = passPurposesFor(ALL).find((item) => item.purpose === purpose)!;
  return render(
    <VisitorPassWizard purpose={choice} initialType={choice.types[0]} roleContext={{ role: 'ADMIN', orgId: 'o1', destinations: [] } as any} onSubmitPass={send} onClose={jest.fn()} />
  );
};
const press = async (view: any, id: string) => fireEvent.press(view.getByTestId(id));
const type = async (view: any, id: string, text: string) => fireEvent.changeText(view.getByTestId(id), text);
const create = async (view: any) => press(view, 'invite-create');
const chooseHome = async (view: any) => {
  await press(view, 'pass-home');
  await press(view, 'confirm-home');
};
const sent = async () => {
  await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
  return send.mock.calls[0][0];
};

beforeEach(() => send.mockReset().mockResolvedValue({ data: { _id: 'p1', shortKey: '482913' } }));

describe('the three choices', () => {
  it('follow the types ticked in Role Builder', () => {
    const names = (types: PassTypeKey[]) => passPurposesFor(types).map((item) => item.purpose);
    expect(names(ALL)).toEqual(['COMMUNITY', 'RESIDENT', 'OUTSIDE']);
    expect(names(['GUEST', 'GROUP'])).toEqual(['COMMUNITY', 'RESIDENT']);
    expect(names(['CAB'])).toEqual(['OUTSIDE']);
    expect(names([])).toEqual([]);
  });

  it('are shown and picked', async () => {
    const onPick = jest.fn();
    const view = await render(<PassPurposePicker choices={passPurposesFor(ALL)} onPick={onPick} onBack={jest.fn()} />);
    await press(view, 'pass-purpose-OUTSIDE');
    expect(onPick.mock.calls[0][0].purpose).toBe('OUTSIDE');
  });
});

describe('community pass', () => {
  it('needs an event, one name and a number of people', async () => {
    const view = await open('COMMUNITY');
    await create(view);
    expect(view.getByText(/Enter the event name/i)).toBeTruthy();
    await type(view, 'pass-event', 'Diwali party');
    await create(view);
    expect(view.getByText(/main guest's name\./i)).toBeTruthy();
    await type(view, 'pass-main-guest', 'Meera');
    await press(view, 'pass-people-OTHER');
    await create(view);
    expect(view.getByText(/how many people are coming/i)).toBeTruthy();
    expect(send).not.toHaveBeenCalled();
    await type(view, 'pass-people-count', '40');
    await press(view, 'pass-day-TOMORROW');
    await create(view);
    const pass = await sent();
    expect(pass).toMatchObject({ isGroupPass: true, visitorDetails: { name: 'Diwali party' }, groupGuests: [{ name: 'Meera' }], usageLimit: { maxUses: 40 } });
    expect(pass.villaId).toBeUndefined();
    expect(toLocalDateKey(new Date(pass.validity.startDate))).toBe(toLocalDateKey(addDays(new Date(), 1)));
  });
});

describe('resident pass', () => {
  it('asks for the home before anything else', async () => {
    const view = await open('RESIDENT');
    await create(view);
    expect(view.getByText(/Choose a home first/i)).toBeTruthy();
    await chooseHome(view);
    expect(view.getByText('Villa A-101, Anita Rao')).toBeTruthy();
    await type(view, 'invite-name', 'Karan');
    await type(view, 'invite-phone', '9876543210');
    expect(view.getByTestId('pass-summary')).toHaveTextContent('Karan · Villa A-101 · Today');
    await create(view);
    expect(await sent()).toMatchObject({ passType: 'GUEST', villaId: 'v1', visitorDetails: { name: 'Karan' }, targetDestinations: [{ villaId: 'v1', residentId: 'r1' }] });
  });

  it('names a group after its main guest', async () => {
    const view = await open('RESIDENT');
    await chooseHome(view);
    await press(view, 'pass-kind-GROUP');
    expect(view.queryByTestId('pass-event')).toBeNull();
    await type(view, 'pass-main-guest', 'Karan');
    await create(view);
    expect(await sent()).toMatchObject({ isGroupPass: true, villaId: 'v1', visitorDetails: { name: 'Karan' } });
  });
});

describe('outside pass', () => {
  it('does not choose a company by itself', async () => {
    const view = await open('OUTSIDE');
    await press(view, 'pass-place-COMMUNITY');
    await create(view);
    expect(view.getByText(/Select the delivery partner/i)).toBeTruthy();
    await fireEvent.press(view.getByText('Amazon'));
    await create(view);
    const pass = await sent();
    expect(pass).toMatchObject({ passType: 'DELIVERY', deliveryDetails: { partner: 'AMAZON' } });
    expect(pass.villaId).toBeUndefined();
  });

  it('sends the chosen government ID with a cab', async () => {
    const view = await open('OUTSIDE');
    await chooseHome(view);
    await press(view, 'pass-kind-CAB');
    await fireEvent.press(view.getByText('Uber'));
    await fireEvent.press(view.getByText(/More details/i));
    await fireEvent.press(view.getByLabelText(/^Government ID/i));
    const pan = await view.findAllByText(/^PAN card$/i);
    await fireEvent.press(pan[pan.length - 1]);
    await type(view, 'walkin-id-number', 'ABCDE1');
    await create(view);
    expect(view.getByText(/all 10 characters/i)).toBeTruthy();
    await type(view, 'walkin-id-number', 'ABCDE1234F');
    await create(view);
    expect(await sent()).toMatchObject({ passType: 'CAB', villaId: 'v1', visitorDetails: { idProofType: 'PAN Card', idProofNumber: 'ABCDE1234F' } });
  });

  it('sends service staff to the chosen home', async () => {
    const view = await open('OUTSIDE');
    await press(view, 'pass-kind-SERVICE');
    await chooseHome(view);
    await fireEvent.press(view.getByText('Electrician'));
    await type(view, 'invite-staff-name', 'Ravi');
    await create(view);
    expect(await sent()).toMatchObject({ passType: 'SERVICE', villaId: 'v1', targetDestinations: [{ villaId: 'v1' }] });
  });
});
