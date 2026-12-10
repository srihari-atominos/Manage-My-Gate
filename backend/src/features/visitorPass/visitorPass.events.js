import { EventEmitter } from 'events';
import { getIO } from '../../config/socket.js';
import notificationService from '../notification/notification.service.js';
import logger from '../../utils/logger.utils.js';

const safeGetIO = () => {
  try {
    return getIO();
  } catch {
    return null;
  }
};

class VisitorPassEvents extends EventEmitter {}

const visitorPassEvents = new VisitorPassEvents();

// 1. Pass Created (e.g. resident created guest invitation or admin issued pass)
visitorPassEvents.on('pass_created', async (pass) => {
  try {
    const io = safeGetIO();
    const passId = pass._id ? String(pass._id) : '';
    const orgId = pass.orgId ? String(pass.orgId) : null;
    const createdById = pass.createdById ? String(pass.createdById?._id || pass.createdById) : null;
    const passType = String(pass.passType || 'GUEST').toUpperCase();
    const visitorName = pass.visitorDetails?.name || (pass.groupGuests && pass.groupGuests[0]?.name) || 'Visitor';

    // Socket real-time broadcast to community guards/org room
    if (io && orgId) {
      io.to(`org:${orgId}`).emit('visitor:pass_created', {
        passId,
        orgId,
        // Lets each phone skip the refetch when the pass is not its own (see useGlobalAppSocket).
        createdById,
        passType: pass.passType,
        visitorName,
        shortKey: pass.shortKey,
      });
    }

    // Pass-type aware title and body (eliminates false "Community Invitation" detection)
    let title = 'Visitor Pass Created';
    let body = `Pass generated for ${visitorName}. Pass code: ${pass.shortKey || 'Active'}`;

    if (passType === 'CAB') {
      const vendor = pass.vehicleDetails?.vendor || 'Cab';
      title = 'Cab Pass Created';
      body = `Pre-clearance pass generated for ${visitorName} (${vendor}). Pass code: ${pass.shortKey || 'Active'}`;
    } else if (passType === 'DELIVERY') {
      const partner = pass.deliveryDetails?.partner || 'Delivery';
      title = 'Delivery Pass Created';
      body = `Delivery pass generated for ${visitorName} (${partner}). Pass code: ${pass.shortKey || 'Active'}`;
    } else if (passType === 'SERVICE') {
      const category = pass.serviceDetails?.category || 'Staff';
      title = 'Staff Pass Created';
      body = `Recurring staff access pass generated for ${visitorName} (${category}). Pass code: ${pass.shortKey || 'Active'}`;
    } else if (passType === 'GROUP' || pass.isGroupPass) {
      const eventName = pass.visitorDetails?.name || 'Group Event';
      title = 'Group Pass Created';
      body = `Group event pass generated for ${eventName}. Pass code: ${pass.shortKey || 'Active'}`;
    } else if (passType === 'GUEST') {
      title = 'Guest Pass Created';
      body = `Guest pass generated for ${visitorName}. Pass code: ${pass.shortKey || 'Active'}`;
    }

    // Deliver notification to creator / resident confirming pass creation
    if (createdById && orgId) {
      const dedupKey = `pass_created:${passId}:${createdById}`;
      await notificationService.createNotification({
        recipientId: createdById,
        orgId,
        title,
        body,
        actionUrl: '/(resident)/visitor/resident-passes',
        type: 'INFO',
        metadata: {
          passId,
          orgId,
          passType: pass.passType,
          shortKey: pass.shortKey,
          type: 'VISITOR_PASS_CREATED',
          channelId: 'visitors',
          visitorName,
        },
        dedupKey,
      }).catch((err) => logger.warn(`[VisitorPass Events] Failed to create pass notification: ${err.message}`));
    }
  } catch (err) {
    logger.error(`[VisitorPass Events] Error handling pass_created: ${err.message}`);
  }
});

// 2. Pass Revoked (e.g. resident or guard cancelled pass)
visitorPassEvents.on('pass_revoked', async (pass) => {
  try {
    const io = safeGetIO();
    const passId = pass._id ? String(pass._id) : '';
    const orgId = pass.orgId ? String(pass.orgId) : null;
    const createdById = pass.createdById ? String(pass.createdById?._id || pass.createdById) : null;
    const visitorName = pass.visitorDetails?.name || 'Visitor';

    if (io && orgId) {
      io.to(`org:${orgId}`).emit('visitor:pass_revoked', {
        passId,
        orgId,
        createdById,
        visitorName,
      });
    }

    if (createdById && orgId) {
      const dedupKey = `pass_revoked:${passId}:${createdById}`;
      await notificationService.createNotification({
        recipientId: createdById,
        orgId,
        title: 'Visitor Pass Revoked',
        body: `The visitor pass for ${visitorName} has been revoked.`,
        actionUrl: '/(resident)/visitor/resident-passes',
        type: 'WARNING',
        metadata: {
          passId,
          orgId,
          passType: pass.passType,
          type: 'VISITOR_PASS_REVOKED',
          channelId: 'visitors',
          visitorName,
        },
        dedupKey,
      }).catch((err) => logger.warn(`[VisitorPass Events] Failed to create pass revoked notification: ${err.message}`));
    }
  } catch (err) {
    logger.error(`[VisitorPass Events] Error handling pass_revoked: ${err.message}`);
  }
});

// 3. Pass Updated (e.g. consumed / used at gate)
visitorPassEvents.on('pass_updated', async (pass) => {
  try {
    const io = safeGetIO();
    const passId = pass._id ? String(pass._id) : '';
    const orgId = pass.orgId ? String(pass.orgId) : null;

    if (io && orgId) {
      const owner = pass.createdById?._id || pass.createdById;
      io.to(`org:${orgId}`).emit('visitor:pass_updated', {
        passId,
        orgId,
        createdById: owner ? String(owner) : null,
        status: pass.status,
        usedCount: pass.usedCount,
      });
    }
  } catch (err) {
    logger.error(`[VisitorPass Events] Error handling pass_updated: ${err.message}`);
  }
});

export default visitorPassEvents;
