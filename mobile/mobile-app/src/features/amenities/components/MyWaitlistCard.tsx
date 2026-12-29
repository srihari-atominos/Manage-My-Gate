import { Icon } from '@/components/ui/icon';
import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Hourglass } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/src/utils/i18n';
import { amenityManagementService, type ApiWaitlistEntry } from '../services/amenityManagementService';

/**
 * The resident's waiting-list entries: their place in line, and a Book now button while a freed time is
 * being held for them. Renders nothing when they are not waiting for anything.
 */
export function MyWaitlistCard() {
  const { t } = useTranslation();
  const router = useRouter();
  const [entries, setEntries] = useState<ApiWaitlistEntry[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());

  const load = useCallback(async () => {
    try {
      const res: any = await amenityManagementService.getMyWaitlist();
      const list = res?.data ?? res;
      setEntries(Array.isArray(list) ? list : []);
    } catch {
      /* optional card: keep what is shown */
    }
  }, []);

  // Load once, then keep fresh: a place in line or a freed time can change while the screen is open
  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [load]);

  // Tick for the offer countdown
  const hasOffer = entries.some((e) => e.status === 'OFFERED');
  useEffect(() => {
    if (!hasOffer) return;
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, [hasOffer]);

  const leave = async (entry: ApiWaitlistEntry) => {
    setBusyId(entry.id);
    try {
      await amenityManagementService.leaveWaitlist(entry.id);
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const bookNow = (entry: ApiWaitlistEntry) => {
    const start = new Date(entry.startDateTime);
    const date = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
    router.navigate({
      pathname: '/(resident)/amenities/booking/[id]' as any,
      params: { id: entry.facilityId, date, slot: start.toISOString(), payOnline: '1' },
    });
  };

  const visible = entries.filter(
    (e) => e.status === 'WAITING' || (e.status === 'OFFERED' && (!e.offerExpiresAt || new Date(e.offerExpiresAt).getTime() > now))
  );
  if (visible.length === 0) return null;

  return (
    <View className="bg-card border border-warning/30 rounded-2xl p-3 gap-2">
      <View className="flex-row items-center gap-2">
        <Icon as={Hourglass} size={15} className="text-warning" />
        <Text className="text-sm font-bold text-foreground">{t('amenity_my_waitlist', 'My waiting list')}</Text>
      </View>
      {visible.map((entry) => {
        const offered = entry.status === 'OFFERED';
        const minsLeft = entry.offerExpiresAt
          ? Math.max(1, Math.ceil((new Date(entry.offerExpiresAt).getTime() - now) / 60000))
          : null;
        return (
          <View key={entry.id} className="flex-row items-center justify-between gap-2 rounded-xl border border-border px-3 py-2">
            <View className="flex-1 min-w-0">
              <Text numberOfLines={1} className="text-xs font-bold text-foreground">
                {entry.facilityName}
              </Text>
              <Text numberOfLines={1} variant="muted" className="text-[0.6875rem]">
                {entry.windowLabel}
              </Text>
              <Text className={`text-[0.6875rem] font-semibold ${offered ? 'text-success' : 'text-muted-foreground'}`}>
                {offered
                  ? t('amenity_waitlist_offer', 'Free now! Held for you for {n} min', { n: minsLeft ?? 15 })
                  : entry.position
                    ? t('amenity_waitlist_position', "You're #{n} in line", { n: entry.position })
                    : t('amenity_waitlist_on', "You're on the list")}
              </Text>
            </View>
            {offered ? (
              <Button size="sm" purpose="book" purposeLabel={t('amenity_waitlist_book_now', 'Book now')} onPress={() => bookNow(entry)}>
                <Text className="text-xs font-semibold text-primary-foreground">{t('amenity_waitlist_book_now', 'Book now')}</Text>
              </Button>
            ) : (
              <Button size="sm" variant="outline" onPress={() => leave(entry)} loading={busyId === entry.id} disabled={busyId === entry.id}>
                <Text className="text-xs font-semibold">{t('amenity_waitlist_leave', 'Leave')}</Text>
              </Button>
            )}
          </View>
        );
      })}
    </View>
  );
}

export default MyWaitlistCard;
