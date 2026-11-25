import dockerLogService from './dockerLog.service.js';

export class DockerLogController {
  /**
   * Retrieves monitored Docker containers and retention policies.
   */
  async getContainers(req, res, next) {
    try {
      const data = await dockerLogService.getMonitoredContainers();
      res.success(data, 'Monitored Docker containers retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Retrieves real-time stdout/stderr lines for the specified Docker container.
   */
  async getLogs(req, res, next) {
    try {
      const container = req.query.container || 'nahom-backend';
      const lines = parseInt(req.query.lines, 10) || 100;
      const data = await dockerLogService.getContainerLogs(container, lines);
      res.success(data, 'Docker container logs retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
}

export default new DockerLogController();
