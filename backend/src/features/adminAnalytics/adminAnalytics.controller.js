import adminAnalyticsService from './adminAnalytics.service.js';

class AdminAnalyticsController {
  /**
   * High-performance endpoint for Super Admin Dashboard stats
   * GET /api/admin-analytics/dashboard
   */
  async getDashboardStats(req, res, next) {
    try {
      const data = await adminAnalyticsService.getDashboardStats();
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
}

export default new AdminAnalyticsController();
