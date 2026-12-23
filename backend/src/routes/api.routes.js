import { Router } from 'express';
import authRouter from '../features/auth/auth.router.js';
import roleRouter from '../features/role/role.router.js';
import userRouter from '../features/user/user.router.js';
import sessionRouter from '../features/session/session.router.js';
import notificationRouter from '../features/notification/notification.router.js';
import deviceTokenRouter from '../features/deviceToken/deviceToken.routes.js';
import integrationHubRouter from '../features/integrationHub/integrationHub.router.js';
import organizationRouter from '../features/organization/organization.router.js';
import auditLogRouter from '../features/auditLog/auditLog.router.js';
import auditLogSettingRouter from '../features/auditLogSetting/auditLogSetting.router.js';
import dockerLogRouter from '../features/dockerLog/dockerLog.router.js';
import serverHealthRouter from '../features/serverHealth/serverHealth.router.js';
import adminAnalyticsRouter from '../features/adminAnalytics/adminAnalytics.router.js';
import workspaceRouter from '../features/workspace/workspace.router.js';

import messageTemplateRouter from '../features/messageTemplate/messageTemplate.router.js';
import villaRouter from '../features/villa/villa.router.js';
import amenityRouter from '../features/amenity/amenity.router.js';
import amenityBookingRouter from '../features/amenityBooking/amenityBooking.router.js';
import paymentRouter from '../features/payment/payment.router.js';
import amenityDashboardRouter from '../features/amenityDashboard/amenityDashboard.router.js';
import walletRouter from '../features/wallet/wallet.router.js';
import securityLogRouter from '../features/securityLog/securityLog.routes.js';
import visitorPassRouter from '../features/visitorPass/visitorPass.router.js';
import visitorLogRouter from '../features/visitorLog/visitorLog.router.js';
import blacklistRouter from '../features/blacklist/blacklist.router.js';
import noticeBoardRouter from '../features/noticeBoard/noticeBoard.routes.js';
import communityEventRouter from '../features/communityEvent/communityEvent.router.js';
import pollRouter from '../features/poll/poll.router.js';
import communityEngagementRouter from '../features/communityEngagement/communityEngagement.router.js';
import assessmentRouter from '../features/assessment/assessment.routes.js';
import invoiceRouter from '../features/invoice/invoice.routes.js';
import invoicePayLinkRouter from '../features/invoice/invoicePayLink.router.js';
import expenseRouter from '../features/expense/expense.routes.js';
import communityFinanceRouter from '../features/communityFinance/communityFinance.routes.js';
import personalExpenseRouter from '../features/personalExpense/personalExpense.router.js';
import masterPricingRouter from '../features/masterPricing/masterPricing.router.js';
import platformOrderRouter from '../features/platformOrder/platformOrder.router.js';
import platformQuoteRouter from '../features/platformQuote/platformQuote.router.js';
import platformInvoiceRouter from '../features/platformInvoice/platformInvoice.router.js';
import platformPaymentRouter from '../features/platformPayment/platformPayment.router.js';
import platformProvisioningJobRouter from '../features/platformProvisioningJob/platformProvisioningJob.router.js';
import platformSubscriptionRouter from '../features/platformSubscription/platformSubscription.router.js';
import platformEntitlementRouter from '../features/platformEntitlement/platformEntitlement.router.js';
import crmInquiryRouter from '../features/crmInquiry/crmInquiry.router.js';
import crmTaskRouter from '../features/crmTask/crmTask.router.js';
import crmThreadRouter from '../features/crmThread/crmThread.router.js';
import crmMeetingRouter from '../features/crmMeeting/crmMeeting.router.js';
import platformCrmRouter from '../features/platformCrm/enquiry.routes.js';

// Complaint and Technician routes
import complaintRouter from '../features/complaint/complaint.router.js';
import complaintSettingsRouter from '../features/complaintSettings/complaintSettings.router.js';
import technicianRouter from '../features/technician/technician.router.js';
import staffUnitAssociationRouter from '../features/staffUnitAssociation/staffUnitAssociation.router.js';
import staffAttendanceRouter from '../features/staffAttendance/staffAttendance.router.js';
import staffFaceProfileRouter from '../features/staffFaceProfile/staffFaceProfile.router.js';
import visitorFaceProfileRouter from '../features/visitorFaceProfile/visitorFaceProfile.router.js';

import directoryRouter from '../features/directory/directory.router.js';
import communityNoteRouter from '../features/communityNote/communityNote.router.js';
import directoryMessageRouter from '../features/directoryMessage/directoryMessage.router.js';
import issueReportRouter, { platformReportRouter } from '../features/issueReport/issueReport.router.js';

const router = Router();

import dashboardFeedRouter from '../features/dashboardFeed/dashboardFeed.routes.js';

import publicRouter from './public.routes.js';
import uploadRouter from './upload.routes.js';
import webhookRouter from '../features/webhook/webhook.routes.js';

// Mount feature routers here
router.use('/public', publicRouter);
router.use('/uploads', uploadRouter);
router.use('/webhooks', webhookRouter);
router.use('/auth', authRouter);
router.use('/session', sessionRouter);
router.use('/sessions', sessionRouter);
router.use('/roles', roleRouter);
router.use('/users', userRouter);
router.use('/notifications', notificationRouter);
router.use('/device-tokens', deviceTokenRouter);
router.use('/directory', directoryRouter);
router.use('/community-notes', communityNoteRouter);
router.use('/directory-messages', directoryMessageRouter);
router.use('/integrations', integrationHubRouter);
router.use('/organizations', organizationRouter);
router.use('/audit-logs', auditLogRouter);
router.use('/audit-log-settings', auditLogSettingRouter);
router.use('/docker-logs', dockerLogRouter);
router.use('/server-health', serverHealthRouter);
router.use('/admin-analytics', adminAnalyticsRouter);
router.use('/workspaces', workspaceRouter);
router.use('/notices', noticeBoardRouter);
router.use('/community-events', communityEventRouter);
router.use('/polls', pollRouter);
router.use('/community-engagement', communityEngagementRouter);
router.use('/assessments', assessmentRouter);
router.use('/invoices', invoiceRouter);
router.use('/expenses', expenseRouter);
router.use('/community-finance', communityFinanceRouter);
router.use('/personal-expenses', personalExpenseRouter);
router.use('/billing-links', invoicePayLinkRouter); // public: pay-online links from invoice emails
router.use('/dashboard-feed', dashboardFeedRouter);

router.use('/templates', messageTemplateRouter);
router.use('/villas', villaRouter);
router.use('/amenities', amenityRouter);
// The legacy /bookings API (features/booking) is intentionally not mounted: it had no
// permission checks and no client uses it. Amenity bookings live under /amenity-bookings
// and /api/v2/amenity-management.
router.use('/amenity-bookings', amenityBookingRouter);
router.use('/payments', paymentRouter);
router.use('/amenity-dashboard', amenityDashboardRouter);
router.use('/wallet', walletRouter);
router.use('/security-logs', securityLogRouter);

// Complaint and Technician routes (resolved merge conflict)
router.use('/complaints/settings', complaintSettingsRouter);
router.use('/complaints', complaintRouter);
router.use('/technicians', technicianRouter);
router.use('/staff-associations', staffUnitAssociationRouter);
router.use('/staff-attendance', staffAttendanceRouter);
router.use('/staff-face', staffFaceProfileRouter);
router.use('/visitor-face', visitorFaceProfileRouter);

router.use(['/visitor-pass', '/visitor-passes'], visitorPassRouter);
router.use(['/visitor-log', '/visitor-logs'], visitorLogRouter);
router.use('/blacklist', blacklistRouter);
router.use('/master-pricing', masterPricingRouter);
router.use('/platform-orders', platformOrderRouter);
router.use('/platform/orders', platformOrderRouter);
router.use('/platform-quotes', platformQuoteRouter);
router.use('/platform/quotes', platformQuoteRouter);
router.use('/platform-invoices', platformInvoiceRouter);
router.use('/platform/invoices', platformInvoiceRouter);
router.use('/platform-payments', platformPaymentRouter);
router.use('/platform-provisioning-jobs', platformProvisioningJobRouter);
router.use('/platform-subscriptions', platformSubscriptionRouter);
router.use('/platform-entitlements', platformEntitlementRouter);
router.use('/crm/inquiries', crmInquiryRouter);
router.use('/platform/inquiries', crmInquiryRouter);
router.use('/crm/tasks', crmTaskRouter);
router.use('/crm/threads', crmThreadRouter);
router.use('/crm/meetings', crmMeetingRouter);
router.use('/platform-crm', platformCrmRouter);

import onboardingWizardRouter from '../features/onboardingWizard/onboardingWizard.router.js';
import { reconciliationRouter } from '../features/ledger/reconciliation/index.js';

router.use('/onboarding-wizard', onboardingWizardRouter);
router.use('/onboarding', onboardingWizardRouter);
router.use('/ledger/reconciliation', reconciliationRouter);
router.use('/financial-ledger/reconciliation', reconciliationRouter);

import issueReportConfigRouter from '../features/issueReportConfig/issueReportConfig.router.js';
import appUpdateRouter from '../features/appUpdate/appUpdate.router.js';

// Issue Report feature routes
router.use('/platform/reports/config', issueReportConfigRouter);
router.use('/support/reports/config', issueReportConfigRouter);
router.use('/support/reports', issueReportRouter);
router.use('/platform/reports', platformReportRouter);

// App Update feature routes
router.use('/app-updates', appUpdateRouter);

import aiAssistantRouter from '../features/aiAssistant/aiAssistant.routes.js';
import sosContactRouter from '../features/sosContact/sosContact.router.js';
import sosAlertRouter from '../features/sosAlert/sosAlert.router.js';

// AI Voice Assistant feature routes
router.use('/ai-assistant', aiAssistantRouter);

// SOS Emergency Alert routes
router.use('/sos-contacts', sosContactRouter);
router.use('/sos-alerts', sosAlertRouter);

export default router;
