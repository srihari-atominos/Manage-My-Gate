import { WalkInApprovalItem, PassTypeKey } from '../mocks/visitorMocks';
import { maskGovernmentId } from './governmentId';
import apiClient from '../../../services/apiClient';

export function resolveVisitorPhotoUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (/^(https?:|file:|blob:|data:|content:)/i.test(url)) return url;
  const base = String((apiClient as any)?.defaults?.baseURL || '').replace(/\/api\/v1\/?$/, '').replace(/\/+$/, '');
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

/**
 * Pure mapper function converting raw backend VisitorLog objects (WALK_IN)
 * into normalized WalkInApprovalItem objects for resident approval UI rendering.
 */
/** The walk-in list also holds recent history, so only requests still waiting on the host are counted. */
export const countPendingWalkIns = (list?: { status?: string }[] | null): number =>
  (list || []).filter((item) => item?.status === 'PENDING').length;

export const mapBackendWalkInToApprovalItem = (log: any): WalkInApprovalItem => {
  if (!log) {
    return {} as WalkInApprovalItem;
  }

  const rawId = log._id || log.id;
  const id = rawId ? (typeof rawId === 'object' ? String(rawId) : String(rawId)) : '';
  const visitorName = log.snapshot?.visitorName || log.visitorName || 'Walk-In Visitor';

  // Do NOT fabricate or substitute idProofNumber as phone number.
  // Extract phone only if explicit phone field exists in backend payload/snapshot.
  const phone = log.snapshot?.phone || log.phone || '';

  const vehicleNo = log.snapshot?.vehicleNumber || undefined;

  // Derived UI fallbacks used ONLY when backend does not provide explicit values
  const gateName = log.gateName || 'Main gate';
  const purpose = log.purpose || log.snapshot?.purpose || (log.walkIn?.passType ? '' : 'Gate Walk-In Approval Request');
  const passType: PassTypeKey = (log.walkIn?.passType as PassTypeKey) || (log.passType as PassTypeKey) || 'GUEST';

  const createdAtMs = log.createdAt ? new Date(log.createdAt).getTime() : Date.now();
  const waitingDurationMinutes = Math.max(1, Math.floor((Date.now() - createdAtMs) / 60000));

  let status: 'PENDING' | 'APPROVED' | 'REJECTED' = 'PENDING';
  if (log.logStatus === 'INSIDE' || log.logStatus === 'COMPLETED' || log.logStatus === 'APPROVED' || log.logStatus === 'LEFT_AT_GATE') {
    status = 'APPROVED';
  } else if (log.logStatus === 'REJECTED') {
    status = 'REJECTED';
  } else {
    status = 'PENDING';
  }

  const decision = Array.isArray(log.actionHistory)
    ? [...log.actionHistory].reverse().find((a: any) => a?.action === 'APPROVED' || a?.action === 'REJECTED')
    : null;
  const resolvedAt = status === 'PENDING' ? undefined : decision?.occurredAt || log.updatedAt || undefined;

  // The history list sends the villa as `villa`; every other list fills in `villaId`.
  const villaObj = [log.villaId, log.villa].find((v) => v && typeof v === 'object') ?? null;
  const villaUnit = villaObj?.unitNumber || villaObj?.villaNumber || '';
  const villaBlock = villaObj?.blockOrBuilding || villaObj?.block || '';
  const villaLabel = villaUnit
    ? `Villa ${villaUnit}${villaBlock ? ` (${villaBlock})` : ''}`
    : log.villaLabel || undefined;
  const resolvedByName =
    log.resolvedById && typeof log.resolvedById === 'object'
      ? log.resolvedById.name || log.resolvedById.username
      : undefined;

  return {
    id,
    batchId: log.batchId || undefined,
    villaId: villaObj ? String(villaObj._id || villaObj.id || '') : log.villaId ? String(log.villaId) : undefined,
    villaLabel,
    resolvedByName,
    visitorName,
    phone,
    purpose,
    passType,
    gateName,
    waitingDurationMinutes,
    requestTimestamp: log.createdAt || new Date().toISOString(),
    askedAt: log.lastAskedAt || log.createdAt || undefined,
    vehicleNo,
    vehicleType: log.snapshot?.vehicleType || undefined,
    walkIn: log.walkIn?.passType ? log.walkIn : undefined,
    idProofType: log.snapshot?.idProofType || undefined,
    idProofMasked: maskGovernmentId(log.snapshot?.idProofNumber) || undefined,
    photoUrl: resolveVisitorPhotoUrl(log.snapshot?.photoUrl || log.photoUrl || undefined),
    status,
    resolvedAt,
    rawLog: log,
  };
};

export default mapBackendWalkInToApprovalItem;
