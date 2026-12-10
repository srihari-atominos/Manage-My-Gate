import mongoose from 'mongoose';
import moment from 'moment-timezone';
import Invoice from '../invoice/invoice.model.js';
import Payment from '../payment/payment.model.js';
import Expense from '../expense/expense.model.js';
import ReconciliationException from '../ledger/reconciliation/models/reconciliationException.model.js';
import HttpError from '../../utils/httpError.utils.js';
import { summarizeCollections } from './communityFinance.service.js';

const TZ = 'Asia/Kolkata';
const UNPAID_STATUSES = ['UNPAID', 'PARTIALLY_PAID', 'OVERDUE', 'VERIFICATION_PENDING'];
export const REMINDER_COOLDOWN_HOURS = 24;
export const BULK_REMINDER_LIMIT = 200;

const round = (n) => Math.round((Number(n) || 0) * 100) / 100;
const idStr = (v) => (v?._id || v)?.toString();
const orgMatchOf = (orgId) =>
  mongoose.Types.ObjectId.isValid(orgId) ? { $in: [new mongoose.Types.ObjectId(orgId), String(orgId)] } : orgId;

/** Drop invoices whose balance was carried into a newer invoice, so nobody is counted twice. */
const canonicalOnly = (invoices) => {
  const carried = new Set();
  invoices.forEach((inv) => (inv.carryForwardHistory || []).forEach((h) => h.invoiceId && carried.add(idStr(h.invoiceId))));
  return invoices.filter((inv) => !carried.has(idStr(inv._id)));
};

const unitLabel = (inv) => inv.snapshot?.unitDetails?.unitNumber || '—';

/** Plain-language numbers for the admin's "Today" card. */
export const getToday = async (orgId) => {
  const now = moment.tz(TZ);
  const monthStart = now.clone().startOf('month').toDate();
  const monthEnd = now.clone().endOf('month').toDate();
  const soonEnd = now.clone().add(7, 'days').endOf('day').toDate();
  const orgMatch = orgMatchOf(orgId);

  const [payments, unpaidInvoices, unpaidBills, exceptionCount] = await Promise.all([
    Payment.find({
      orgId: orgMatch,
      isDeleted: { $ne: true },
      $or: [{ paymentDate: { $gte: monthStart, $lte: monthEnd } }, { paymentDate: null, createdAt: { $gte: monthStart, $lte: monthEnd } }],
    })
      .select('status type amount domain referenceType paymentCategory metadata')
      .lean(),
    Invoice.find({ orgId: orgMatch, isDeleted: { $ne: true }, status: { $in: UNPAID_STATUSES } })
      .select('status outstandingAmount dueDate unitId carryForwardHistory')
      .lean(),
    Expense.aggregate([
      { $match: { orgId: orgMatch, lifecycleStatus: { $ne: 'CANCELLED' }, outstandingAmount: { $gt: 0 } } },
      { $group: { _id: null, count: { $sum: 1 }, amount: { $sum: '$outstandingAmount' } } },
    ]),
    ReconciliationException.countDocuments({ orgId, status: { $in: ['OPEN', 'UNDER_REVIEW', 'REVIEWED'] } }),
  ]);

  const collected = summarizeCollections(payments).netCollectionsAfterRefunds;
  const open = canonicalOnly(unpaidInvoices);
  const overdue = open.filter((i) => i.status === 'OVERDUE');
  const dueSoon = open.filter((i) => i.status !== 'OVERDUE' && i.dueDate && i.dueDate >= now.toDate() && i.dueDate <= soonEnd);

  return {
    month: now.format('MMMM YYYY'),
    collectedThisMonth: round(collected),
    overdueHomes: new Set(overdue.map((i) => idStr(i.unitId))).size,
    overdueAmount: round(overdue.reduce((s, i) => s + Number(i.outstandingAmount || 0), 0)),
    dueSoonHomes: new Set(dueSoon.map((i) => idStr(i.unitId))).size,
    dueSoonAmount: round(dueSoon.reduce((s, i) => s + Number(i.outstandingAmount || 0), 0)),
    paymentsToVerify: open.filter((i) => i.status === 'VERIFICATION_PENDING').length,
    unpaidBillsCount: unpaidBills[0]?.count || 0,
    unpaidBillsAmount: round(unpaidBills[0]?.amount || 0),
    unresolvedExceptions: exceptionCount,
  };
};

const monthKeys = (months) => {
  const start = moment.tz(TZ).startOf('month');
  return Array.from({ length: months }, (_, i) => start.clone().subtract(months - 1 - i, 'months').format('YYYY-MM'));
};

const cellStatus = (invoices, now) => {
  if (!invoices.length) return null;
  const owed = invoices.reduce((s, i) => s + Number(i.outstandingAmount || 0), 0);
  const paid = invoices.reduce((s, i) => s + Number(i.paidAmount || 0), 0);
  if (invoices.every((i) => i.status === 'PAID' || Number(i.outstandingAmount || 0) <= 0)) return 'PAID';
  if (invoices.some((i) => i.status === 'VERIFICATION_PENDING')) return 'VERIFYING';
  const late = invoices.some((i) => i.status === 'OVERDUE' || (i.dueDate && i.dueDate < now));
  if (late) return paid > 0 && owed > 0 ? 'PARTIAL_OVERDUE' : 'OVERDUE';
  return paid > 0 ? 'PARTIAL' : 'UNPAID';
};

/** Homes (rows) by months (columns) with a status per cell. */
export const getCollectionGrid = async (orgId, { months = 6 } = {}) => {
  const count = Math.min(Math.max(parseInt(months, 10) || 6, 1), 12);
  const keys = monthKeys(count);
  const invoices = await Invoice.find({
    orgId: orgMatchOf(orgId),
    isDeleted: { $ne: true },
    status: { $ne: 'CANCELLED' },
    billingPeriodString: { $in: keys },
  })
    .select('billingPeriodString status totalAmount paidAmount outstandingAmount dueDate unitId targetUserId snapshot.unitDetails.unitNumber paymentLink')
    .lean();

  const now = new Date();
  const byUnit = new Map();
  invoices.forEach((inv) => {
    const key = idStr(inv.unitId);
    if (!byUnit.has(key)) byUnit.set(key, { unitId: key, unit: unitLabel(inv), cells: new Map() });
    const row = byUnit.get(key);
    const list = row.cells.get(inv.billingPeriodString) || [];
    list.push(inv);
    row.cells.set(inv.billingPeriodString, list);
  });

  const rows = [...byUnit.values()]
    .map((row) => {
      const cells = keys.map((month) => {
        const list = row.cells.get(month) || [];
        const status = cellStatus(list, now);
        return {
          month,
          status,
          invoiceId: list[0] ? idStr(list[0]._id) : null,
          total: round(list.reduce((s, i) => s + Number(i.totalAmount || 0), 0)),
          paid: round(list.reduce((s, i) => s + Number(i.paidAmount || 0), 0)),
          outstanding: round(list.reduce((s, i) => s + Number(i.outstandingAmount || 0), 0)),
        };
      });
      const owing = cells.reduce((s, c) => s + c.outstanding, 0);
      return { unitId: row.unitId, unit: row.unit, cells, totalOutstanding: round(owing) };
    })
    .sort((a, b) => String(a.unit).localeCompare(String(b.unit), undefined, { numeric: true }));

  const totals = { paid: 0, partial: 0, overdue: 0, unpaid: 0, verifying: 0 };
  rows.forEach((r) =>
    r.cells.forEach((c) => {
      if (c.status === 'PAID') totals.paid += 1;
      else if (c.status === 'PARTIAL' || c.status === 'PARTIAL_OVERDUE') totals.partial += 1;
      else if (c.status === 'OVERDUE') totals.overdue += 1;
      else if (c.status === 'UNPAID') totals.unpaid += 1;
      else if (c.status === 'VERIFYING') totals.verifying += 1;
    })
  );
  return { months: keys, rows, totals };
};

/** Overdue homes with a ready-made message. Used by the list and by "Remind all". */
export const getOverdueHomes = async (orgId, { limit = BULK_REMINDER_LIMIT } = {}) => {
  const invoices = await Invoice.find({
    orgId: orgMatchOf(orgId),
    isDeleted: { $ne: true },
    status: 'OVERDUE',
  })
    .select('invoiceNumber outstandingAmount dueDate unitId targetUserId billingPeriodString paymentLink lastReminderSentAt reminderCount carryForwardHistory snapshot.unitDetails.unitNumber')
    .sort({ dueDate: 1 })
    .limit(Math.min(Number(limit) || BULK_REMINDER_LIMIT, 1000))
    .lean();

  return canonicalOnly(invoices).map((inv) => {
    const amount = round(inv.outstandingAmount);
    const label = unitLabel(inv);
    const link = inv.paymentLink ? ` Pay here: ${inv.paymentLink}` : '';
    return {
      invoiceId: idStr(inv._id),
      invoiceNumber: inv.invoiceNumber,
      unit: label,
      period: inv.billingPeriodString,
      amount,
      dueDate: inv.dueDate,
      daysLate: inv.dueDate ? Math.max(0, moment.tz(TZ).diff(moment.tz(inv.dueDate, TZ), 'days')) : 0,
      lastReminderSentAt: inv.lastReminderSentAt || null,
      reminderCount: inv.reminderCount || 0,
      paymentLink: inv.paymentLink || null,
      message: `Hello, this is a reminder that maintenance of ₹${amount.toLocaleString('en-IN')} for Unit ${label} (${inv.billingPeriodString}) is overdue.${link} Please ignore if already paid. Thank you.`,
    };
  });
};

/** Send the existing reminder to every overdue home, skipping homes reminded recently. */
export const remindAllOverdue = async (orgId, adminUserId, sendReminder) => {
  if (typeof sendReminder !== 'function') throw new HttpError(500, 'Reminder sender is not available.');
  const homes = await getOverdueHomes(orgId);
  const cutoff = Date.now() - REMINDER_COOLDOWN_HOURS * 3600 * 1000;
  const result = { total: homes.length, sent: 0, skippedRecent: 0, failed: 0, failures: [] };
  for (const home of homes) {
    if (home.lastReminderSentAt && new Date(home.lastReminderSentAt).getTime() > cutoff) {
      result.skippedRecent += 1;
      continue;
    }
    try {
      await sendReminder(home.invoiceId, adminUserId, orgId);
      result.sent += 1;
    } catch (err) {
      result.failed += 1;
      if (result.failures.length < 10) result.failures.push({ unit: home.unit, reason: err.message });
    }
  }
  return result;
};
