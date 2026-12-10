import mongoose from 'mongoose';
import crmInquiryService from '../crmInquiry/crmInquiry.service.js';
import platformQuoteService from '../platformQuote/platformQuote.service.js';
import platformSubscriptionService from '../platformSubscription/platformSubscription.service.js';

class AdminAnalyticsService {
  /**
   * High-performance aggregated KPI counts for Super Admin Dashboard stats
   * @returns {Promise<{openEnquiries: number, pendingApprovals: number, activeTrials: number, activeSubscriptions: number}>}
   */
  async getDashboardStats() {
    const Organization = mongoose.models.Organization;
    const User = mongoose.models.User;
    const IssueReport = mongoose.models.IssueReport;
    const Villa = mongoose.models.Villa;

    // Execute concurrently across domain services/models to minimize wait time
    const [
      openEnquiries,
      pendingApprovals,
      activeTrials,
      activeSubscriptions,
      totalOrganizations,
      totalMembers,
      totalIssues,
      openIssues,
      totalVillas,
      activeOrganizations,
    ] = await Promise.all([
      crmInquiryService.countInquiries({ status: { $in: ['NEW', 'QUALIFIED', 'DEMO_SCHEDULED'] } }),
      platformQuoteService.countQuotes({ status: 'DRAFT' }),
      platformSubscriptionService.countSubscriptions({ status: { $in: ['TRIAL', 'TRIAL_ACTIVE'] } }),
      platformSubscriptionService.countSubscriptions({ status: { $in: ['ACTIVE', 'RENEWED'] } }),
      Organization ? Organization.countDocuments({ isSystemPlatform: { $ne: true } }) : Promise.resolve(0),
      User ? User.countDocuments({ isDeleted: { $ne: true } }) : Promise.resolve(0),
      IssueReport ? IssueReport.countDocuments() : Promise.resolve(0),
      IssueReport ? IssueReport.countDocuments({ status: { $in: ['OPEN', 'IN_PROGRESS', 'PENDING'] } }) : Promise.resolve(0),
      Villa ? Villa.estimatedDocumentCount() : Promise.resolve(0),
      Organization
        ? Organization.countDocuments({ isSystemPlatform: { $ne: true }, status: 'Active' })
        : Promise.resolve(0),
    ]);

    return {
      openEnquiries,
      pendingApprovals,
      activeTrials,
      activeSubscriptions,
      totalOrganizations,
      totalMembers,
      totalIssues,
      openIssues,
      totalVillas,
      activeOrganizations,
    };
  }
}

export default new AdminAnalyticsService();
