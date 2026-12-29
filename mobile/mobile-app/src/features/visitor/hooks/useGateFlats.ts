import { useCallback, useEffect, useState } from 'react';
import villaService from '@/src/features/villa/services/villaService';
import { toVillaOption, type VillaOption } from '@/src/features/villa/hooks/useVillaResidentOptions';

// Kept for the session so the flat list still opens when the connection drops.
let cached: { orgId: string; flats: VillaOption[] } | null = null;

/**
 * Every flat of the community. The shared villa store is not used: searching in
 * another screen replaces its list, and a guard would then see only some flats.
 */
export function useGateFlats(orgId?: string | null) {
  const [flats, setFlats] = useState<VillaOption[]>(cached && cached.orgId === orgId ? cached.flats : []);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      const all: VillaOption[] = [];
      for (let page = 1; page <= 10; page += 1) {
        const res: any = await villaService.fetchVillas({ page, limit: 200 });
        const body = res?.success !== undefined ? res : res?.data ?? res;
        const list = [body?.data, body?.villas, body?.data?.villas, body?.data?.data, body].find(Array.isArray) || [];
        all.push(...list.map(toVillaOption));
        const totalPages = body?.pagination?.totalPages ?? body?.data?.pagination?.totalPages ?? 1;
        if (page >= totalPages) break;
      }
      cached = { orgId, flats: all };
      setFlats(all);
    } catch {
      // keep the list already loaded
    }
  }, [orgId]);

  useEffect(() => {
    if (cached?.orgId === orgId) setFlats(cached!.flats);
    else setFlats([]);
    void load();
  }, [orgId, load]);

  return { flats, reload: load };
}

/** The number to call about a request: the resident who was asked, otherwise the flat's first listed resident. */
export function phoneForRequest(flats: VillaOption[], villaId?: string, residentId?: string): string | undefined {
  const flat = flats.find((f) => f.id === villaId);
  const asked = (flat ? [flat] : flats).flatMap((f) => f.residents).find((r) => r.id === residentId);
  return asked?.phone || flat?.residents.find((r) => r.phone)?.phone;
}
