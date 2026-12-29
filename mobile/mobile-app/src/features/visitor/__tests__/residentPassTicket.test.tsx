import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { ResidentPassTicket, ticketFacts } from '../components/ResidentPassTicket';

const pass = { passType: 'GUEST', shortKey: '482913', validity: { endDate: '2027-01-04T18:29:59.999Z' }, usageLimit: { maxUses: 99 } };
const show = (live: boolean, onShowCode = jest.fn()) =>
  render(
    <ResidentPassTicket pass={pass} name="Ravi" initials="R" detail="A-101" live={live} badge={{ label: 'Active', variant: 'success' }} onPress={jest.fn()} onShowCode={onShowCode} />,
  );

it('reads the code, last day and entry from a pass', () => {
  expect(ticketFacts(pass)).toEqual({ kind: 'GUEST', code: '482913', validUntil: pass.validity.endDate, entry: 'MULTIPLE' });
  expect(ticketFacts({ ...pass, usageLimit: { maxUses: 1 } }).entry).toBe('SINGLE');
  expect(ticketFacts({ ...pass, isGroupPass: true })).toMatchObject({ kind: 'GROUP', entry: undefined });
});

it('offers the QR code only while the pass opens the gate', async () => {
  const onShowCode = jest.fn();
  const live = await show(true, onShowCode);
  await fireEvent.press(live.getByLabelText('Show QR'));
  expect(onShowCode).toHaveBeenCalledTimes(1);
  await live.unmount();
  const over = await show(false);
  expect(over.getByTestId('ticket-over')).toBeTruthy();
  expect(over.queryByLabelText('Show QR')).toBeNull();
});
