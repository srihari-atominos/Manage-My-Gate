/**
 * P0 — Harness smoke: proves the mobile app talks to the real backend end to end.
 */
import React from 'react';
import { waitFor } from '@testing-library/react-native';
import VisitorDashboardScreen from '@/app/(resident)/(home,menu,people,preferences)/visitor/index';
import { requestOtp, verifyOtpLogin } from '@/src/features/auth/store/authSlice';
import { selectActiveOrgId } from '@/src/features/auth/store/authSelectors';
import { renderScreen } from '../helpers/render';
import { signInAs, fixture, actor, store } from '../helpers/session';
import { lastCall, findCalls } from '../helpers/api';
import { collection, oid, closeDb } from '../helpers/db';
import { staticOtp } from '../setup/constants';

afterAll(closeDb);

describe('P0 harness: mobile app ↔ real backend', () => {
  it('rejects a wrong code and leaves the user signed out', async () => {
    const { email } = actor('residentA');
    expect((await store.dispatch(requestOtp({ identifier: email, isEmail: true }))).meta.requestStatus).toBe('fulfilled');
    const result = await store.dispatch(verifyOtpLogin({ identifier: email, code: '000000', isEmail: true }));

    expect(result.meta.requestStatus).toBe('rejected');
    expect((result.payload as any).message).toMatch(/incorrect otp/i);
    expect((store.getState() as any).auth.isAuthenticated).toBe(false);
  });

  it('signs in with an emailed code and resolves the active community', async () => {
    const { email } = actor('residentB');
    expect((await store.dispatch(requestOtp({ identifier: email, isEmail: true }))).meta.requestStatus).toBe('fulfilled');
    const result = await store.dispatch(verifyOtpLogin({ identifier: email, code: staticOtp, isEmail: true }));

    expect({ status: result.meta.requestStatus, payload: result.meta.requestStatus === 'rejected' ? result.payload : 'ok' })
      .toEqual({ status: 'fulfilled', payload: 'ok' });
    const state = store.getState() as any;
    expect(state.auth.isAuthenticated).toBe(true);
    expect(selectActiveOrgId(state)).toBe(fixture().orgs.A);
    expect(lastCall('POST', '/auth/login/email-otp/verify')?.status).toBe(200);
  });

  it('loads the resident visitor home from the backend with auth and org headers', async () => {
    const residentA = await signInAs('residentA');
    const view = await renderScreen(<VisitorDashboardScreen />);

    await waitFor(() => {
      expect(lastCall('GET', `/visitor-pass/org/${residentA.orgId}`)?.status).toBe(200);
      expect(lastCall('GET', `/visitor-log/org/${residentA.orgId}/inside`)?.status).toBe(200);
      expect(lastCall('GET', `/visitor-log/org/${residentA.orgId}/pending`)?.status).toBe(200);
    });

    const passCall = lastCall('GET', `/visitor-pass/org/${residentA.orgId}`)!;
    expect(passCall.requestHeaders.Authorization).toBe(`Bearer ${fixture().sessions.residentA.token}`);
    expect(passCall.requestHeaders['x-organization-id']).toBe(residentA.orgId);

    expect(await view.findByText('Active Passes')).toBeOnTheScreen();
    expect(view.queryByText('Gate Console')).toBeNull();
  });

  it('opens for a guard, who reaches the Gate Console from the dashboard rather than from here', async () => {
    const guardA = await signInAs('guardA');
    const view = await renderScreen(<VisitorDashboardScreen />);

    await waitFor(() => expect(findCalls('GET', `/visitor-log/org/${guardA.orgId}/inside`).length).toBeGreaterThan(0));
    expect(view.queryByText('Gate Console')).toBeNull();
  });

  it('can read the seeded state directly from the E2E database', async () => {
    const memberships = await collection('orgmemberships');
    expect(await memberships.countDocuments({ orgId: oid(fixture().orgs.A), status: 'Active' })).toBe(4);
  });
});
