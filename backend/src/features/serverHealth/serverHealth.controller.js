import serverHealthService from './serverHealth.service.js';

class ServerHealthController {
  async getCurrent(req, res, next) {
    try {
      const data = await serverHealthService.getCurrentHealth();
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
}

export default new ServerHealthController();
