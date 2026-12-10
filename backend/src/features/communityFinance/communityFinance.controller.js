import service from './communityFinance.service.js';
import Organization from '../organization/organization.model.js';
import HttpError from '../../utils/httpError.utils.js';
import invoiceService from '../invoice/invoice.services.js';
import { sendMonthlyReport } from './communityFinance.monthlyReport.js';
import { getSettings, saveSettings, listAdminCandidates } from './monthlyReportSettings.service.js';
import { getToday, getCollectionGrid, getOverdueHomes, remindAllOverdue } from './communityFinance.insights.js';

class Controller {
  constructor() {
    this.dashboard = this.dashboard.bind(this);
    this.collections = this.collections.bind(this);
    this.outstanding = this.outstanding.bind(this);
    this.expenses = this.expenses.bind(this);
    this.receipts = this.receipts.bind(this);
    this.exceptions = this.exceptions.bind(this);
    this.transactions = this.transactions.bind(this);
    this.exportReport = this.exportReport.bind(this);
    this.today = this.today.bind(this);
    this.sendMonthlyReportNow = this.sendMonthlyReportNow.bind(this);
    this.monthlyReportSettings = this.monthlyReportSettings.bind(this);
    this.saveMonthlyReportSettings = this.saveMonthlyReportSettings.bind(this);
    this.collectionGrid = this.collectionGrid.bind(this);
    this.overdueHomes = this.overdueHomes.bind(this);
    this.remindOverdue = this.remindOverdue.bind(this);
  }

  async today(req, res, next) {
    try { res.status(200).json({ success: true, data: await getToday(req.tenant.orgId) }); } catch (error) { next(error); }
  }
  async sendMonthlyReportNow(req, res, next) {
    try {
      const email = req.user?.email;
      if (!email) throw new HttpError(400, 'Your account has no email address to send the preview to.');
      res.status(200).json({ success: true, data: await sendMonthlyReport(req.tenant.orgId, new Date(), { previewTo: email }) });
    } catch (error) { next(error); }
  }
  async monthlyReportSettings(req, res, next) {
    try {
      const [settings, admins] = await Promise.all([getSettings(req.tenant.orgId), listAdminCandidates(req.tenant.orgId)]);
      res.status(200).json({ success: true, data: { settings, admins } });
    } catch (error) { next(error); }
  }
  async saveMonthlyReportSettings(req, res, next) {
    try {
      const settings = await saveSettings(req.tenant.orgId, req.body, req.user?._id || req.user?.id);
      res.status(200).json({ success: true, data: { settings } });
    } catch (error) { next(error); }
  }
  async collectionGrid(req, res, next) {
    try { res.status(200).json({ success: true, data: await getCollectionGrid(req.tenant.orgId, req.query) }); } catch (error) { next(error); }
  }
  async overdueHomes(req, res, next) {
    try { res.status(200).json({ success: true, data: await getOverdueHomes(req.tenant.orgId) }); } catch (error) { next(error); }
  }
  async remindOverdue(req, res, next) {
    try {
      const data = await remindAllOverdue(req.tenant.orgId, req.user?._id || req.user?.id, (id, admin, org) => invoiceService.sendInvoiceReminder(id, admin, org));
      res.status(200).json({ success: true, data });
    } catch (error) { next(error); }
  }

  async dashboard(req, res, next) {
    try { res.status(200).json({ success: true, data: await service.getDashboard(req.tenant.orgId, req.query) }); } catch (error) { next(error); }
  }
  async section(name, req, res, next) {
    try { const data = await service.getDashboard(req.tenant.orgId, req.query); res.status(200).json({ success: true, data: data[name] }); } catch (error) { next(error); }
  }
  collections(req, res, next) { return this.section('collections', req, res, next); }
  outstanding(req, res, next) { return this.section('outstanding', req, res, next); }
  expenses(req, res, next) { return this.section('expenses', req, res, next); }
  receipts(req, res, next) { return this.section('receipts', req, res, next); }
  exceptions(req, res, next) { return this.section('exceptions', req, res, next); }
  async transactions(req, res, next) {
    try {
      const data = await service.getTransactions(req.tenant.orgId, req.query);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async exportReport(req, res, next) {
    try {
      const orgId = req.tenant.orgId;
      const format = req.body?.format || req.query?.format || 'xlsx';
      const filters = {
        status: 'ALL',
        ...req.query,
        ...(req.body?.filters || {}),
        format,
      };
      if (req.body?.format) filters.format = req.body.format;
      ['startDate', 'endDate', 'type', 'domain', 'status', 'search', 'timezone', 'period', 'includeLiabilities'].forEach((k) => {
        if (req.body?.[k] !== undefined) filters[k] = req.body[k];
      });
      if (!filters.status) filters.status = 'ALL';

      if (typeof filters.includeLiabilities === 'boolean') filters.includeLiabilities = String(filters.includeLiabilities);

      // Community name comes from the authorised tenant's organisation record, never from the client
      const org = await Organization.findById(orgId).select('name').lean();
      if (!org?.name) {
        throw new HttpError(404, 'Unable to resolve the community for this report.');
      }
      const meta = {
        communityName: org.name,
        generatedBy: req.user?.name || req.user?.username || req.user?.email || 'Community Administrator',
      };

      const result = await service.generateExport(orgId, filters, meta);

      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Disposition', `attachment; filename="${result.fileName}"`);
      res.setHeader('X-Export-Filename', result.fileName);
      res.setHeader('X-Export-Rows', String(result.rowCount));
      res.setHeader('X-Export-Total', String(result.totalMatching));
      res.setHeader('X-Export-Truncated', String(result.truncated));
      res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, X-Export-Filename, X-Export-Rows, X-Export-Total, X-Export-Truncated');
      res.setHeader('Content-Type', result.contentType);

      return res.status(200).send(result.buffer);
    } catch (error) {
      next(error);
    }
  }
}
export default new Controller();
