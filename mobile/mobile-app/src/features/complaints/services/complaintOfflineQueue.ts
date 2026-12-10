import complaintService from './complaintService';
import { enqueueAction, registerQueueHandler, type QueuedAction, type QueueOutcome } from '@/src/services/offlineQueue';
import { isMaintenanceResponse, isTransientFailure } from '@/src/services/requestResilience';

export const COMPLAINT_CREATE = 'complaint:create';

export type LocalAttachment = { uri: string; name?: string; type?: string };

/** Whether a failed send should wait for the connection (true) or is refused for good (false). */
export const isRetryableSendError = (error: any) =>
  isTransientFailure(error) || isMaintenanceResponse(error) || error?.response?.status === 429 || error?.response?.status === 408;

const uploadLocal = async (files: LocalAttachment[]) => {
  if (files.length === 0) return [] as string[];
  const formData = new FormData();
  files.forEach((f, i) => {
    formData.append('attachments', {
      uri: f.uri,
      name: f.name || `photo_${Date.now()}_${i}.jpg`,
      type: f.type || 'image/jpeg',
    } as any);
  });
  const res: any = await complaintService.uploadAttachments(formData);
  const urls = res?.data || res || [];
  return Array.isArray(urls) ? urls : [urls];
};

/** Sends one queued complaint: photos first, then the complaint with the same clientRequestId. */
export const sendQueuedComplaint = async (action: QueuedAction): Promise<QueueOutcome> => {
  const { complaint, localAttachments = [] } = action.payload || {};
  try {
    const uploaded = await uploadLocal(localAttachments);
    await complaintService.create({
      ...complaint,
      attachments: [...(complaint?.attachments || []), ...uploaded],
      clientRequestId: action.id,
    });
    return 'sent';
  } catch (error) {
    return isRetryableSendError(error) ? 'retry' : 'drop';
  }
};

registerQueueHandler(COMPLAINT_CREATE, sendQueuedComplaint);

export const queueComplaint = (params: {
  clientRequestId: string;
  complaint: any;
  localAttachments: LocalAttachment[];
  userId: string;
  orgId: string | null;
}) =>
  enqueueAction({
    id: params.clientRequestId,
    kind: COMPLAINT_CREATE,
    payload: { complaint: params.complaint, localAttachments: params.localAttachments },
    userId: params.userId,
    orgId: params.orgId,
  });
