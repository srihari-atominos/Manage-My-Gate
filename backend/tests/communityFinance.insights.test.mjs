import test from 'node:test';
import assert from 'node:assert/strict';
import moment from 'moment-timezone';
import Invoice from '../src/features/invoice/invoice.model.js';
import Payment from '../src/features/payment/payment.model.js';
import Expense from '../src/features/expense/expense.model.js';
import ReconciliationException from '../src/features/ledger/reconciliation/models/reconciliationException.model.js';
import { getToday, getCollectionGrid, getOverdueHomes, remindAllOverdue } from '../src/features/communityFinance/communityFinance.insights.js';

const stub = (obj, name, fn) => {
  const orig = obj[name];
  obj[name] = fn;
  return () => { obj[name] = orig; };
};
// Mongoose-style chain: .select().sort().limit().lean() -> rows
const chain = (rows) => {
  const c = { select: () => c, sort: () => c, limit: () => c, lean: async () => rows };
  return c;
};
const ORG = '507f1f77bcf86cd799439011';
const day = (n) => moment.tz('Asia/Kolkata').add(n, 'days').toDate();
const inv = (o) => ({ _id: o._id, unitId: o.unitId, status: 'UNPAID', outstandingAmount: 0, paidAmount: 0, totalAmount: 0, snapshot: { unitDetails: { unitNumber: o.unit } }, ...o });

test('Today card counts overdue homes once and skips carried-forward source invoices', async () => {
  const restore = [
    stub(Payment, 'find', () => chain([{ status: 'success', type: 'Payment', amount: 5000, domain: 'INVOICE', referenceType: 'Invoice' }])),
    stub(Invoice, 'find', () => chain([
      inv({ _id: 'a', unitId: 'u1', unit: 'A-101', status: 'OVERDUE', outstandingAmount: 2000, dueDate: day(-3), carryForwardHistory: [{ invoiceId: 'old' }] }),
      inv({ _id: 'old', unitId: 'u1', unit: 'A-101', status: 'OVERDUE', outstandingAmount: 1000, dueDate: day(-40) }),
      inv({ _id: 'b', unitId: 'u2', unit: 'A-102', status: 'UNPAID', outstandingAmount: 1500, dueDate: day(3) }),
      inv({ _id: 'c', unitId: 'u3', unit: 'A-103', status: 'VERIFICATION_PENDING', outstandingAmount: 800, dueDate: day(20) }),
    ])),
    stub(Expense, 'aggregate', async () => [{ count: 2, amount: 7000 }]),
    stub(ReconciliationException, 'countDocuments', async () => 4),
  ];
  try {
    const t = await getToday(ORG);
    assert.equal(t.collectedThisMonth, 5000);
    assert.equal(t.overdueHomes, 1);
    assert.equal(t.overdueAmount, 2000);
    assert.equal(t.dueSoonHomes, 1);
    assert.equal(t.dueSoonAmount, 1500);
    assert.equal(t.paymentsToVerify, 1);
    assert.equal(t.unpaidBillsCount, 2);
    assert.equal(t.unpaidBillsAmount, 7000);
    assert.equal(t.unresolvedExceptions, 4);
  } finally { restore.forEach((r) => r()); }
});

test('Collection grid gives one row per home and a status per month', async () => {
  const thisMonth = moment.tz('Asia/Kolkata').format('YYYY-MM');
  const lastMonth = moment.tz('Asia/Kolkata').subtract(1, 'month').format('YYYY-MM');
  const restore = stub(Invoice, 'find', () => chain([
    inv({ _id: '1', unitId: 'u1', unit: 'A-101', billingPeriodString: lastMonth, status: 'PAID', totalAmount: 1000, paidAmount: 1000, outstandingAmount: 0, dueDate: day(-20) }),
    inv({ _id: '2', unitId: 'u1', unit: 'A-101', billingPeriodString: thisMonth, status: 'PARTIALLY_PAID', totalAmount: 1000, paidAmount: 400, outstandingAmount: 600, dueDate: day(5) }),
    inv({ _id: '3', unitId: 'u2', unit: 'A-102', billingPeriodString: thisMonth, status: 'OVERDUE', totalAmount: 1000, paidAmount: 0, outstandingAmount: 1000, dueDate: day(-2) }),
  ]));
  try {
    const g = await getCollectionGrid(ORG, { months: 3 });
    assert.equal(g.months.length, 3);
    assert.equal(g.rows.length, 2);
    const a = g.rows.find((r) => r.unit === 'A-101');
    assert.equal(a.cells.at(-2).status, 'PAID');
    assert.equal(a.cells.at(-1).status, 'PARTIAL');
    assert.equal(a.cells[0].status, null);
    assert.equal(g.rows.find((r) => r.unit === 'A-102').cells.at(-1).status, 'OVERDUE');
    assert.deepEqual({ paid: g.totals.paid, partial: g.totals.partial, overdue: g.totals.overdue }, { paid: 1, partial: 1, overdue: 1 });
  } finally { restore(); }
});

test('Overdue list builds a ready-to-send message with amount and pay link', async () => {
  const restore = stub(Invoice, 'find', () => chain([
    inv({ _id: 'x', unitId: 'u1', unit: 'B-7', status: 'OVERDUE', outstandingAmount: 2500, billingPeriodString: '2026-11', dueDate: day(-9), paymentLink: 'https://pay.example/abc' }),
  ]));
  try {
    const [h] = await getOverdueHomes(ORG);
    assert.equal(h.unit, 'B-7');
    assert.ok(h.daysLate >= 8);
    assert.match(h.message, /₹2,500/);
    assert.match(h.message, /B-7/);
    assert.match(h.message, /https:\/\/pay\.example\/abc/);
  } finally { restore(); }
});

test('Remind all overdue skips recently reminded homes and keeps going after a failure', async () => {
  const restore = stub(Invoice, 'find', () => chain([
    inv({ _id: 'r1', unitId: 'u1', unit: '1', status: 'OVERDUE', outstandingAmount: 100, dueDate: day(-5) }),
    inv({ _id: 'r2', unitId: 'u2', unit: '2', status: 'OVERDUE', outstandingAmount: 100, dueDate: day(-5), lastReminderSentAt: new Date() }),
    inv({ _id: 'r3', unitId: 'u3', unit: '3', status: 'OVERDUE', outstandingAmount: 100, dueDate: day(-5) }),
    inv({ _id: 'r4', unitId: 'u4', unit: '4', status: 'OVERDUE', outstandingAmount: 100, dueDate: day(-5) }),
  ]));
  const sentTo = [];
  try {
    const r = await remindAllOverdue(ORG, 'admin1', async (id) => {
      if (id === 'r3') throw new Error('No resident user assigned to this invoice');
      sentTo.push(id);
    });
    assert.deepEqual(sentTo, ['r1', 'r4']);
    assert.deepEqual({ total: r.total, sent: r.sent, skippedRecent: r.skippedRecent, failed: r.failed }, { total: 4, sent: 2, skippedRecent: 1, failed: 1 });
    assert.equal(r.failures[0].unit, '3');
  } finally { restore(); }
});

import Settings from '../src/features/communityFinance/monthlyReportSettings.model.js';
import MonthlyReportLog from '../src/features/communityFinance/monthlyReportLog.model.js';
import Organization from '../src/features/organization/organization.model.js';
import { previousMonth, renderMonthlyEmail, sendMonthlyReport } from '../src/features/communityFinance/communityFinance.monthlyReport.js';

test('Monthly report covers the previous calendar month in IST', () => {
  const p = previousMonth(new Date('2026-12-01T04:00:00Z'));
  assert.deepEqual({ key: p.key, start: p.startDate, end: p.endDate, label: p.label }, { key: '2026-11', start: '2026-11-01', end: '2026-11-30', label: 'November 2026' });
  // 00:30 IST on 1 Jan is still 31 Dec in UTC, and must report December.
  assert.equal(previousMonth(new Date('2025-12-31T19:00:00Z')).key, '2025-12');
  assert.equal(previousMonth(new Date('2026-03-01T04:00:00Z')).endDate, '2026-02-28');
});

test('Monthly email shows the numbers and escapes community names', () => {
  const html = renderMonthlyEmail('Sunrise <Villas>', { label: 'November 2026' }, {
    collected: 42000, expenses: 30000, balance: 12000, outstandingDues: 9000, overdueHomes: 1, overdueAmount: 9000,
    topDefaulters: [{ unit: 'A-1', amount: 9000, daysLate: 12 }],
  });
  assert.match(html, /Sunrise &lt;Villas&gt;/);
  assert.match(html, /₹42,000/);
  assert.match(html, /Left over this month/);
  assert.match(html, /Unit A-1/);
  assert.doesNotMatch(html, /<Villas>/);
});

test('Monthly report is not sent twice for the same month', async () => {
  const restore = [
    stub(Organization, 'findById', () => ({ select: () => ({ lean: async () => ({ name: 'Sunrise' }) }) })),
    stub(Settings, 'findOne', () => ({ lean: async () => null })),
    stub(MonthlyReportLog, 'create', async () => { const e = new Error('dup'); e.code = 11000; throw e; }),
  ];
  try {
    const r = await sendMonthlyReport(ORG, new Date('2026-12-01T04:00:00Z'));
    assert.deepEqual({ status: r.status, reason: r.reason, month: r.month }, { status: 'SKIPPED', reason: 'already_sent', month: '2026-11' });
  } finally { restore.forEach((x) => x()); }
});

import { validateTransactionFilters } from '../src/features/communityFinance/communityFinance.service.js';

test('Amount filters accept numbers and reject negatives or text', () => {
  assert.doesNotThrow(() => validateTransactionFilters({ minAmount: '5000', maxAmount: 20000 }));
  assert.throws(() => validateTransactionFilters({ minAmount: '-1' }), /minAmount/);
  assert.throws(() => validateTransactionFilters({ maxAmount: 'lots' }), /maxAmount/);
});

import orgMembershipService from '../src/features/orgMembership/orgMembership.services.js';
import service from '../src/features/communityFinance/communityFinance.service.js';
import { saveSettings, getSettings, resolveRecipients } from '../src/features/communityFinance/monthlyReportSettings.service.js';
import { reportToXlsxBuffer, reportToPdfBuffer, buildExportReport } from '../src/features/communityFinance/communityFinance.export.js';
import ExcelJS from 'exceljs';

const ADMINS = [
  { userId: 'a1', name: 'Asha', email: 'Asha@x.com' },
  { userId: 'a2', name: 'Ravi', email: 'ravi@x.com' },
];

test('Settings default to all admins, PDF only; a selection narrows the recipients', async () => {
  const restore = [
    stub(Settings, 'findOne', () => ({ lean: async () => null })),
    stub(orgMembershipService, 'getCommunityAdmins', async () => ADMINS),
  ];
  try {
    const s = await getSettings(ORG);
    assert.deepEqual({ mode: s.recipientMode, formats: s.formats }, { mode: 'ALL_ADMINS', formats: ['pdf'] });
    assert.deepEqual((await resolveRecipients(ORG, s)).sort(), ['asha@x.com', 'ravi@x.com']);
    const only = { ...s, recipientMode: 'SELECTED', recipientUserIds: ['a2'], extraEmails: ['treasurer@x.com'] };
    assert.deepEqual((await resolveRecipients(ORG, only)).sort(), ['ravi@x.com', 'treasurer@x.com']);
  } finally { restore.forEach((r) => r()); }
});

test('Settings reject strangers, bad emails, empty formats and an empty selection', async () => {
  const restore = [
    stub(Settings, 'findOne', () => ({ lean: async () => null })),
    stub(orgMembershipService, 'getCommunityAdmins', async () => ADMINS),
  ];
  try {
    await assert.rejects(saveSettings(ORG, { recipientMode: 'SELECTED', recipientUserIds: ['someone-else'] }), /community admins/);
    await assert.rejects(saveSettings(ORG, { extraEmails: ['not an email'] }), /valid email/);
    await assert.rejects(saveSettings(ORG, { formats: [] }), /at least one/);
    await assert.rejects(saveSettings(ORG, { formats: ['docx'] }), /at least one/);
    await assert.rejects(saveSettings(ORG, { recipientMode: 'SELECTED', recipientUserIds: [], extraEmails: [] }), /at least one person/);
    await assert.rejects(saveSettings(ORG, { extraEmails: Array.from({ length: 21 }, (_, i) => `p${i}@x.com`) }), /at most 20/);
  } finally { restore.forEach((r) => r()); }
});

test('Report sends the chosen formats to the chosen people, and a preview goes to one address without using the monthly guard', async () => {
  const sent = [];
  const created = [];
  const mailer = async (_o, to, _s, html, opts) => { sent.push({ to, html, files: opts.attachments.map((a) => a.filename) }); return true; };
  const restore = [
    stub(Organization, 'findById', () => ({ select: () => ({ lean: async () => ({ name: 'Sunrise' }) }) })),
    stub(Settings, 'findOne', () => ({ lean: async () => ({ enabled: true, recipientMode: 'SELECTED', recipientUserIds: ['a2'], extraEmails: [], formats: ['pdf', 'xlsx'], include: { summary: true, topDefaulters: false, outstandingDues: true } }) })),
    stub(orgMembershipService, 'getCommunityAdmins', async () => ADMINS),
    stub(MonthlyReportLog, 'create', async (d) => { created.push(d); return { _id: 'claim' }; }),
    stub(MonthlyReportLog, 'updateOne', async () => ({})),
    stub(Invoice, 'find', () => chain([inv({ _id: 'x', unitId: 'u1', unit: 'B-7', status: 'OVERDUE', outstandingAmount: 2500, billingPeriodString: '2026-11', dueDate: day(-9) })])),
    stub(service, 'getDashboard', async () => ({ overview: { netCollectionsAfterRefunds: 1000, totalExpensesIncurred: 400, netSurplusOrDeficit: 600, outstandingDues: 2500 } })),
    stub(service, 'generateExport', async (_o, q) => ({ fileName: `r.${q.format}`, buffer: Buffer.from('x'), contentType: 'x/y' })),
  ];
  try {
    const r = await sendMonthlyReport(ORG, new Date('2026-12-01T04:00:00Z'), { mailer });
    assert.equal(r.status, 'SENT');
    assert.deepEqual(sent.map((m) => m.to), ['ravi@x.com']);
    assert.deepEqual(sent[0].files, ['r.pdf', 'r.xlsx']);
    assert.doesNotMatch(sent[0].html, /Homes that owe the most/);
    assert.match(sent[0].html, /₹1,000/);
    assert.equal(created.length, 1);

    sent.length = 0;
    const p = await sendMonthlyReport(ORG, new Date('2026-12-01T04:00:00Z'), { previewTo: 'me@x.com', mailer });
    assert.equal(p.status, 'PREVIEW_SENT');
    assert.deepEqual(sent.map((m) => m.to), ['me@x.com']);
    assert.equal(created.length, 1, 'preview must not use the once-a-month guard');
  } finally { restore.forEach((x) => x()); }
});

test('Outstanding dues appear in both the PDF and the Excel when requested', async () => {
  const report = buildExportReport([], { startDate: '2026-11-01', endDate: '2026-11-30' }, { communityName: 'Sunrise' });
  report.duesSection = { rows: [{ unit: 'B-7', period: '2026-11', daysLate: 9, amount: 2500 }], total: 2500 };
  const xlsx = await reportToXlsxBuffer(report);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(xlsx);
  const sheet = wb.getWorksheet('Outstanding Dues');
  assert.ok(sheet, 'Outstanding Dues sheet exists');
  assert.equal(sheet.getRow(2).getCell(1).value, 'B-7');
  assert.equal(sheet.getRow(3).getCell(4).value, 2500);
  const pdf = await reportToPdfBuffer(report);
  assert.equal(pdf.subarray(0, 4).toString(), '%PDF');
  delete report.duesSection;
  assert.equal((await new ExcelJS.Workbook().xlsx.load(await reportToXlsxBuffer(report))).getWorksheet('Outstanding Dues'), undefined);
});
