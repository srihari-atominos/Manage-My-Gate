import test from 'node:test';
import assert from 'node:assert/strict';
import { receiptDateFrom, textLines } from '../../src/features/personalExpense/ocr/receiptParser.js';

const now = new Date('2026-12-02T12:00:00Z');
const read = (text) => receiptDateFrom(textLines(text), text, { now });

const expectDates = (cases) => {
  for (const [text, expected] of cases) assert.equal(read(text), expected, JSON.stringify(text));
};

test('Indian receipts are read day-first, with or without a date label', () => {
  expectDates([
    ['Total Rs 450\n03/10/2026', '2026-10-03'],
    ['GSTIN 33ABCDE1234F1Z5\n05-11-26 14:32', '2026-11-05'],
    ['Bill Dt: 04/09/2026', '2026-09-04'],
    ['Dt.07.08.2026', '2026-08-07'],
  ]);
});

test('common OCR damage and layouts are tolerated', () => {
  expectDates([
    ['DATE : 12 / 11 / 2026', '2026-11-12'],
    ['Date: 1O/11/2026', '2026-11-10'],
    ['Date: 21/1l/2026', '2026-11-21'],
    ['Date:21/11/2026Time:10:22', '2026-11-21'],
    ['21/11/202610:22', '2026-11-21'],
    ['2026-11-21T10:22:00', '2026-11-21'],
    ["21 Nov'26", '2026-11-21'],
    ['Bill Date\n15/11/2026', '2026-11-15'],
  ]);
});

test('manufacturing, expiry and registration dates are never taken as the purchase date', () => {
  expectDates([
    ['MFG Date: 01/02/2025\nEXP Date: 01/02/2027\nBill Date: 15/11/2026', '2026-11-15'],
    ['GSTIN Reg Date 01/07/2017\n18/11/2026 11:05', '2026-11-18'],
    ['MFG Date: 21/02/2025\nExpiry 21/02/2027', null],
    ['Due Date: 30/11/2026\nInvoice Date: 10/11/2026', '2026-11-10'],
  ]);
});

test('a payment screenshot without a year gets the latest matching past date', () => {
  expectDates([
    ['Paid on 2 Dec, 9:41 AM', '2026-12-02'],
    ['28 Dec, 10:15 AM', '2025-12-28'],
  ]);
});

test('an ambiguous date with nothing to show the order is left for the user', () => {
  expectDates([
    ['Shop\n10/11/2026\nTotal 45.00', null],
    ['Total $45.00\n10/11/2026', null],
  ]);
});
