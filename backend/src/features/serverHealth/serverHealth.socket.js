import { getIO } from '../../config/socket.js';
import serverHealthEvents from './serverHealth.events.js';

const PLATFORM_ADMIN_ROOM = 'role:PlatformAdmin';

export function initServerHealthSocket() {
  serverHealthEvents.on('serverHealth:metrics', (payload) => {
    try {
      const io = getIO();
      if (io) {
        io.to(PLATFORM_ADMIN_ROOM).emit('server-health:metrics', payload);
      }
    } catch {
      // Swallow socket transmission errors so network drops never crash the app
    }
  });

  serverHealthEvents.on('serverHealth:diskAlert', (alertPayload) => {
    try {
      const io = getIO();
      if (io) {
        io.to(PLATFORM_ADMIN_ROOM).emit('server-health:disk-alert', alertPayload);
      }
    } catch {
      // Swallow socket transmission errors
    }
  });
}
