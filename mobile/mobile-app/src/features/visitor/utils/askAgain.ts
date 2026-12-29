import type { VillaOption } from '@/src/features/villa/hooks/useVillaResidentOptions';
import { phoneForRequest } from '../hooks/useGateFlats';
import type { WalkInApprovalItem } from '../mocks/visitorMocks';
import type { WalkInBatchGroup } from './groupWalkInsByBatch';

/** How long a host gets to answer before the guard may ask again. The server enforces the same time. */
export const ASK_AGAIN_AFTER_MS = 30_000;

/** The flats still to be asked: those silent, or every flat that has not agreed once the group is denied. */
export const flatsToAsk = (group: WalkInBatchGroup): WalkInApprovalItem[] => {
  if (group.overallStatus === 'APPROVED') return [];
  return group.items.filter((item) =>
    group.overallStatus === 'REJECTED' ? item.status !== 'APPROVED' : item.status === 'PENDING'
  );
};

/** Whole seconds until every one of these flats can be asked again. */
export const secondsToAsk = (items: WalkInApprovalItem[], now: number): number => {
  const last = Math.max(...items.map((item) => new Date(item.askedAt || item.requestTimestamp).getTime() || 0));
  // A phone clock running behind the server must not stretch the wait.
  return Math.ceil(Math.min(ASK_AGAIN_AFTER_MS, Math.max(0, last + ASK_AGAIN_AFTER_MS - now)) / 1000);
};

/** One entry per number, so two requests to the same home show a single button. */
export const residentsToCall = (items: WalkInApprovalItem[], flats: VillaOption[]) => {
  const byPhone = new Map<string, { phone: string; name: string }>();
  for (const item of items) {
    const asked = item.rawLog?.residentId;
    const residentId = asked && typeof asked === 'object' ? asked._id || asked.id : asked;
    const phone = phoneForRequest(flats, item.villaId, residentId ? String(residentId) : undefined);
    if (phone && !byPhone.has(phone)) byPhone.set(phone, { phone, name: item.villaLabel || '' });
  }
  return [...byPhone.values()];
};
