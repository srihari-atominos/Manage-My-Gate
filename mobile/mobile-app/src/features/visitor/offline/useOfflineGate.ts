import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import * as Crypto from 'expo-crypto';
import visitorService from '../services/visitorService';
import { useNetworkStatus } from '@/src/features/network/NetworkRecoveryProvider';
import { getNetworkStatus } from '@/src/services/networkStatus';
import {
  type GateRoster,
  type RosterPass,
  ROSTER_REFRESH_MS,
  findInRoster,
  isRosterUsable,
  loadRoster,
  offlineEntryFailure,
  recordOfflineUse,
  saveRoster,
} from './gateRoster';
import { queueGateCheckin } from './gateCheckinQueue';

export type OfflineLookup =
  | { kind: 'found'; pass: RosterPass; failure: string | null; savedAt: number }
  | { kind: 'not_found'; savedAt: number }
  | { kind: 'no_list' };

/** True when the gate cannot reach the server right now (no network, server down, maintenance). */
export const isGateOfflineNow = () => {
  const s = getNetworkStatus();
  // A slow answer ('timeout') is still worth trying online; only a dead link skips the server.
  return !s.isOnline || s.issue === 'backend_unavailable' || s.issue === 'maintenance';
};

/**
 * Offline gate mode for the guard console: keeps today's pass list on the phone (refreshed every
 * 10 minutes while online), checks passes against it when the server cannot be reached, and saves
 * offline admissions to be sent when the connection returns.
 */
export const useOfflineGate = (orgId?: string | null) => {
  const network = useNetworkStatus();
  const user = useSelector((state: any) => state?.auth?.user);
  const userId = String(user?.id || user?._id || '');
  const healthy = network.isOnline && !network.issue;
  const [roster, setRoster] = useState<GateRoster | null>(null);

  useEffect(() => {
    if (!orgId) return;
    loadRoster(orgId).then(setRoster);
  }, [orgId]);

  const refresh = useCallback(async () => {
    if (!orgId) return;
    try {
      const res: any = await visitorService.getGateRoster();
      const body = res?.data && res?.success !== undefined ? res.data : res;
      if (body && Array.isArray(body.passes)) setRoster(await saveRoster(orgId, body));
    } catch {
      // keep the previous list
    }
  }, [orgId]);

  useEffect(() => {
    if (!orgId || !healthy) return;
    refresh();
    const timer = setInterval(refresh, ROSTER_REFRESH_MS);
    return () => clearInterval(timer);
  }, [orgId, healthy, refresh, network.recoveredAt]);

  const lookupOffline = useCallback(
    async (code: string): Promise<OfflineLookup> => {
      if (!orgId) return { kind: 'no_list' };
      const list = (await loadRoster(orgId)) || roster;
      if (!isRosterUsable(list)) return { kind: 'no_list' };
      const pass = findInRoster(list, { code, passId: code });
      if (!pass) return { kind: 'not_found', savedAt: list!.savedAt };
      return { kind: 'found', pass, failure: offlineEntryFailure(pass), savedAt: list!.savedAt };
    },
    [orgId, roster]
  );

  const admitOffline = useCallback(
    async ({ passId, gateName }: { passId: string; gateName?: string }) => {
      if (!orgId || !userId) throw new Error('Sign in again to record offline entries.');
      await queueGateCheckin({
        id: Crypto.randomUUID(),
        passId,
        gateName,
        occurredAt: new Date().toISOString(),
        userId,
        orgId,
      });
      await recordOfflineUse(orgId, passId);
      setRoster(await loadRoster(orgId));
    },
    [orgId, userId]
  );

  return { isOffline: !healthy, roster, refresh, lookupOffline, admitOffline };
};

export default useOfflineGate;
