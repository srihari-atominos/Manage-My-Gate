import userEvents from './user.events.js';
import integrationHubService from '../integrationHub/integrationHub.service.js';
import messageTemplateService from '../messageTemplate/messageTemplate.service.js';
import logger from '../../utils/logger.utils.js';
import { maskEmail, maskPhone } from '../../utils/phone.utils.js';
import nodemailer from 'nodemailer';
import { generateInviteLink } from './utils/invite.utils.js';
import { getEmailLogoHtml } from '../../utils/email.utils.js';

// Admin-entered values (community, unit, role names) are inserted into email HTML
const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const INVITATION_VALID_DAYS = 7;

const DEFAULT_INVITE_BODY = `
<div style="font-family: 'Hanken Grotesk', sans-serif; padding: 30px; color: #171717; background-color: #FFF8EF; max-width: 600px; margin: 0 auto; border-radius: 18px;">
  <h2 style="color: #F45A0A;">Welcome to {{community_name}}!</h2>
  <p>You have been added to our community on Nahom.</p>
  <p>Please click the button below to sign in directly to your community:</p>
  <p style="margin: 30px 0;">
    <a href="{{invite_link}}" style="background-color: #F45A0A; color: white; padding: 14px 28px; text-decoration: none; border-radius: 18px; font-weight: bold; display: inline-block;">
      Step into your Community
    </a>
  </p>
  <p style="color: #6F6A64; font-size: 0.85rem; margin-top: 40px;">
    If the button above does not work, copy and paste this link in your browser:<br/>
    <a href="{{invite_link}}" style="color: #F45A0A;">{{invite_link}}</a>
  </p>
</div>
`;

// Register user domain events
userEvents.on('USER_INVITED', async ({ email, phone, orgId, invitationToken, invitationSource = 'WEB', villaId, roleName, userId, inviterId, isExisting, isBulk, rawPassword }) => {
  try {
    if (!email || /@noemail\.local$|@staff\.local$/i.test(String(email).trim())) {
      logger.info(`[INVITATION EMAIL SKIPPED] No real email configured for ${roleName || 'user'} (${phone || userId || 'no-phone'}).`);
      return;
    }
    // An invite can be replaced while this asynchronous listener is preparing
    // the email (for example, when an admin corrects and re-sends an invite).
    // Never let a stale USER_INVITED event send an old action link.
    const tokenService = (await import('../token/token.services.js')).default;
    const isCurrentPendingInvitation = async () => {
      const tokenDoc = await tokenService.getInvitationToken(invitationToken, 'INVITATION').catch(() => null);
      return Boolean(
        tokenDoc &&
        tokenDoc.status === 'PENDING' &&
        tokenDoc.used !== true &&
        (!orgId || tokenDoc.orgId?.toString() === orgId.toString()) &&
        (!userId || tokenDoc.userId?.toString() === userId.toString())
      );
    };

    if (!(await isCurrentPendingInvitation())) {
      logger.info(`[INVITATION EMAIL SKIPPED] Stale or replaced invitation event for ${maskEmail(email || '')}.`);
      return;
    }

    const baseInviteLink = generateInviteLink(invitationToken, invitationSource);

    // 1. Fetch organization name for branded invite presentation
    let communityName = 'Nahom';
    if (orgId) {
      try {
        const Organization = (await import('../organization/organization.model.js')).default;
        const org = await Organization.findById(orgId).select('name');
        if (org && org.name) communityName = org.name;
      } catch (e) {}
    }

    // 2. Fetch villa/unit details if provided
    let villaLabel = '';
    if (villaId) {
      try {
        const Villa = (await import('../villa/villa.model.js')).default;
        const v = await Villa.findById(villaId).select('unitNumber blockOrBuilding type');
        if (v) {
          const blockStr = v.blockOrBuilding ? ` (${v.blockOrBuilding})` : '';
          villaLabel = `${v.unitNumber || 'Unit'}${blockStr}`;
        }
      } catch (e) {}
    }

    // 3. Inspect target user account status to determine invitation routing mode
    let hasPassword = false;
    let targetUser = null;
    try {
      const User = (await import('./user.model.js')).default;
      if (userId) {
        targetUser = await User.findById(userId);
      } else if (email) {
        targetUser = await User.findOne({ email: email.toLowerCase() });
      }

      hasPassword = !!(targetUser && targetUser.password && targetUser.password.length > 0 && targetUser.status === 'Active');

      // Existing user has an account record in the system
      const isExistingAccount = isExisting !== undefined ? isExisting : !!targetUser;

      if (targetUser && isExistingAccount) {
        const notificationService = (await import('../notification/notification.service.js')).default;
        const tokenService = (await import('../token/token.services.js')).default;
        const tokenDoc = await tokenService.getInvitationToken(invitationToken, 'INVITATION').catch(() => null);
        const invitationId = tokenDoc && tokenDoc._id ? tokenDoc._id.toString() : null;

        const detailStr = [villaLabel, roleName].filter(Boolean).join(' • ');
        const descStr = detailStr ? ` (${detailStr})` : '';
        await notificationService.createNotification({
          recipientId: targetUser._id,
          senderId: inviterId || null,
          orgId,
          title: `Invitation to ${communityName}`,
          body: `You have been invited to join ${communityName}${descStr}. Tap to access your invitation.`,
          actionUrl: baseInviteLink,
          type: 'INVITATION',
          metadata: {
            invitationId,
            entityId: invitationId,
            orgId: orgId ? orgId.toString() : null,
            communityName,
            roleName: roleName || '',
            villaLabel: villaLabel || '',
          },
        });
      }
    } catch (notifErr) {
      logger.error(`In-app invitation notification dispatch error: ${notifErr.message}`);
    }

    let subject = `Welcome to ${communityName}!`;
    let rawTemplateBody = null;
    try {
      const template = await messageTemplateService.getTemplateByPurpose(orgId, 'email', 'invitation');
      if (template) {
        if (template.subject) subject = template.subject;
        if (template.body) rawTemplateBody = template.body;
      }
    } catch (e) {
      logger.warn(`Failed to fetch custom email template: ${e.message}`);
    }

    const inviteMode = hasPassword ? 'signin' : 'signup';
    const inviteLink = baseInviteLink;
    const ctaButtonText = 'Step into your Community';
    const safeCommunityName = escapeHtml(communityName);
    const targetUserName = targetUser?.name || 'User';
    const registeredPhone = phone || targetUser?.phone || '';

    const introSectionHtml = (rawTemplateBody && typeof rawTemplateBody === 'string' && rawTemplateBody.trim().length > 0 && !rawTemplateBody.includes('<html') && !rawTemplateBody.includes('<!DOCTYPE'))
      ? `<div style="font-size: 15px; line-height: 1.65; color: #334155; margin: 0 0 16px 0;">${rawTemplateBody.replace(/{{invite_link}}/g, inviteLink).replace(/{{community_name}}/g, communityName).replace(/\r?\n/g, '<br/>')}</div>`
      : `<p style="font-size: 15px; line-height: 1.65; color: #334155; margin: 0 0 16px 0;">
          Hello,<br/><br/>
          You have been officially added to <strong>${communityName}</strong> on the Nahom platform. Your account and membership details are ready below. You can sign in right away via our web portal or mobile app.
        </p>`;

    const customInviteBody = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Invitation to join ${communityName}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; width: 100% !important; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f8fafc; margin: 0; padding: 40px 12px; width: 100%;">
    <tr>
      <td align="center">
        <!-- Main Card Container -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 560px; width: 100%; background-color: #ffffff; border-radius: 20px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06); text-align: center;">
          
          <!-- Top Platform Header Banner -->
          <tr>
            <td style="padding: 40px 28px 24px 28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center">
                    <img src="cid:nahomlogo" alt="NAHOM" width="130" style="display: block; max-width: 100%; height: auto; margin-bottom: 8px; pointer-events: none; user-select: none;" />
                    <div style="font-size: 13px; color: #64748b; margin-top: 6px; font-weight: 500;">
                      Connected Harmony
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Body Content -->
          <tr>
            <td style="padding: 0 32px 16px 32px;">
              <h1 style="font-size: 26px; font-weight: 800; color: #0f172a; margin: 0 0 16px 0; line-height: 1.3; letter-spacing: -0.02em;">
                Welcome to ${communityName}!
              </h1>
              
              <!-- Dynamic Intro Content -->
              <div style="text-align: left;">
                ${introSectionHtml}
              </div>

              <!-- Workspace Details Box -->
              <div style="background-color: #f1f5f9; border-radius: 14px; padding: 20px; margin: 24px 0; text-align: left;">
                <div style="font-size: 12px; font-weight: 800; color: #64748b; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 14px;">
                  ASSIGNED MEMBERSHIP DETAILS
                </div>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                  ${communityName ? `
                  <tr>
                    <td style="padding: 6px 0; font-size: 14px; color: #64748b; width: 130px; font-weight: 600;">Organization:</td>
                    <td style="padding: 6px 0; font-size: 14px; color: #0f172a; font-weight: 700;">${communityName}</td>
                  </tr>` : ''}
                  ${villaLabel ? `
                  <tr>
                    <td style="padding: 6px 0; font-size: 14px; color: #64748b; width: 130px; font-weight: 600;">Villa / Unit:</td>
                    <td style="padding: 6px 0; font-size: 14px; color: #0f172a; font-weight: 700;">${villaLabel}</td>
                  </tr>` : ''}
                  ${roleName ? `
                  <tr>
                    <td style="padding: 6px 0; font-size: 14px; color: #64748b; width: 130px; font-weight: 600;">Assigned Role:</td>
                    <td style="padding: 6px 0; font-size: 14px; color: #0f172a; font-weight: 700;">
                      <span style="display: inline-block; background-color: #fff0e5; color: #c24100; padding: 4px 12px; border-radius: 6px; font-size: 13px;">${roleName}</span>
                    </td>
                  </tr>` : ''}
                  ${rawPassword ? `
                  <tr>
                    <td style="padding: 6px 0; font-size: 14px; color: #64748b; width: 130px; font-weight: 600;">Password:</td>
                    <td style="padding: 6px 0; font-size: 14px; color: #0f172a; font-weight: 700; font-family: monospace; font-size: 16px;">${rawPassword}</td>
                  </tr>` : ''}
                </table>
              </div>

              <!-- CTA Buttons -->
              ${!isBulk ? `
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 28px 0 12px 0;">
                <tr>
                  <td align="center" style="padding-bottom: 16px;">
                    <a href="{{invite_link}}" target="_blank" style="display: inline-block; box-sizing: border-box; background-color: #f45a0a; color: #ffffff; padding: 16px 36px; text-decoration: none; border-radius: 9999px; font-weight: 800; font-size: 16px; text-align: center; box-shadow: 0 4px 12px rgba(244, 90, 10, 0.25); letter-spacing: 0.01em;">
                      ${ctaButtonText} &rarr;
                    </a>
                  </td>
                </tr>
              </table>
              ` : `
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 28px 0 12px 0;">
                <tr>
                  <td align="center" style="padding-bottom: 16px; font-size: 16px; color: #334155;">
                    Please log in to your account via the mobile app or web portal to access your community.
                  </td>
                </tr>
              </table>
              `}

              <!-- How to Log In Instructions -->
              <div style="background-color: #fff8ef; border: 1px solid #fed7aa; border-radius: 14px; padding: 20px; margin: 16px 0 8px 0; text-align: left;">
                <div style="font-size: 12px; font-weight: 800; color: #c24100; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 10px;">
                  HOW TO LOG IN
                </div>
                <ol style="margin: 0; padding-left: 18px; font-size: 13.5px; line-height: 1.7; color: #334155;">
                  <li><strong>Enter Your Credentials:</strong> Sign in with your registered email (<strong>${escapeHtml(email || '')}</strong>)${registeredPhone ? ` or phone number (<strong>${escapeHtml(registeredPhone)}</strong>)` : ''}.</li>
                  <li><strong>Authenticate:</strong> ${rawPassword ? 'Log in using the temporary password shown above (we recommend changing it after your first login) or request an OTP.' : 'Enter your existing password or sign in with a one-time verification code (OTP).'}</li>
                </ol>
              </div>
            </td>
          </tr>

          <!-- App Download Section -->
          ${!isBulk ? `
          <tr>
            <td style="padding: 0 32px 32px 32px;">
              <div style="background-color: #f8fafc; border-radius: 14px; padding: 24px; text-align: center; border: 1px solid #e2e8f0;">
                <div style="font-size: 14px; font-weight: 700; color: #0f172a; margin-bottom: 6px;">
Access via Mobile App
                </div>
                <div style="font-size: 13px; color: #64748b; margin-bottom: 16px;">
                  Download Nahom for iOS and Android to manage passes & gate access:
                </div>
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 0 auto;">
                  <tr>
                    <td style="padding: 0 8px;">
                      <a href="https://play.google.com/store/apps/details?id=com.atominosconsulting.nahom" target="_blank" style="display: inline-block; background-color: #0f172a; color: #ffffff; padding: 10px 18px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 13px;">
                        Google Play
                      </a>
                    </td>
                    <td style="padding: 0 8px;">
                      <a href="https://apps.apple.com/app/manage-my-gate/id6746501635" target="_blank" style="display: inline-block; background-color: #0f172a; color: #ffffff; padding: 10px 18px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 13px;">
                        App Store
                      </a>
                    </td>
                  </tr>
                </table>
              </div>
            </td>
          </tr>
          ` : ''}

          <!-- Security Footer -->
          <tr>
            <td style="background-color: #f1f5f9; padding: 24px 32px; text-align: center;">
              <div style="font-size: 12px; color: #64748b; line-height: 1.6; margin-bottom: 16px;">
                <strong>Welcome:</strong> You can sign in anytime using the web portal or by downloading the Nahom mobile app using your registered email or phone number.
              </div>
              ${!isBulk ? `
              <div style="font-size: 12px; color: #64748b; margin-bottom: 24px;">
                <strong>Direct Link:</strong> <br/>
                <a href="{{invite_link}}" style="color: #4f46e5; text-decoration: none; word-break: break-all;">{{invite_link}}</a>
              </div>
              ` : ''}
              <div style="font-size: 12px; color: #94a3b8;">
                &copy; 2026 Nahom. Powered by Atominos.
              </div>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

    const bodyTemplate = (rawTemplateBody && rawTemplateBody.includes('<html')) ? rawTemplateBody : customInviteBody;

    // Compile variables – also rewrite any legacy URL formats that may be
    // stored in custom MongoDB email templates (hash-router, /invite/app/, /invite/web/)
    const compiledSubject = subject
      .replace(/{{invite_link}}/g, inviteLink);
    const compiledBody = bodyTemplate
      // Rewrite ONLY legacy sub-path style: /invite/app/<token> or /invite/web/<token>
      // Do NOT rewrite /#/invite?token=<token> – that is the correct format for this HashRouter app
      .replace(/https?:\/\/[^\s"'>]+\/invite\/(?:app|web)\/[^\s"'>]*/gi, inviteLink)
      .replace(/https?:\/\/[^\s"']+\/(?:#\/)?invite(?:\/(?:web|app))?(?:\?token=|\/)[^\s"']*/gi, inviteLink)
      .replace(/{{invite_link}}/g, inviteLink)
      .replace(/{{community_name}}/g, safeCommunityName);

    // Mask raw token in logs to comply with security directive
    const maskedToken = invitationToken ? `${invitationToken.slice(0, 6)}...` : '[MASKED]';
    logger.info(`[INVITATION CREATED] Email: ${email} | Token: ${maskedToken} | Universal URL: /invite/${maskedToken}`);

    // Check again immediately before dispatch. This closes the race where a
    // newer invite supersedes this one while its branded email is rendering.
    if (!(await isCurrentPendingInvitation())) {
      logger.info(`[INVITATION EMAIL SKIPPED] Invitation was replaced before delivery for ${maskEmail(email || '')}.`);
      return;
    }

    const { sendEmail } = await import('../../utils/email.utils.js');
    const path = await import('path');
    const fs = await import('fs');
    const logoPath = path.resolve(process.cwd(), '../frontend/public/nahom_full_logo.png');
    
    let attachments = [];
    if (fs.existsSync(logoPath)) {
      attachments.push({
        filename: 'nahom_full_logo.png',
        path: logoPath,
        cid: 'nahomlogo'
      });
    }

    const sent = await sendEmail(orgId, email, compiledSubject, compiledBody, { 
      fromName: communityName || 'Nahom',
      attachments 
    });
    if (sent) {
      logger.info(`Invitation email successfully delivered to inbox: ${email}`);
    } else {
      logger.warn(`SMTP Server is not configured in backend/.env or Integration Hub.`);
      logger.warn(`To deliver real emails to inbox (${email}), configure SMTP_USER & SMTP_PASS in backend/.env or connect SMTP in Integration Hub.`);
    }
  } catch (error) {
    logger.error(`Asynchronous invitation email dispatch failed: ${error.message}`);
  }
});

const DEFAULT_ADDED_BODY = `
<div style="font-family: 'Hanken Grotesk', sans-serif; padding: 30px; color: #171717; background-color: #FFF8EF; max-width: 600px; margin: 0 auto; border-radius: 18px;">
${getEmailLogoHtml()}
  <h2 style="color: #F45A0A; margin-top: 0;">Workspace Update</h2>
  <p>You have been added to a new workspace/community.</p>
  <p>Please log in to your account to access it.</p>
  <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #EFE6DC;">
    <p style="margin: 0; font-size: 14px; color: #6F6A64;">
      Thank you,<br/>
      <strong style="color: #F45A0A;">Nahom Team</strong>
    </p>
  </div>
</div>
`;

userEvents.on('USER_ADDED', async ({ email, orgId }) => {
  try {
    const smtpConnection = await integrationHubService.findSmtpConnection(orgId);

    if (!smtpConnection) {
      logger.warn(`SMTP integration is not configured for organization ${orgId}. USER_ADDED email not sent.`);
      return;
    }

    const template = await messageTemplateService.getTemplateByPurpose(orgId, 'email', 'user_added');

    const subject = template?.subject || 'You have been added to a new Workspace';
    const bodyTemplate = template?.body || DEFAULT_ADDED_BODY;

    const credentials = await integrationHubService.getDecryptedCredentialsById(smtpConnection._id, orgId);

    const transporter = nodemailer.createTransport({
      host: credentials.host,
      port: parseInt(credentials.port, 10),
      secure: parseInt(credentials.port, 10) === 465,
      auth: {
        user: credentials.authUsername,
        pass: credentials.authPassword,
      },
    });

    const mailOptions = {
      from: (credentials.fromEmail && credentials.fromEmail.trim()) || credentials.authUsername,
      to: email,
      subject,
      html: bodyTemplate,
      ...(template?.cc && { cc: template.cc }),
      ...(template?.bcc && { bcc: template.bcc }),
    };

    await transporter.sendMail(mailOptions);
    logger.info(`USER_ADDED email successfully sent to ${email} via SMTP.`);
  } catch (error) {
    logger.error(`Asynchronous USER_ADDED email dispatch failed: ${error.message}`);
  }
});

userEvents.on('EMAIL_OTP_SENT', async ({ email, code }) => {
  if (process.env.NODE_ENV !== 'production') {
    logger.info(`[USER EMAIL CHANGE OTP DELIVERED] Identifier: ${maskEmail(email)} | Verification OTP Code: ${code}`);
  } else {
    logger.info(`[USER EMAIL CHANGE OTP DISPATCHED] Identifier: ${maskEmail(email)}`);
  }

  try {
    const { sendEmail } = await import('../../utils/email.utils.js');
    const emailSubject = 'Your Email Verification Code';
    const emailBody = `
      <div style="font-family: 'Hanken Grotesk', sans-serif; padding: 30px; color: #171717; background-color: #FFF8EF; max-width: 500px; margin: 0 auto; border: 1px solid #EFE6DC; border-radius: 18px;">
${getEmailLogoHtml()}
        <h2 style="color: #F45A0A; margin-top: 0;">Email Verification</h2>
        <p>You requested to update your account email to <strong>${email}</strong>.</p>
        <p>Please enter the following 6-digit verification code in the app to verify this change:</p>
        <div style="background-color: #FFF0E5; border-radius: 12px; padding: 24px; text-align: center; margin: 30px 0; border: 1px solid #F45A0A;">
          <span style="font-size: 36px; font-weight: 800; letter-spacing: 8px; color: #F45A0A;">${code}</span>
        </div>
        <p style="font-size: 13px; color: #6F6A64; line-height: 1.5;">This code is valid for 15 minutes. If you did not request this change, please ignore this email or contact support.</p>
        <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #EFE6DC;">
          <p style="margin: 0; font-size: 14px; color: #6F6A64;">
            Thank you,<br/>
            <strong style="color: #F45A0A;">Nahom Team</strong>
          </p>
        </div>
      </div>
    `;
    const sent = await sendEmail(null, email, emailSubject, emailBody);
    if (sent) {
      logger.info(`Email change OTP successfully delivered to inbox: ${maskEmail(email)}`);
    } else {
      if (process.env.NODE_ENV !== 'production') {
        logger.info(`Email change verification code for ${maskEmail(email)}: ${code}`);
      } else {
        logger.warn(`Email change OTP could not be sent to inbox for ${maskEmail(email)}`);
      }
    }
  } catch (error) {
    logger.error(`Asynchronous EMAIL_OTP_SENT dispatch failed: ${error.message}`);
  }
});

