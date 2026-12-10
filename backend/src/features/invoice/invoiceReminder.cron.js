import cron from 'node-cron';
import { v4 as uuidv4 } from 'uuid';
import logger, { loggerStorage } from '../../utils/logger.utils.js';
import Invoice from './invoice.model.js';
import { enqueueInvoiceEmail } from './invoice.email.js';
import notificationService from '../notification/notification.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;
export const REMINDER_DAYS_BEFORE_DUE = 3;
// Only invoices that became overdue recently: the first run must not email years of old dues.
export const OVERDUE_LOOKBACK_DAYS = 7;
const BATCH_LIMIT = 1000;

/**
 * Finds invoices needing a due-soon reminder or an overdue notice and queues one email each.
 * Idempotent: sendInvoiceEmail claims emailLog.<kind>SentAt, so reruns never double-send.
 */
export async function markOverdueInvoices(now = new Date()) {
  // Status is only recomputed on save, so unpaid invoices never age into OVERDUE on their own.
  const result = await Invoice.updateMany(
    { status: { $in: ['UNPAID', 'PARTIALLY_PAID'] }, dueDate: { $lt: now }, isDeleted: { $ne: true } },
    {
      $set: { status: 'OVERDUE' },
      $push: {
        auditHistory: {
          action: 'INVOICE_MARKED_OVERDUE',
          details: 'Invoice passed its due date without full payment.',
          date: now,
          userRole: 'SYSTEM',
          source: 'SCHEDULER',
        },
      },
    }
  );
  return result.modifiedCount ?? 0;
}

/** Phone notification next to the email. dedupKey makes reruns (and failed emails) never double-notify. */
async function pushInvoiceReminder(kind, inv) {
  if (!inv?.targetUserId) return;
  const amount = Number(inv.totalDue || 0).toLocaleString('en-IN');
  const due = inv.dueDate ? new Date(inv.dueDate).toLocaleDateString('en-IN') : '';
  const overdue = kind === 'overdue';
  try {
    await notificationService.createNotification({
      recipientId: inv.targetUserId,
      orgId: inv.communityId || inv.orgId || null,
      senderId: null,
      title: overdue ? 'Payment Overdue' : 'Bill Due Soon',
      body: overdue
        ? `Invoice ${inv.invoiceNumber || ''} of \u20B9${amount} was due on ${due}. Please pay to avoid late charges.`
        : `Invoice ${inv.invoiceNumber || ''} of \u20B9${amount} is due on ${due}.`,
      actionUrl: `/(resident)/billing/invoice/${inv._id}`,
      type: overdue ? 'WARNING' : 'INFO',
      dedupKey: `invoice-${kind}:${inv._id}`,
      metadata: { type: 'BILLING', entityId: String(inv._id), invoiceId: String(inv._id), invoiceNumber: inv.invoiceNumber },
    });
  } catch (err) {
    logger.warn('Invoice reminder push failed', { invoiceId: String(inv._id), error: err.message });
  }
}

export async function runInvoiceReminders(now = new Date()) {
  const markedOverdue = await markOverdueInvoices(now);
  const dueSoon = await Invoice.find({
    status: { $in: ['UNPAID', 'PARTIALLY_PAID'] },
    dueDate: { $gt: now, $lte: new Date(now.getTime() + REMINDER_DAYS_BEFORE_DUE * DAY_MS) },
    'emailLog.reminderSentAt': null,
  })
    .select('_id targetUserId communityId orgId invoiceNumber totalDue dueDate')
    .limit(BATCH_LIMIT)
    .lean();

  const overdue = await Invoice.find({
    status: { $in: ['UNPAID', 'PARTIALLY_PAID', 'OVERDUE'] },
    dueDate: { $lt: now, $gte: new Date(now.getTime() - OVERDUE_LOOKBACK_DAYS * DAY_MS) },
    'emailLog.overdueSentAt': null,
  })
    .select('_id targetUserId communityId orgId invoiceNumber totalDue dueDate')
    .limit(BATCH_LIMIT)
    .lean();

  await Promise.allSettled([
    ...dueSoon.map((inv) => pushInvoiceReminder('reminder', inv)),
    ...overdue.map((inv) => pushInvoiceReminder('overdue', inv)),
  ]);
  dueSoon.forEach((inv) => enqueueInvoiceEmail('reminder', inv._id));
  overdue.forEach((inv) => enqueueInvoiceEmail('overdue', inv._id));
  logger.info('Invoice reminder run queued emails', { reminders: dueSoon.length, overdue: overdue.length, markedOverdue });
  return { reminders: dueSoon.length, overdue: overdue.length, markedOverdue };
}

class InvoiceReminderCron {
  init() {
    // 03:30 UTC = 09:00 IST — morning delivery for the primary market.
    cron.schedule('30 3 * * *', async () => {
      await loggerStorage.run(`cron-invoice-reminders-${uuidv4()}`, async () => {
        try {
          await runInvoiceReminders();
        } catch (error) {
          logger.error('Invoice reminder cron failed', { error: error.message });
        }
      });
    });
    logger.info('Invoice reminder email cron scheduled (daily 03:30 UTC).');
  }
}

export default new InvoiceReminderCron();
