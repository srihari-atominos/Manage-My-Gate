/**
 * P1 — Admin pass creation: community-wide and villa-targeted passes issued from the
 * admin create-pass screen against the real backend.
 */
import React from 'react';
import { fireEvent, waitFor } from '@testing-library/react-native';
import AdminCreatePassScreen from '@/app/(resident)/(home,menu,people,preferences)/visitor/admin/create-pass';
import { renderScreen } from '../helpers/render';
import { signInAs, actor, fixture } from '../helpers/session';
import { findCalls, lastCall } from '../helpers/api';
import { holdToConfirm, typeInto, typePhone } from '../helpers/ui';
import { collection, oid, closeDb } from '../helpers/db';

afterAll(closeDb);

type View = Awaited<ReturnType<typeof renderScreen>>;

/** Fills the one-page guest form and submits it. */
const submitGuest = async (view: View, name: string) => {
  await typeInto(view, 'e.g. Ramesh Chandra', name);
  await typePhone(view, 'guest-phone', '9876543211');
  await holdToConfirm(view, 'Hold to Generate Pass');
  await waitFor(() => expect(findCalls('POST', '/visitor-pass').length).toBe(1));
  const create = lastCall('POST', '/visitor-pass')!;
  expect({ status: create.status, body: create.status === 201 ? 'ok' : create.responseBody }).toEqual({ status: 201, body: 'ok' });
  return (await collection('visitorpasses')).findOne({ _id: oid(create.responseBody.data._id) });
};

/** Picks a villa row in the currently open villa sheet. */
const pickVilla = async (view: View, unit: string) => {
  const rows = await view.findAllByText(new RegExp(`^Villa ${unit}\\b`));
  await fireEvent.press(rows[rows.length - 1]);
};

describe('P1 admin passes — admin create-pass screen → backend', () => {
  it('issues a community-wide admin guest pass with no villa', async () => {
    const adminA = await signInAs('adminA');
    const view = await renderScreen(<AdminCreatePassScreen />);

    const pass = await submitGuest(view, 'Event Caterer');

    expect(pass).toMatchObject({ passType: 'ADMIN_GUEST', orgId: oid(adminA.orgId), createdById: oid(adminA.id) });
    expect(pass.villaId ?? null).toBeNull();
  });

  it('issues a pass for the villa chosen in the "Target Destination" header', async () => {
    await signInAs('adminA');
    const view = await renderScreen(<AdminCreatePassScreen />);

    await fireEvent.press(await view.findByLabelText('Change target destination'));
    await pickVilla(view, 'A-102');
    await waitFor(() => expect(view.queryByText('Community Common Area')).toBeNull());
    const pass = await submitGuest(view, 'Plumber For B');

    expect(pass).toMatchObject({ passType: 'GUEST', villaId: oid(actor('residentB').villaId!) });
  });

  it('honours an unoccupied villa chosen in the header', async () => {
    await signInAs('adminA');
    const view = await renderScreen(<AdminCreatePassScreen />);

    await fireEvent.press(await view.findByLabelText('Change target destination'));
    await pickVilla(view, 'A-103');
    const pass = await submitGuest(view, 'Header Target Guest');

    expect(pass.villaId).toEqual(oid(fixture().villas['A-103']));
  });
});
