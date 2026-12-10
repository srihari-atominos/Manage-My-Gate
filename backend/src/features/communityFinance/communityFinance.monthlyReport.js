import cron from 'node-cron';
import moment from 'moment-timezone';
import { v4 as uuidv4 } from 'uuid';
import logger, { loggerStorage } from '../../utils/logger.utils.js';
import Organization from '../organization/organization.model.js';
import { sendEmail, getEmailLogoHtml } from '../../utils/email.utils.js';
import service from './communityFinance.service.js';
import { getOverdueHomes } from './communityFinance.insights.js';
import MonthlyReportLog from './monthlyReportLog.model.js';
import { getSettings, resolveRecipients } from './monthlyReportSettings.service.js';

const TZ = 'Asia/Kolkata';
const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The month before `now`, in IST, as { key:'YYYY-MM', label, startDate, endDate }. */
export const previousMonth = (now = new Date()) => {
  const m = moment.tz(now, TZ).startOf('month').subtract(1, 'month');
  return {
    key: m.format('YYYY-MM'),
    label: m.format('MMMM YYYY'),
    startDate: m.format('YYYY-MM-DD'),
    endDate: m.clone().endOf('month').format('YYYY-MM-DD'),
  };
};

/** The few numbers the committee reads first. */
export const buildMonthlySummary = async (orgId, period) => {
  const dashboard = await service.getDashboard(orgId, { startDate: period.startDate, endDate: period.endDate, timezone: TZ });
  const o = dashboard?.overview || {};
  const overdue = await getOverdueHomes(orgId, { limit: 1000 });
  const topDefaulters = [...overdue].sort((a, b) => b.amount - a.amount).slice(0, 5);
  return {
    collected: o.netCollectionsAfterRefunds ?? o.grossSuccessfulCollections ?? 0,
    expenses: o.totalExpensesIncurred ?? 0,
    balance: o.netSurplusOrDeficit ?? 0,
    outstandingDues: o.outstandingDues ?? 0,
    overdueHomes: overdue.length,
    overdueAmount: overdue.reduce((s, h) => s + h.amount, 0),
    topDefaulters,
    allOverdue: [...overdue].sort((a, b) => b.amount - a.amount),
  };
};

export const renderMonthlyEmail = (communityName, period, s, include = { summary: true, topDefaulters: true }, attachmentNames = []) => {
  const row = (label, value, color = '#0f172a') =>
    `<tr><td style="padding:8px 0;color:#475569;font-size:14px">${label}</td><td style="padding:8px 0;text-align:right;font-weight:700;font-size:15px;color:${color}">${value}</td></tr>`;
  const defaulters = s.topDefaulters.length
    ? s.topDefaulters
        .map((h) => `<tr><td style="padding:6px 0;font-size:13px;color:#334155">Unit ${esc(h.unit)}</td><td style="padding:6px 0;text-align:right;font-size:13px;color:#b91c1c">${inr(h.amount)} · ${h.daysLate}d late</td></tr>`)
        .join('')
    : '<tr><td style="padding:6px 0;font-size:13px;color:#15803d">No overdue homes. Everyone is up to date.</td></tr>';
  const summaryBlock = include.summary === false ? '' : `<table style="width:100%;border-collapse:collapse;border-top:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0">
${row('Collected', inr(s.collected), '#15803d')}
${row('Spent', inr(s.expenses))}
${row(s.balance >= 0 ? 'Left over this month' : 'Shortfall this month', inr(Math.abs(s.balance)), s.balance >= 0 ? '#15803d' : '#b91c1c')}
${row('Still to collect from residents', inr(s.outstandingDues), s.outstandingDues > 0 ? '#b45309' : '#15803d')}
</table>`;
  const defaultersBlock = include.topDefaulters === false ? '' : `<h3 style="margin:22px 0 6px;font-size:15px">Homes that owe the most (${s.overdueHomes} overdue, ${inr(s.overdueAmount)})</h3>
<table style="width:100%;border-collapse:collapse">${defaulters}</table>`;
  const attached = attachmentNames.length ? ` Attached: ${attachmentNames.map(esc).join(', ')}.` : '';
  return `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f172a">
${getEmailLogoHtml()}
<h2 style="margin:0 0 4px;font-size:20px">${esc(communityName)} · ${esc(period.label)}</h2>
<p style="margin:0 0 18px;color:#64748b;font-size:13px">Monthly finance report.${attached}</p>
${summaryBlock}
${defaultersBlock}
<p style="margin:22px 0 0;color:#94a3b8;font-size:11px">Sent automatically on the 1st of every month. Dues figures are as of today.</p>
</div>`;
};

/** Builds and emails last month's report to the community admins. Safe to call twice: the second call does nothing. */
/**
 * `previewTo`: send last month's report to this one address only. It does not use up the month's
 * once-only guard, so an admin can check the result without emailing the whole committee.
 */
export const sendMonthlyReport = async (orgId, now = new Date(), { previewTo = null, mailer = sendEmail } = {}) => {
  const period = previousMonth(now);
  const org = await Organization.findById(orgId).select('name').lean();
  if (!org?.name) return { status: 'SKIPPED', reason: 'organization_not_found' };

  const settings = await getSettings(orgId);
  if (!settings.enabled && !previewTo) return { status: 'SKIPPED', reason: 'disabled', month: period.key };

  let claim = null;
  if (!previewTo) {
    try {
      claim = await MonthlyReportLog.create({ orgId, month: period.key });
    } catch (err) {
      if (err?.code === 11000) return { status: 'SKIPPED', reason: 'already_sent', month: period.key };
      throw err;
    }
  }

  try {
    const emails = previewTo ? [previewTo] : await resolveRecipients(orgId, settings);
    if (!emails.length) {
      if (claim) await MonthlyReportLog.deleteOne({ _id: claim._id }); // nothing sent: let a later run try again
      return { status: 'SKIPPED', reason: 'no_recipients', month: period.key };
    }

    const summary = await buildMonthlySummary(orgId, period);
    const duesSection = settings.include.outstandingDues
      ? { rows: summary.allOverdue.map((h) => ({ unit: h.unit, period: h.period, daysLate: h.daysLate, amount: h.amount })), total: summary.overdueAmount }
      : null;
    const query = { type: 'all', domain: 'ALL', status: 'ALL', startDate: period.startDate, endDate: period.endDate, timezone: TZ };
    const meta = { communityName: org.name, generatedBy: 'Automatic monthly report', duesSection };
    const files = [];
    for (const format of settings.formats) {
      const out = await service.generateExport(orgId, { ...query, format }, meta);
      files.push({ filename: out.fileName, content: out.buffer, contentType: out.contentType });
    }

    const html = renderMonthlyEmail(org.name, period, summary, settings.include, files.map((f) => f.filename));
    let delivered = 0;
    for (const to of emails) {
      const ok = await mailer(orgId, to, `${org.name}: finance report for ${period.label}`, html, { fromName: org.name, attachments: files });
      if (ok) delivered += 1;
    }
    if (!delivered) throw new Error('Email could not be delivered (check the SMTP settings).');

    if (claim) await MonthlyReportLog.updateOne({ _id: claim._id }, { $set: { status: 'SENT', sentAt: new Date(), recipients: delivered } });
    return { status: previewTo ? 'PREVIEW_SENT' : 'SENT', month: period.key, recipients: delivered };
  } catch (err) {
    // Free the claim so the next run (or an admin re-run) can retry instead of silently skipping the month.
    if (claim) await MonthlyReportLog.deleteOne({ _id: claim._id }).catch(() => {});
    throw err;
  }
};

export const runMonthlyReports = async (now = new Date()) => {
  const orgs = await Organization.find({ status: 'Active' }).select('_id name').lean();
  const result = { sent: 0, skipped: 0, failed: 0 };
  for (const org of orgs) {
    try {
      const r = await sendMonthlyReport(org._id, now);
      if (r.status === 'SENT') result.sent += 1;
      else result.skipped += 1;
    } catch (err) {
      result.failed += 1;
      logger.error('Monthly finance report failed', { orgId: String(org._id), error: err.message });
    }
  }
  logger.info('Monthly finance report run finished', result);
  return result;
};

class MonthlyReportCron {
  init() {
    // 03:30 UTC on the 1st = 09:00 IST.
    cron.schedule('30 3 1 * *', async () => {
      await loggerStorage.run(`cron-monthly-finance-${uuidv4()}`, async () => {
        try {
          await runMonthlyReports();
        } catch (error) {
          logger.error('Monthly finance report cron failed', { error: error.message });
        }
      });
    });
    logger.info('Monthly finance report cron scheduled (1st of month, 03:30 UTC).');
  }
}

export default new MonthlyReportCron();
