import visitorService from '../services/visitorService';
import { enqueueAction, registerQueueHandler, type QueuedAction, type QueueOutcome } from '@/src/services/offlineQueue';
import { isMaintenanceResponse, isTransientFailure } from '@/src/services/requestResilience';

export const GATE_CHECKIN = 'gate:checkin';

/** Sends an offline gate entry. The server records it even if the pass changed meanwhile (flagged). */
export const sendQueuedCheckin = async (action: QueuedAction): Promise<QueueOutcome> => {
  try {
    await visitorService.processPreApproved({ ...action.payload, clientRequestId: action.id, offline: true });
    return 'sent';
  } catch (error: any) {
    if (isTransientFailure(error) || isMaintenanceResponse(error) || error?.response?.status === 429) return 'retry';
    return 'drop';
  }
};

registerQueueHandler(GATE_CHECKIN, sendQueuedCheckin);

export const queueGateCheckin = (params: {
  id: string;
  passId: string;
  gateName?: string;
  occurredAt: string;
  userId: string;
  orgId: string;
}) =>
  enqueueAction({
    id: params.id,
    kind: GATE_CHECKIN,
    payload: { passId: params.passId, gateName: params.gateName, occurredAt: params.occurredAt },
    userId: params.userId,
    orgId: params.orgId,
  });
