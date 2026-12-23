import { Router } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import rateLimit from 'express-rate-limit';
import crmInquiryController from '../features/crmInquiry/crmInquiry.controller.js';
import { validate } from '../middlewares/validator.middleware.js';
import { validatePublicLead } from '../features/crmInquiry/crmInquiry.validator.js';
import issueReportConfigService from '../features/issueReportConfig/issueReportConfig.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import { createRateLimitStore } from '../middlewares/rateLimiter.middleware.js';
import { scrubSecrets } from '../utils/clientErrorScrub.utils.js';

const router = Router();

const publicLeadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  store: createRateLimitStore('public-lead'),
  passOnStoreError: process.env.REQUIRE_REDIS_RATE_LIMIT !== 'true',
  keyGenerator: (req) => `lead:${req.ip}`,
  validate: { xForwardedForHeader: false, default: true, keyGeneratorIpFallback: false },
  message: { success: false, message: 'Too many requests, please try again later.' }
});

// Checkout/invoice pages are addressed by record id, so cap lookups per IP to make id guessing impractical
const publicDocumentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  store: createRateLimitStore('public-document'),
  passOnStoreError: process.env.REQUIRE_REDIS_RATE_LIMIT !== 'true',
  keyGenerator: (req) => `doc:${req.ip}`,
  validate: { xForwardedForHeader: false, default: true, keyGeneratorIpFallback: false },
  message: { success: false, message: 'Too many requests, please try again later.' }
});

const clientErrorLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  store: createRateLimitStore('client-error'),
  passOnStoreError: true,
  keyGenerator: (req) => `client-error:${req.ip}`,
  validate: { xForwardedForHeader: false, default: true, keyGeneratorIpFallback: false },
  message: { success: false, message: 'Too many reports.' },
});

const clip = (value, max) => (typeof value === 'string' ? scrubSecrets(value).slice(0, max) : undefined);

/**
 * Crash reports from the mobile and web apps, so a crash is seen in the server logs the moment it
 * happens instead of when a client phones in. No personal data is accepted: message, stack, screen
 * and app/device version only.
 */
router.post('/client-errors', clientErrorLimiter, async (req, res) => {
  const body = req.body || {};
  const report = {
    message: clip(body.message, 500) || 'Unknown client error',
    stack: clip(body.stack, 4000),
    screen: clip(body.screen, 200),
    platform: clip(body.platform, 20),
    appVersion: clip(body.appVersion, 40),
    buildNumber: clip(String(body.buildNumber ?? ''), 20),
    osVersion: clip(String(body.osVersion ?? ''), 40),
    fatal: body.fatal === true,
    source: clip(body.source, 40),
    correlationId: req.correlationId || req.headers['x-correlation-id'],
  };
  const logger = (await import('../utils/logger.utils.js')).default;
  // A section error screen means a user lost a screen, so it is alerted like a full crash.
  const level = report.fatal || report.source === 'section' ? 'error' : 'warn';
  logger[level](`[ClientError] ${report.platform || 'app'}: ${report.message}`, report);
  res.status(202).json({ success: true, message: 'Report received' });
});

/** Lets the apps show a planned-maintenance notice before any call fails. */
router.get('/status', async (req, res) => {
  const { getMaintenanceState } = await import('../middlewares/maintenance.middleware.js');
  res.status(200).json({ success: true, data: { maintenance: getMaintenanceState() } });
});

router.get('/health', async (req, res) => {
  try {
    const mongoose = (await import('mongoose')).default;
    const { isRedisAdapterReady } = await import('../config/socket.js');
    const dbReady = mongoose.connection?.readyState === 1;
    const redisReady = isRedisAdapterReady();
    const requireRedis = process.env.REQUIRE_REDIS_ADAPTER === 'true';

    const isReady = dbReady && (!requireRedis || redisReady);

    const payload = {
      status: isReady ? 'UP' : 'DEGRADED',
      service: 'Nahom Backend API',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      checks: {
        database: dbReady ? 'connected' : 'disconnected',
        realtimeAdapter: redisReady ? 'redis_cluster' : 'local_memory',
      },
    };

    // Liveness reports process state without conflating dependency readiness.
    // Liveness returns 200 (even if degraded) so the container is not killed during recoverable outages.
    res.status(200).json({ success: true, message: 'API health status', data: payload });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Healthcheck error', error: err.message });
  }
});

router.get('/readiness', async (req, res) => {
  try {
    const mongoose = (await import('mongoose')).default;
    const { isRedisAdapterReady } = await import('../config/socket.js');
    const dbReady = mongoose.connection?.readyState === 1;
    const redisReady = isRedisAdapterReady();
    const requireRedis = process.env.REQUIRE_REDIS_ADAPTER === 'true';

    const isReady = dbReady && (!requireRedis || redisReady);

    if (!isReady) {
      return res.status(503).json({
        success: false,
        message: 'Service Not Ready',
        checks: {
          database: dbReady ? 'ready' : 'unavailable',
          realtimeAdapter: (!requireRedis || redisReady) ? 'ready' : 'redis_unavailable',
        },
      });
    }

    res.status(200).json({
      success: true,
      message: 'Service is ready to handle traffic',
      data: {
        status: 'READY',
        checks: {
          database: 'ready',
          realtimeAdapter: redisReady ? 'redis_cluster' : 'local_memory',
        },
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Readiness check error', error: err.message });
  }
});

// Mobile app bootstrap config. MOBILE_MIN_SUPPORTED_VERSION forces older app builds
// to update before they can sign in (needed before password login is switched off).
router.get('/app/config', async (req, res) => {
  // Contact address shown in the app's "Contact support" actions; managed by the platform admin
  // (Issue Reports > Platform Email Notifications). Empty means the app hides the action.
  let supportEmail = '';
  try {
    supportEmail = await issueReportConfigService.getPlatformReportEmail();
  } catch (_) { /* never block app bootstrap on this */ }
  res.success({
    supportEmail,
    minSupportedVersion: process.env.MOBILE_MIN_SUPPORTED_VERSION || '0.0.0', /* synced with appUpdate */
    latestVersion: process.env.MOBILE_LATEST_VERSION || null,
    storeUrls: {
      android: 'https://play.google.com/store/apps/details?id=com.atominosconsulting.nahom',
      ios: 'https://apps.apple.com/app/manage-my-gate/id6746501635',
    },
  }, 'App configuration');
});

router.post('/register-lead', publicLeadLimiter, validate(validatePublicLead), crmInquiryController.registerPublicLead);

router.get('/checkout/:id', publicDocumentLimiter, async (req, res, next) => {
  try {
    const platformPaymentService = (await import('../features/platformPayment/platformPayment.service.js')).default;
    const data = await platformPaymentService.getPublicCheckoutInfo(req.params.id);
    res.success(data, 'Public checkout details retrieved successfully');
  } catch (err) {
    next(err);
  }
});

const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[character]));

const finiteNumber = (value, fallback = 0) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

const addOnLabel = (addOn) => {
  if (typeof addOn === 'string') return addOn;
  if (addOn && typeof addOn === 'object') return addOn.name || addOn.code || addOn.key || '';
  return '';
};

export const buildInvoiceHtml = (checkoutInfo) => {
  const rawInvoiceNumber = checkoutInfo?.invoiceNumber || (checkoutInfo?.invoiceId ? `INV-2026-${String(checkoutInfo.invoiceId).slice(-6).toUpperCase()}` : 'INV-2026-ONLINE');
  const invNum = escapeHtml(rawInvoiceNumber);
  const orgName = escapeHtml(checkoutInfo?.organizationName || checkoutInfo?.organizationDetails?.organizationName || 'Your Community');
  const custName = escapeHtml(checkoutInfo?.contactName || checkoutInfo?.customerDetails?.customerName || 'Valued Customer');
  const email = escapeHtml(checkoutInfo?.email || checkoutInfo?.customerDetails?.email || 'N/A');
  const phone = escapeHtml(checkoutInfo?.contactPhone || checkoutInfo?.customerDetails?.contactPhone || 'N/A');
  const invDate = checkoutInfo?.invoiceDate ? new Date(checkoutInfo.invoiceDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const totalAmt = finiteNumber(checkoutInfo?.amount);
  
  const bd = checkoutInfo?.breakdown || {};
  const basePrice = finiteNumber(bd.basePrice);
  const unitCount = finiteNumber(bd.unitCount, 250) || 250;
  const perUnitRate = finiteNumber(bd.perUnitRate);
  const unitTotal = unitCount * perUnitRate;
  const setupFee = finiteNumber(bd.setupFee);
  const discount = finiteNumber(bd.discountAmount);
  const vatAmount = finiteNumber(bd.vatAmount) || Math.round(totalAmt - Math.round(totalAmt / 1.15));
  const subtotal = finiteNumber(bd.subtotal) || (totalAmt > 0 ? Math.round(totalAmt - vatAmount) : 0);
  const isPaid = Boolean(checkoutInfo?.isPaid);
  const payMethod = escapeHtml(checkoutInfo?.paymentDetails?.paymentMethod || 'Razorpay Gateway');
  const txnId = escapeHtml(checkoutInfo?.paymentDetails?.transactionId || `TXN_${Date.now()}`);
  const addOns = Array.isArray(bd.selectedAddOns) ? bd.selectedAddOns : [];

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Tax Invoice - ${invNum}</title>
  <style>
    body { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; color: #1e293b; background: #f8fafc; padding: 40px; margin: 0; }
    .invoice-card { max-width: 800px; margin: 0 auto; background: #ffffff; border-radius: 16px; padding: 40px; box-shadow: 0 15px 35px rgba(0,0,0,0.06); border: 1px solid #cbd5e1; }
    .inv-header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #2563eb; padding-bottom: 24px; margin-bottom: 28px; }
    .brand { font-size: 26px; font-weight: 800; color: #1e3a8a; letter-spacing: -0.5px; }
    .inv-meta { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; background: #f1f5f9; padding: 20px; border-radius: 12px; margin-bottom: 28px; border: 1px solid #e2e8f0; }
    .inv-meta-label { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; margin-bottom: 4px; }
    .inv-meta-val { font-size: 14px; font-weight: 700; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 28px; }
    th { background: #0f172a; color: #ffffff; text-align: left; padding: 12px 16px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; }
    td { padding: 14px 16px; border-bottom: 1px solid #e2e8f0; font-size: 13.5px; color: #334155; }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 12px; font-size: 12px; font-weight: 800; background: ${isPaid ? '#d1fae5' : '#fff3cd'}; color: ${isPaid ? '#047857' : '#856404'}; }
    .totals-box { margin-left: auto; width: 340px; background: #f8fafc; padding: 20px; border-radius: 12px; border: 1px solid #e2e8f0; }
    .total-row { display: flex; justify-content: space-between; padding: 6px 0; font-size: 13.5px; color: #475569; }
    .total-row.grand { border-top: 2px solid #0f172a; margin-top: 8px; padding-top: 12px; font-size: 18px; font-weight: 800; color: #0f172a; }
    .footer { margin-top: 40px; text-align: center; color: #94a3b8; font-size: 12px; border-top: 1px solid #e2e8f0; padding-top: 20px; }
  </style>
</head>
<body>
  <div class="invoice-card">
    <div class="inv-header">
      <div>
        <div class="brand">Nahom Platform</div>
        <div style="font-size: 13px; color: #64748b; margin-top: 4px;">Gated Community & Property Management SaaS</div>
      </div>
      <div style="text-align: right;">
        <h1 style="margin: 0; font-size: 24px; color: #0f172a;">OFFICIAL TAX INVOICE</h1>
        <p style="margin: 4px 0 0 0; font-family: monospace; font-size: 14px; color: #2563eb; font-weight: bold;">${invNum}</p>
      </div>
    </div>

    <div class="inv-meta">
      <div>
        <div class="inv-meta-label">Billed To Community</div>
        <div class="inv-meta-val">${orgName}</div>
        <div style="font-size: 12.5px; color: #475569;">Attn: ${custName}</div>
        <div style="font-size: 12px; color: #2563eb;">${email}</div>
        ${phone ? `<div style="font-size: 12px; color: #64748b;">Ph: ${phone}</div>` : ''}
      </div>
      <div>
        <div class="inv-meta-label">Invoice & Contract Date</div>
        <div class="inv-meta-val">${invDate}</div>
        <div style="font-size: 12px; color: #64748b; margin-top: 4px;">Payment Gateway:</div>
        <div style="font-size: 12.5px; color: #0f172a; font-weight: 600;">${payMethod}</div>
      </div>
      <div>
        <div class="inv-meta-label">Payment Status & Txn Ref</div>
        <div><span class="badge">${isPaid ? 'PAID / VERIFIED' : 'PENDING'}</span></div>
        <div style="font-size: 11px; font-family: monospace; color: #475569; margin-top: 6px;">Ref: ${txnId}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Line Item & Description</th>
          <th>Units / Qty</th>
          <th>Rate</th>
          <th style="text-align: right;">Amount (INR)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>
            <strong>${escapeHtml(bd.planName || 'Enterprise Commercial SaaS Subscription')}</strong><br/>
            <span style="color: #64748b; font-size: 12px;">Full workspace suite: Visitor, Amenities, Complaints, Notices, Security, Notifications & Billing</span>
          </td>
          <td>1 Term</td>
          <td>₹${basePrice > 0 ? basePrice.toLocaleString('en-IN') : subtotal.toLocaleString('en-IN')}</td>
          <td style="text-align: right;">₹${basePrice > 0 ? basePrice.toLocaleString('en-IN') : subtotal.toLocaleString('en-IN')}</td>
        </tr>

        ${unitCount > 0 && perUnitRate > 0 ? `
        <tr>
          <td>
            <strong>Per-Unit Villa Subscription (${unitCount} Units)</strong><br/>
            <span style="color: #64748b; font-size: 12px;">Calculated rate per villa unit</span>
          </td>
          <td>${unitCount} Units</td>
          <td>₹${perUnitRate} / unit</td>
          <td style="text-align: right;">₹${unitTotal.toLocaleString('en-IN')}</td>
        </tr>` : ''}

        ${addOns.length > 0 ? `
        <tr>
          <td colspan="4" style="background: #f8fafc;">
            <strong>Included Feature Add-ons:</strong>
            <div style="margin-top: 4px; font-size: 12px; color: #475569;">
              ${addOns.map((addOn) => `• ${escapeHtml(addOnLabel(addOn))}`).join(' &nbsp;&nbsp;|&nbsp;&nbsp; ')}
            </div>
          </td>
        </tr>` : ''}

        ${setupFee > 0 ? `
        <tr>
          <td><strong>Setup & Onboarding Fee</strong></td>
          <td>1 Service</td>
          <td>₹${setupFee.toLocaleString('en-IN')}</td>
          <td style="text-align: right;">₹${setupFee.toLocaleString('en-IN')}</td>
        </tr>` : ''}
      </tbody>
    </table>

    <div class="totals-box">
      <div class="total-row">
        <span>Subtotal Amount:</span>
        <span>₹${subtotal.toLocaleString('en-IN')}</span>
      </div>
      ${discount > 0 ? `
      <div class="total-row" style="color: #16a34a; font-weight: 600;">
        <span>Discount Applied:</span>
        <span>-₹${discount.toLocaleString('en-IN')}</span>
      </div>` : ''}
      <div class="total-row">
        <span>GST / Taxes (15%):</span>
        <span>₹${vatAmount.toLocaleString('en-IN')}</span>
      </div>
      <div class="total-row grand">
        <span>Total Paid:</span>
        <span style="color: #2563eb;">₹${totalAmt.toLocaleString('en-IN')} INR</span>
      </div>
    </div>

    <div class="footer">
      <p style="margin: 0;">Atominos Consulting Private Limited • Official Property & Gate Management Platform</p>
      <p style="margin: 4px 0 0 0;">This is a computer-generated official tax invoice verified by server payment logs.</p>
    </div>
  </div>
</body>
</html>`;
};

router.get('/invoice/:id/view', publicDocumentLimiter, async (req, res, next) => {
  try {
    const platformPaymentService = (await import('../features/platformPayment/platformPayment.service.js')).default;
    const checkoutInfo = await platformPaymentService.getPublicCheckoutInfo(req.params.id);
    const html = buildInvoiceHtml(checkoutInfo);

    res.setHeader('Content-Type', 'text/html');
    res.send(html);
  } catch (err) {
    next(err);
  }
});

router.get('/invoice/:id/download', publicDocumentLimiter, async (req, res, next) => {
  try {
    const platformPaymentService = (await import('../features/platformPayment/platformPayment.service.js')).default;
    const checkoutInfo = await platformPaymentService.getPublicCheckoutInfo(req.params.id);
    const html = buildInvoiceHtml(checkoutInfo);
    const invNum = checkoutInfo?.invoiceNumber || `INV-2026-${String(req.params.id).slice(-4).toUpperCase()}`;
    const safeFilename = String(invNum).replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 120) || 'invoice';

    res.setHeader('Content-Type', 'text/html');
    res.setHeader('Content-Disposition', `attachment; filename=Invoice_${safeFilename}.html`);
    res.send(html);
  } catch (err) {
    next(err);
  }
});

router.get('/privacy-policy', (req, res) => {
  res.sendFile(path.resolve(__dirname, '../../public/privacy-policy.html'));
});

router.get('/terms', (req, res) => {
  res.sendFile(path.resolve(__dirname, '../../public/terms.html'));
});

router.get('/refund-policy', (req, res) => {
  res.sendFile(path.resolve(__dirname, '../../public/refund-policy.html'));
});

export default router;
