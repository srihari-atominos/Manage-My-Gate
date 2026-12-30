import { EventEmitter } from 'events';
import { dispatchWalkInPending, dispatchWalkInResolved, dispatchVisitorLogChanged } from './visitorLog.socket.js';
import notificationService from '../notification/notification.service.js';
import { maskGovernmentId } from '../../utils/governmentId.utils.js';
import logger from '../../utils/logger.utils.js';

/** What the resident decides on. The Aadhaar card images are left out on purpose. */
const walkInMetadata = (walkIn) =>
  walkIn?.passType
    ? {
        walkIn: {
          passType: walkIn.passType,
          visitDate: walkIn.visitDate,
          peopleCount: walkIn.peopleCount,
          provider: walkIn.provider,
          dropOff: walkIn.dropOff,
          orderNumber: walkIn.orderNumber,
          serviceCategory: walkIn.serviceCategory,
          agencyName: walkIn.agencyName,
          validUntil: walkIn.validUntil,
        },
      }
    : {};

class VisitorLogEvents extends EventEmitter {}

const visitorLogEvents = new VisitorLogEvents();

// Hook event to Socket dispatcher
visitorLogEvents.on('walk_in_pending', (log) => {
  logger.info(`Visitor log event bus triggered: walk_in_pending for log ID ${log._id}`);
  dispatchWalkInPending(log);

  if (log.residentId) {
    const recipientId = String(log.residentId?._id || log.residentId);
    const logIdStr = log._id ? log._id.toString() : '';
    const villaLabel = log.villaLabel || (log.villaId?.unitNumber ? `Villa ${log.villaId.unitNumber}` : '');
    const forVilla = villaLabel ? ` for ${villaLabel}` : '';

    notificationService.createNotification({
      recipientId,
      orgId: log.orgId || null,
      senderId: log.guardId,
      title: 'Gate Approval Required',
      body: `Visitor "${log.snapshot?.visitorName || 'Walk-in'}" is ${log.lastAskedAt ? 'still ' : ''}waiting at the gate${forVilla}.`,
      actionUrl: '#/visitor-management?tab=walkin',
      type: 'WARNING',
      // Asking again has to alert again, so each time counts as its own notification.
      dedupKey: `walk-in-pending:${logIdStr}:${recipientId}${log.lastAskedAt ? `:${new Date(log.lastAskedAt).getTime()}` : ''}`,
      metadata: {
        logId: logIdStr,
        visitorLogId: logIdStr,
        entityId: logIdStr,
        batchId: log.batchId || null,
        villaId: log.villaId ? String(log.villaId?._id || log.villaId) : null,
        villaLabel: villaLabel || null,
        type: 'VISITOR_REQUEST',
        visitorName: log.snapshot?.visitorName || 'Walk-in',
        phone: log.snapshot?.phone || '',
        vehicleNumber: log.snapshot?.vehicleNumber || '',
        vehicleType: log.snapshot?.vehicleType || '',
        purpose: log.snapshot?.purpose || '',
        // This also travels through the push services, so never the whole number.
        idProofType: log.snapshot?.idProofType || '',
        idProofMasked: maskGovernmentId(log.snapshot?.idProofNumber),
        askedAgain: Boolean(log.lastAskedAt),
        photoUrl: log.snapshot?.photoUrl || '',
        ...walkInMetadata(log.walkIn),
        gateName: log.gateName || 'Main gate',
        entryType: 'WALK_IN',
        waitingSince: log.createdAt || new Date().toISOString(),
        tripwire: true,
        categoryId: 'GATE_APPROVAL',
        channelId: 'visitors',
        priority: 'high',
      },
    }).catch((err) => {
      logger.error(`Failed to create VMS notification for resident ${recipientId}:`, err);
    });
  }
});

visitorLogEvents.on('walk_in_resolved', (log) => {
  logger.info(`Visitor log event bus triggered: walk_in_resolved for log ID ${log._id}`);
  dispatchWalkInResolved(log);

  // Create a DB notification for the guard to alert them via UI headers/inbox
  if (log.guardId) {
    const isApproved = log.logStatus === 'INSIDE';
    const isLeftAtGate = log.logStatus === 'LEFT_AT_GATE';
    const logIdStr = log._id ? log._id.toString() : '';
    const resolvedById = log.resolvedById?._id || log.resolvedById || log.residentId?._id || log.residentId;
    const resolvedByName = log.resolvedById?.name || log.resolvedById?.username || 'host';
    const villaLabel = log.villaId?.unitNumber ? ` (${`Villa ${log.villaId.unitNumber}`})` : '';

    let notifTitle = isApproved ? 'Walk-in Entry Approved' : 'Walk-in Entry Denied';
    let notifBody = `Walk-in request for visitor "${log.snapshot?.visitorName || 'Walk-in'}"${villaLabel} has been ${isApproved ? 'approved' : 'denied'} by ${resolvedByName}.`;
    let notifType = isApproved ? 'SUCCESS' : 'ERROR';

    if (isLeftAtGate) {
      notifTitle = 'Parcel Deposit Approved: Leave at Gate';
      notifBody = `${resolvedByName} authorized visitor "${log.snapshot?.visitorName || 'Delivery'}"${villaLabel} to leave package in parcel drop box.`;
      notifType = 'INFO';
    }

    notificationService.createNotification({
      recipientId: log.guardId,
      orgId: log.orgId || null,
      senderId: resolvedById,
      title: notifTitle,
      body: notifBody,
      actionUrl: '#/visitor-management?tab=live',
      type: notifType,
      metadata: {
        logId: logIdStr,
        visitorLogId: logIdStr,
        entityId: logIdStr,
        batchId: log.batchId || null,
        resolvedByName,
        type: 'VISITOR_RESOLVED',
        visitorName: log.snapshot?.visitorName || 'Walk-in',
        status: log.logStatus,
        isApproved,
        isLeftAtGate,
      },
    }).catch((err) => {
      logger.error(`Failed to create VMS notification for guard ${log.guardId}:`, err);
    });
  }
});

visitorLogEvents.on('log_created', (log) => {
  logger.info(`Visitor log event bus triggered: log_created for log ID ${log._id}`);
  dispatchVisitorLogChanged(log, 'checked_in');
  if (log.residentId) {
    const logIdStr = log._id ? log._id.toString() : '';
    const visitorName = log.snapshot?.visitorName || 'Guest';
    notificationService.createNotification({
      recipientId: log.residentId,
      orgId: log.orgId || null,
      senderId: log.guardId,
      title: 'Visitor Checked In',
      body: `Visitor "${visitorName}" has checked in and entered the premises.`,
      actionUrl: '/(resident)/visitor/resident-passes',
      type: 'INFO',
      metadata: {
        logId: logIdStr,
        visitorLogId: logIdStr,
        entityId: logIdStr,
        type: 'VISITOR_CHECKED_IN',
        channelId: 'visitors',
        visitorName,
      },
    }).catch((err) => {
      logger.error(`Failed to create VMS check-in notification for resident ${log.residentId}:`, err);
    });
  }
});

visitorLogEvents.on('log_checked_out', (log) => {
  logger.info(`Visitor log event bus triggered: log_checked_out for log ID ${log._id}`);
  dispatchVisitorLogChanged(log, 'checked_out');
  if (log.residentId) {
    const logIdStr = log._id ? log._id.toString() : '';
    const visitorName = log.snapshot?.visitorName || 'Guest';
    notificationService.createNotification({
      recipientId: log.residentId,
      orgId: log.orgId || null,
      senderId: log.guardId,
      title: 'Visitor Checked Out',
      body: `Visitor "${visitorName}" has checked out and departed.`,
      actionUrl: '/(resident)/visitor/resident-passes',
      type: 'INFO',
      metadata: {
        logId: logIdStr,
        visitorLogId: logIdStr,
        entityId: logIdStr,
        type: 'VISITOR_CHECKED_OUT',
        channelId: 'visitors',
        visitorName,
      },
    }).catch((err) => {
      logger.error(`Failed to create VMS checkout notification for resident ${log.residentId}:`, err);
    });
  }
});

export default visitorLogEvents;
