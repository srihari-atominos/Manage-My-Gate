import amenityWaitlistService from './amenityWaitlist.service.js';
import logger from '../../../utils/logger.utils.js';

const INTERVAL_MS = 60 * 1000;

/** Closes unclaimed waiting-list offers and passes the time to the next person in line. */
export class AmenityWaitlistWorker {
  constructor() {
    this.intervalId = null;
    this.running = false;
  }

  initWorker() {
    if (this.intervalId) return;
    this.intervalId = setInterval(async () => {
      if (this.running) return;
      this.running = true;
      try {
        await amenityWaitlistService.sweep();
      } catch (err) {
        logger.error(`[AmenityWaitlistWorker] sweep failed: ${err.message}`);
      } finally {
        this.running = false;
      }
    }, INTERVAL_MS);
    logger.info('[AmenityWaitlistWorker] Initialized');
  }

  stopWorker() {
    if (this.intervalId) clearInterval(this.intervalId);
    this.intervalId = null;
  }
}

export const amenityWaitlistWorker = new AmenityWaitlistWorker();
export default amenityWaitlistWorker;
