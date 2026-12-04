import nodemailer from 'nodemailer';
import logger from './logger.utils.js';

export const getSmtpTransporter = async (orgId = null) => {
  try {
    const IntegrationHub = (await import('../features/integrationHub/integrationHub.model.js')).default;
    const { decrypt } = await import('../features/integrationHub/utils/crypto.util.js');

    let smtpIntegration = null;
    if (orgId) {
      smtpIntegration = await IntegrationHub.findOne({ $or: [{ orgId }, { organizationId: orgId }], provider: 'smtp' }).exec();
    }
    // Fallback is the PLATFORM's SMTP only — never another community's mailbox (tenant isolation).
    if (!smtpIntegration) {
      const Organization = (await import('../features/organization/organization.model.js')).default;
      const platformOrgs = await Organization.find({ isPlatform: true }).select('_id').lean();
      if (platformOrgs.length) {
        const platformIds = platformOrgs.map((o) => o._id);
        smtpIntegration = await IntegrationHub.findOne({
          $or: [{ orgId: { $in: platformIds } }, { organizationId: { $in: platformIds } }],
          provider: 'smtp',
        })
          .sort({ status: 1 })
          .exec();
      }
    }

    let host = process.env.SYSTEM_SMTP_HOST || process.env.SMTP_HOST || 'smtp.gmail.com';
    let port = parseInt(process.env.SYSTEM_SMTP_PORT || process.env.SMTP_PORT || '587', 10);
    let authUsername = process.env.SYSTEM_SMTP_USER || process.env.SMTP_USER || process.env.GMAIL_USER;
    let authPassword = process.env.SYSTEM_SMTP_PASS || process.env.SMTP_PASS || process.env.GMAIL_PASS;
    let fromEmail = process.env.SYSTEM_SMTP_FROM || process.env.SMTP_FROM || '';

    if (smtpIntegration && smtpIntegration.credentials && smtpIntegration.credentials.length > 0) {
      const getCred = (key) => {
        const cred = smtpIntegration.credentials.find((c) => c.key === key);
        if (!cred) return null;
        return decrypt(cred.encryptedValue, cred.iv, cred.authTag);
      };
      host = getCred('host') || host;
      port = parseInt(getCred('port') || port, 10);
      authUsername = getCred('authUsername') || authUsername;
      authPassword = getCred('authPassword') || authPassword;
      fromEmail = getCred('fromEmail') || fromEmail;
    }

    if (!host || !authUsername || !authPassword) {
      logger.warn('[getSmtpTransporter] SMTP credentials missing.');
      return null;
    }

    const senderEmail = (fromEmail && fromEmail.trim()) || authUsername;

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user: authUsername, pass: authPassword },
    });

    return {
      transporter,
      from: `"${smtpIntegration?.accountLabel || 'Nahom'}" <${senderEmail}>`,
      fromEmail: senderEmail,
      authUsername,
    };
  } catch (err) {
    logger.error('[getSmtpTransporter] Error creating transporter:', err);
    return null;
  }
};

/**
 * @param {object} [options]
 * @param {string} [options.fromName] - Display name override (e.g. the community name); the sending address is kept.
 */
export const sendEmail = async (orgId, to, subject, htmlBody, options = {}) => {
  try {
    const smtpObj = await getSmtpTransporter(orgId);
    if (!smtpObj) {
      logger.warn(`SMTP integration not configured or credentials missing. Email not sent to ${to}`);
      return false;
    }

    const { transporter, fromEmail, authUsername } = smtpObj;
    const senderEmail = fromEmail || authUsername;
    const safeName = options.fromName ? String(options.fromName).replace(/["<>\r\n]/g, '').trim() : '';
    const from = safeName ? `"${safeName}" <${senderEmail}>` : smtpObj.from;

    const mailOptions = {
      from,
      to,
      subject,
      html: htmlBody,
      ...(options.attachments && { attachments: options.attachments }),
    };

    await transporter.sendMail(mailOptions);
    logger.info(`Email successfully sent to ${to}`);
    return true;
  } catch (error) {
    logger.error(`Error sending email to ${to}:`, error);
    return false;
  }
};

/**
 * Resolves the absolute public HTTPS URL for the application logo to be used in emails.
 * Emails are opened in external email clients (e.g. Gmail proxy) which can NEVER reach
 * localhost/private IPs. If the configured client URL is localhost or missing, it safely
 * falls back to the public production domain where the brand logo is hosted.
 */
export const getAppLogoUrl = () => {
  const isLocalhost = (url) => !url || /localhost|127\.0\.0\.1|::1/i.test(url);

  if (process.env.APP_LOGO_URL && !isLocalhost(process.env.APP_LOGO_URL)) {
    return process.env.APP_LOGO_URL.trim();
  }

  const rawUrl =
    process.env.PUBLIC_APP_URL ||
    process.env.WEB_APP_URL ||
    process.env.WEB_CLIENT_URL ||
    process.env.CLIENT_URL ||
    process.env.APP_CLIENT_URL;

  const baseUrl = (rawUrl && !isLocalhost(rawUrl))
    ? rawUrl.trim().replace(/\/+$/, '')
    : 'https://nahom.e3esg.com';

  return `${baseUrl}/nahom_full_logo.png`;
};

/**
 * Returns clean, cross-client-compatible HTML for the centered logo header in email templates.
 */
export const getEmailLogoHtml = () => {
  const logoUrl = getAppLogoUrl();
  return `  <!-- Nahom Logo Header -->
  <div style="text-align: center; margin-bottom: 25px;">
    <img src="${logoUrl}" alt="Nahom Logo" width="140" style="max-height: 45px; height: 45px; width: auto; max-width: 180px; display: inline-block; border: 0; outline: none; text-decoration: none;" />
  </div>`;
};

