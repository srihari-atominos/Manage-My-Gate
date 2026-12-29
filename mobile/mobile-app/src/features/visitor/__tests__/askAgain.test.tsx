import React from 'react';
import { Alert, Linking } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { WalkInCallButton } from '../components/guard/WalkInCallButton';
import { AskAgainActions } from '../components/guard/AskAgainActions';
import reducer, { walkInPendingReceived, walkInResolvedReceived } from '../store/visitorPassSlice';
import { flatsToAsk, residentsToCall, secondsToAsk } from '../utils/askAgain';
import { buildGateQueue } from '../utils/gateQueue';
import { groupWalkInsByBatch } from '../utils/groupWalkInsByBatch';
import { mapBackendWalkInToApprovalItem } from '../utils/mapBackendWalkInToApprovalItem';

jest.mock('react-redux', () => ({
  ...jest.requireActual('react-redux'),
  useSelector: () => ({ role: 'Security Guard', permissions: ['visitor:guard', 'directory:read'] }),
}));

const NOW = new Date('2026-01-01T10:00:00Z').getTime();
const ago = (seconds: number) => new Date(NOW - seconds * 1000).toISOString();
const log = (over: Record<string, any> = {}) => ({
  _id: 'l1', logStatus: 'PENDING', createdAt: ago(10), villaId: 'v1', residentId: 'r1', villaLabel: 'Villa A-101',
  snapshot: { visitorName: 'Lakshmi' }, ...over,
});
const group = (...logs: any[]) => groupWalkInsByBatch(logs.map(mapBackendWalkInToApprovalItem))[0];
const flats: any[] = [{ id: 'v1', name: 'Villa A-101', residents: [{ id: 'r1', name: 'Ramesh', type: 'Owner', phone: '+91 98765 43210' }] }];

beforeEach(() => jest.useFakeTimers({ now: NOW }));
afterEach(() => jest.useRealTimers());

it('asks only the flats that can still change the answer', () => {
  const two = (a: string, b: string) => group(log({ batchId: 'b', logStatus: a }), log({ _id: 'l2', batchId: 'b', logStatus: b }));
  expect(flatsToAsk(two('PENDING', 'REJECTED')).map((i) => i.id)).toEqual(['l1']);
  expect(flatsToAsk(two('REJECTED', 'REJECTED'))).toHaveLength(2);
  expect(flatsToAsk(two('INSIDE', 'PENDING'))).toEqual([]);
});

it('counts 30 seconds from the last time the host was asked', () => {
  const wait = (over: any) => secondsToAsk(group(log(over)).items, NOW);
  expect(wait({})).toBe(20);
  expect(wait({ createdAt: ago(600) })).toBe(0);
  expect(wait({ createdAt: ago(600), lastAskedAt: ago(5) })).toBe(25);
  expect(wait({ createdAt: ago(-90) })).toBe(30);
});

it('shows one call button for two requests to the same home', () => {
  expect(residentsToCall(group(log({ batchId: 'b' }), log({ _id: 'l2', batchId: 'b' })).items, flats)).toHaveLength(1);
});

it.each([
  ['pending', { logStatus: 'PENDING' }, flats, /call resident Villa A-101/i],
  ['denied', { logStatus: 'REJECTED' }, flats, /call resident Villa A-101/i],
  ['approved', { logStatus: 'INSIDE' }, flats, /call visitor Lakshmi/i],
  ['pending with no resident number', { logStatus: 'PENDING' }, [], /call resident/i],
])('has exactly one call button when %s', async (_name, over, homes, label) => {
  const snapshot = { visitorName: 'Lakshmi', visitorPhone: '+919000000001', phone: '+919000000001' };
  const view = await render(<WalkInCallButton group={group(log({ ...over, snapshot }))} flats={homes} />);
  expect(view.getAllByLabelText(/call/i)).toHaveLength(1);
  expect(view.getByLabelText(label)).toBeTruthy();
});

it('dials the resident who was asked, not the visitor', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as any);
  const view = await render(<WalkInCallButton group={group(log({ snapshot: { visitorName: 'Lakshmi', phone: '+919000000001' } }))} flats={flats} />);
  await act(async () => { fireEvent.press(view.getByLabelText(/call resident/i)); });
  expect(open.mock.calls).toEqual([['tel:+919876543210']]);
  open.mockRestore();
});

it('says there is no resident number instead of dialling the visitor', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as any);
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const view = await render(<WalkInCallButton group={group(log({ snapshot: { visitorName: 'Lakshmi', phone: '+919000000001' } }))} flats={[]} />);
  await act(async () => { fireEvent.press(view.getByLabelText(/call resident/i)); });
  expect(open).not.toHaveBeenCalled();
  expect(alert).toHaveBeenCalledWith('No resident number', expect.any(String), expect.any(Array));
  open.mockRestore();
  alert.mockRestore();
});

it('lets the guard pick when a visitor asked for two homes', async () => {
  const second = { id: 'v2', name: 'Villa B-2', residents: [{ id: 'r2', name: 'Priya', type: 'Owner', phone: '+91 98765 11111' }] };
  const two = group(log({ batchId: 'b' }), log({ _id: 'l2', batchId: 'b', villaId: 'v2', residentId: 'r2', villaLabel: 'Villa B-2' }));
  const view = await render(<WalkInCallButton group={two} flats={[...flats, second] as any} />);
  expect(view.getAllByLabelText(/call resident/i)).toHaveLength(1);
  await act(async () => { fireEvent.press(view.getByLabelText(/call resident/i)); });
  expect(view.getByLabelText(/call resident Villa A-101/i)).toBeTruthy();
  expect(view.getByLabelText(/call resident Villa B-2/i)).toBeTruthy();
});

it('unlocks Retry when the countdown ends', async () => {
  const onAskAgain = jest.fn().mockResolvedValue(undefined);
  const view = await render(<AskAgainActions group={group(log())} onAskAgain={onAskAgain} />);
  expect(view.getByText(/0:20/)).toBeTruthy();
  expect(view.queryByLabelText(/call/i)).toBeNull();
  await act(async () => { jest.advanceTimersByTime(21_000); });
  expect(view.queryByText(/0:/)).toBeNull();
  await act(async () => { fireEvent.press(view.getByText(/retry/i)); });
  expect(onAskAgain).toHaveBeenCalledWith(['l1']);
});

it('puts a denied request back to waiting, and keeps an answer newer than the ask', () => {
  const denied = log({ logStatus: 'REJECTED', updatedAt: ago(60), createdAt: ago(120) });
  const again = log({ createdAt: ago(120), lastAskedAt: ago(5) });
  let state = reducer(undefined, walkInResolvedReceived({ id: 'l1', rawLog: denied }));
  expect(state.walkIns.resolvedList).toHaveLength(1);
  state = reducer(state, walkInPendingReceived({ mappedItem: mapBackendWalkInToApprovalItem(again), rawLog: again }));
  expect(state.walkIns.resolvedList).toEqual([]);
  expect(state.walkIns.pendingList[0].status).toBe('PENDING');

  const decision = (a: any, b: any) =>
    buildGateQueue([[mapBackendWalkInToApprovalItem(a)], [mapBackendWalkInToApprovalItem(b)]], undefined, new Set(), NOW)[0].decision;
  expect(decision(denied, again)).toBe('WAITING');
  expect(decision(log({ logStatus: 'INSIDE', updatedAt: ago(1) }), again)).toBe('LET_IN');
});
