import cron from 'node-cron';
import logger from '../../utils/logger.utils.js';
import { runStoreWatch, isStoreWatchEnabled, describeStoreWatchSetup } from './appUpdate.storeWatch.service.js';

class AppUpdateStoreWatchCron {
  init() {
    if (!isStoreWatchEnabled()) {
      logger.info('[StoreWatch] Automatic update announcements are switched off (APP_UPDATE_STORE_WATCH_ENABLED=false).');
      return;
    }

    const { androidReady } = describeStoreWatchSetup();
    logger.info(
      `[StoreWatch] Watching the App Store every 15 minutes. Google Play: ${
        androidReady ? 'watching' : 'not set up (add GOOGLE_PLAY_SERVICE_ACCOUNT_JSON)'
      }.`
    );

    let running = false;
    cron.schedule('*/15 * * * *', async () => {
      if (running) return;
      running = true;
      try {
        await runStoreWatch();
      } catch (error) {
        logger.error(`[StoreWatch] Run failed: ${error.message}`);
      } finally {
        running = false;
      }
    });
  }
}

export default new AppUpdateStoreWatchCron();
