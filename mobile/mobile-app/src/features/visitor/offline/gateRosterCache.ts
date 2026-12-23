import apiClient from '@/src/services/apiClient';
import storage from '@/src/utils/storage';

export interface CachedGatePass {
  passId: string;
  codes: string[];
  passType: string;
  status: string;
  purpose?: string | null;
  visitorName?: string | null;
  vehicleNumber?: string | null;
  hostId?: string | null;
  validity?: {
    startDate?: string;
    endDate?: string;
  };
  usageLimit?: number;
}

interface GateRosterSnapshot {
  lastSyncedAt: string | null;
  passesById: Record<string, CachedGatePass>;
}

const STORAGE_PREFIX = 'nahom_gate_roster_v1_';
const memoryCache = new Map<string, GateRosterSnapshot>();
const codeIndexCache = new Map<string, Map<string, string>>();

const keyFor = (orgId: string) => `${STORAGE_PREFIX}${orgId}`;

const rebuildCodeIndex = (orgId: string, passesById: Record<string, CachedGatePass>) => {
  const index = new Map<string, string>();
  for (const pass of Object.values(passesById)) {
    if (!pass?.passId) continue;
    index.set(String(pass.passId).toUpperCase(), pass.passId);
    for (const code of pass.codes || []) {
      const norm = String(code || '').trim().toUpperCase();
      if (norm) index.set(norm, pass.passId);
    }
  }
  codeIndexCache.set(orgId, index);
};

export const loadGateRosterCache = async (orgId: string): Promise<GateRosterSnapshot> => {
  if (!orgId) return { lastSyncedAt: null, passesById: {} };
  const existing = memoryCache.get(orgId);
  if (existing) return existing;

  try {
    const raw = await storage.getItem(keyFor(orgId));
    if (raw) {
      const parsed = JSON.parse(raw) as GateRosterSnapshot;
      if (parsed && typeof parsed.passesById === 'object') {
        memoryCache.set(orgId, parsed);
        rebuildCodeIndex(orgId, parsed.passesById);
        return parsed;
      }
    }
  } catch {
    // Corrupted cache falls back cleanly to empty snapshot
  }

  const empty: GateRosterSnapshot = { lastSyncedAt: null, passesById: {} };
  memoryCache.set(orgId, empty);
  rebuildCodeIndex(orgId, {});
  return empty;
};

/**
 * Applies a full or delta gate-roster payload from `GET /visitor-passes/gate-roster`
 * and persists the updated snapshot for offline QR/code verification.
 */
export const applyGateRosterResponse = async (
  orgId: string,
  payload: {
    generatedAt?: string;
    delta?: boolean;
    passes?: CachedGatePass[];
    removedPassIds?: string[];
  }
): Promise<GateRosterSnapshot> => {
  const current = await loadGateRosterCache(orgId);
  const nextMap: Record<string, CachedGatePass> = payload.delta ? { ...current.passesById } : {};

  for (const removedId of payload.removedPassIds || []) {
    delete nextMap[String(removedId)];
  }
  for (const pass of payload.passes || []) {
    if (pass?.passId) {
      nextMap[String(pass.passId)] = pass;
    }
  }

  const updated: GateRosterSnapshot = {
    lastSyncedAt: payload.generatedAt || new Date().toISOString(),
    passesById: nextMap,
  };
  memoryCache.set(orgId, updated);
  rebuildCodeIndex(orgId, nextMap);

  try {
    await storage.setItem(keyFor(orgId), JSON.stringify(updated));
  } catch {
    // Storage quota failure must not break in-memory offline lookup
  }

  return updated;
};

/**
 * Fetches either the full active gate roster (first sync) or only delta changes since `lastSyncedAt`.
 */
export const syncGateRosterDelta = async (orgId: string): Promise<GateRosterSnapshot | null> => {
  if (!orgId) return null;
  const current = await loadGateRosterCache(orgId);
  const params = current.lastSyncedAt ? { since: current.lastSyncedAt } : undefined;
  const res: any = await apiClient.get('/visitor-passes/gate-roster', { params });
  const body = res?.data?.data || res?.data || res;
  if (!body || !Array.isArray(body.passes)) return current;
  return applyGateRosterResponse(orgId, body);
};

/**
 * Fast (<5ms) offline pass lookup by 6-digit pass code or passId.
 * Returns null if not found or outside the pass validity window.
 */
export const lookupOfflineGatePass = async (
  orgId: string,
  codeOrPassId: string,
  nowMs: number = Date.now()
): Promise<CachedGatePass | null> => {
  if (!orgId || !codeOrPassId) return null;
  const snapshot = await loadGateRosterCache(orgId);
  const index = codeIndexCache.get(orgId);
  const normalized = String(codeOrPassId).trim().replace(/^PASS-?/i, '').toUpperCase();
  const passId = index?.get(normalized) || index?.get(String(codeOrPassId).trim().toUpperCase());
  if (!passId) return null;

  const pass = snapshot.passesById[passId];
  if (!pass) return null;
  if (pass.status !== 'ACTIVE' && pass.status !== 'PENDING') return null;

  const endMs = pass.validity?.endDate ? new Date(pass.validity.endDate).getTime() : null;
  if (endMs !== null && !Number.isNaN(endMs) && nowMs > endMs) return null;

  return pass;
};

export const __clearGateRosterMemoryForTests = () => {
  memoryCache.clear();
  codeIndexCache.clear();
};
