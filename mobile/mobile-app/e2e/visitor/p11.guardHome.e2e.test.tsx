/**
 * P11 — Guard Home: the gate desk is the guard's first page. It must admit, count and
 * alert exactly as the gate console does, and nobody else may be given it.
 */
import React from 'react';
import { fireEvent, waitFor } from '@testing-library/react-native';
import DashboardScreen from '@/app/(resident)/(home)/dashboard';
import GateWalkInsTab from '@/app/(resident)/(walkins)/gate-walk-ins';
import { renderScreen, nav } from '../helpers/render';
import { signInAs, actor } from '../helpers/session';
import { findCalls, lastCall } from '../helpers/api';
import { typeInto } from '../helpers/ui';
import { apiAs, createGuestPassAs } from '../helpers/backend';
import { collection, oid, closeDb } from '../helpers/db';

// Native push module: the header imports it, and no test here sends a push.
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  setBadgeCountAsync: jest.fn(async () => true),
  getPermissionsAsync: jest.fn(async () => ({ status: 'denied', granted: false })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'denied', granted: false })),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
}));

afterAll(closeDb);

beforeEach(async () => {
  await (await collection('visitorlogs')).updateMany({ logStatus: 'PENDING' }, { $set: { logStatus: 'REJECTED' } });
});

describe('P11 guard Home', () => {
  it('admits a visitor from a typed code without leaving Home', async () => {
    const pass = await createGuestPassAs('residentA', { visitorDetails: { name: 'Home Hari' } });
    await signInAs('guardA');
    const view = await renderScreen(<DashboardScreen />);

    await typeInto(view, 'Enter 6-digit PIN, Plate, or Name...', pass.shortKey);
    await fireEvent.press(view.getByLabelText('Search Pass Code'));
    expect(await view.findByText('Home Hari')).toBeOnTheScreen();
    await fireEvent.press(await view.findByLabelText('Confirm Gate Entry'));

    await waitFor(() => expect(findCalls('POST', '/visitor-log/pre-approved').length).toBe(1));
    expect(lastCall('POST', '/visitor-log/pre-approved')!.status).toBe(201);
    expect(await view.findByText(/Home Hari successfully admitted/)).toBeOnTheScreen();
    expect(await (await collection('visitorlogs')).countDocuments({ passId: oid(pass._id), logStatus: 'INSIDE' })).toBe(1);
  });

  it('lists who is waiting for a host, and shows the same request in the Walk-ins tab', async () => {
    const res = await apiAs('guardA', 'POST', '/visitor-log/walk-in', {
      residentId: actor('residentA').id,
      snapshot: { visitorName: 'Waiting Wasim', phone: '9866666661' },
    });
    expect(res.status).toBe(201);
    await signInAs('guardA');

    const home = await renderScreen(<DashboardScreen />);
    expect(await home.findByText('Waiting Wasim')).toBeOnTheScreen();
    await fireEvent.press(home.getByText('Waiting Wasim'));
    expect(JSON.stringify(nav().calls.at(-1))).toContain('gate-walk-ins');
    await home.unmount();

    const tab = await renderScreen(<GateWalkInsTab />);
    expect(await tab.findByText('Waiting Wasim')).toBeOnTheScreen();
  });

  it('turns a resident away from the Walk-ins tab', async () => {
    await signInAs('residentA');
    await renderScreen(<GateWalkInsTab />);
    expect(JSON.stringify(nav().redirects)).toContain('dashboard');
  });
});
