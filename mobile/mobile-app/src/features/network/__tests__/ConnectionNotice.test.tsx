import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { reportApiFailure, reportApiSuccess, markServerReachable } from '@/src/services/networkStatus';
import { ConnectionNotice } from '../ConnectionNotice';
import { NetworkRecoveryProvider } from '../NetworkRecoveryProvider';

let mockPersona = 'guard';
let mockSignedIn = true;
const mockCheck = jest.fn();
const mockListen = jest.fn((..._args: any[]) => () => {});
jest.mock('@/src/features/persona/useUiPersona', () => ({ useUiPersona: () => mockPersona }));
jest.mock('@/src/features/auth/hooks/useAuth', () => ({ useAuth: () => ({ isAuthenticated: mockSignedIn }) }));
jest.mock('@/src/services/checkServer', () => ({ checkServer: () => mockCheck() }));
jest.mock('@react-native-community/netinfo', () => ({ __esModule: true, default: { addEventListener: (...args: any[]) => mockListen(...args), configure: () => {} } }));

const wait = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
const open = () => render(<NetworkRecoveryProvider notice={<ConnectionNotice />}>{null}</NetworkRecoveryProvider>);

describe('ConnectionNotice', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockPersona = 'guard';
    mockSignedIn = true;
    mockCheck.mockReset().mockResolvedValue(false);
    reportApiSuccess();
  });
  afterEach(() => jest.useRealTimers());

  it('shows a guard the page, loads in grey boxes on Retry, and goes away once the server answers', async () => {
    const view = await open();
    await act(async () => reportApiFailure('backend_unavailable'));
    expect(view.queryByText("Can't reach NAHOM")).toBeNull();
    await wait(1300);
    expect(view.getByText("Can't reach NAHOM")).toBeTruthy();

    await fireEvent.press(view.getByText('Retry'));
    expect(view.getByLabelText('Checking connection…')).toBeTruthy();
    await wait(1500);
    expect(view.getByText('Still not connected.')).toBeTruthy();

    mockCheck.mockImplementation(async () => { markServerReachable(); return true; });
    await fireEvent.press(view.getByText('Retry'));
    await wait(100);
    expect(view.getByLabelText('Checking connection…')).toBeTruthy();
    await wait(1500);
    expect(view.queryByLabelText('Checking connection…')).toBeNull();
    expect(view.queryByText('Retry')).toBeNull();
  });

  it('lets a guard keep working offline, and keeps checking by itself', async () => {
    const view = await open();
    await act(async () => reportApiFailure('backend_unavailable'));
    await wait(1300);
    await fireEvent.press(view.getByText('Continue offline'));
    expect(view.queryByText("Can't reach NAHOM")).toBeNull();
    await wait(15_000);
    expect(mockCheck).toHaveBeenCalledTimes(1);
  });

  it('gives every other role the page too, then the pill with Retry', async () => {
    mockPersona = 'default';
    const view = await open();
    await act(async () => reportApiFailure('backend_unavailable'));
    await wait(1300);
    expect(view.getByText('Your information is safe. You can still see what was last saved on this phone.')).toBeTruthy();
    await fireEvent.press(view.getByText('Continue offline'));
    expect(view.getByText("Can't reach NAHOM right now")).toBeTruthy();
    await fireEvent.press(view.getByLabelText('Check connection'));
    expect(view.getByLabelText('Checking connection…')).toBeTruthy();
    await wait(1500);
    expect(view.getByText('Still not connected.')).toBeTruthy();
  });

  it('also covers the sign-in screen, without promising saved information', async () => {
    mockPersona = 'default';
    mockSignedIn = false;
    const view = await open();
    await act(async () => reportApiFailure('backend_unavailable'));
    await wait(1300);
    expect(view.getByText('Retry')).toBeTruthy();
    expect(view.getByText('Close')).toBeTruthy();
    expect(view.queryByText(/last saved/)).toBeNull();
  });

  it('starts watching the connection again after a remount', async () => {
    mockListen.mockClear();
    const first = await open();
    await first.unmount();
    await open();
    expect(mockListen).toHaveBeenCalledTimes(2);
  });
});
