import React from 'react';
import { act, render } from '@testing-library/react-native';
import { WaitingTime } from '../components/guard/WaitingTime';
import { askedAtText, waitingTime } from '../utils/waitingTime';
import { i18n } from '@/src/utils/i18n';

const SEC = 1000;
const MIN = 60 * SEC;
const HOUR = 60 * MIN;

it.each([
  [40 * SEC, '40 sec'],
  [12 * MIN + 5 * SEC, '12 min 5 sec'],
  [2 * HOUR + 15 * MIN, '2 hr 15 min'],
  [25 * HOUR, '1 day 1 hr'],
  [8685 * MIN + 20 * SEC, '6 days 0 hr'],
  [-5 * SEC, '0 sec'],
])('puts %d ms in words', (ms, words) => {
  expect(waitingTime(ms, i18n.t)).toBe(words);
});

it('adds the date only when it was not today', () => {
  const now = new Date(2026, 11, 29, 15, 0).getTime();
  expect(askedAtText(new Date(2026, 11, 29, 14, 43).toISOString(), now, 'en', i18n.t)).toMatch(/^Asked at /);
  expect(askedAtText(new Date(2026, 11, 23, 14, 43).toISOString(), now, 'en', i18n.t)).toMatch(/^Asked on 23 Dec, /);
});

it('keeps counting on its own', async () => {
  jest.useFakeTimers();
  const view = await render(<WaitingTime since={new Date(Date.now() - 58 * SEC).toISOString()} />);
  expect(view.getByText('Waiting 58 sec')).toBeTruthy();
  await act(async () => { jest.advanceTimersByTime(3000); });
  expect(view.getByText('Waiting 1 min 1 sec')).toBeTruthy();
  await view.unmount();
  jest.useRealTimers();
});
