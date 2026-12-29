import visitorService from '../services/visitorService';
import { enqueueAction, registerQueueHandler, type QueuedAction, type QueueOutcome } from '@/src/services/offlineQueue';
import { isMaintenanceResponse, isTransientFailure } from '@/src/services/requestResilience';

export const GATE_WALKIN = 'gate:walkin';

/** Past this, the visitor has gone and the resident should not be asked about them. */
export const WALKIN_MAX_AGE_MS = 30 * 60_000;

const listOf = (res: any): any[] => {
  const body = res?.success !== undefined ? res : res?.data;
  const list = body?.data ?? body;
  return Array.isArray(list) ? list : [];
};

/**
 * The server has no repeat check for walk-ins. If an earlier try got through but its
 * answer was lost, the request is already on the board and must not be sent again.
 */
const alreadyReceived = async (action: QueuedAction): Promise<boolean> => {
  if ((action.attempts === 0 && !action.payload?.maybeSent) || !action.orgId) return false;
  const since = new Date(action.createdAt - 60_000).toISOString();
  const board = listOf(await visitorService.getWalkInBoard(action.orgId, since));
  const villaId = action.payload?.destinations?.[0]?.villaId;
  const phone = String(action.payload?.snapshot?.phone || '').replace(/\D/g, '').slice(-10);
  return board.some(
    (log) =>
      String(log?.villaId?._id || log?.villaId || '') === String(villaId) &&
      String(log?.snapshot?.phone || '').replace(/\D/g, '').slice(-10) === phone
  );
};

export const sendQueuedWalkIn = async (action: QueuedAction): Promise<QueueOutcome> => {
  if (Date.now() - action.createdAt > WALKIN_MAX_AGE_MS) return 'drop';
  try {
    if (await alreadyReceived(action)) return 'sent';
    const { maybeSent: _maybeSent, ...request } = action.payload;
    await visitorService.initiateWalkIn(request);
    return 'sent';
  } catch (error: any) {
    if (isTransientFailure(error) || isMaintenanceResponse(error) || error?.response?.status === 429) return 'retry';
    return 'drop';
  }
};

registerQueueHandler(GATE_WALKIN, sendQueuedWalkIn);

/** Set `payload.maybeSent` when a first try was made and its answer never came back. */
export const queueWalkIn = (params: { id: string; payload: any; userId: string; orgId: string }) =>
  enqueueAction({ ...params, kind: GATE_WALKIN });
