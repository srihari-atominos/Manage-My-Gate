import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View } from 'react-native';
import { Hourglass, Check } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/src/utils/i18n';
import type { ApiDailySlot } from '../../services/amenityManagementService';

interface Props {
  fullSlots: ApiDailySlot[];
  joined: Record<string, { id: string; position: number | null }>;
  busyStartUtc: string | null;
  message?: string | null;
  onJoin: (slot: ApiDailySlot) => void;
  onLeave: (slot: ApiDailySlot) => void;
}

/** Fully booked times of the chosen day, each with a button to join (or leave) the waiting list. */
export function WaitlistSection({ fullSlots, joined, busyStartUtc, message, onJoin, onLeave }: Props) {
  const { t } = useTranslation();
  if (!fullSlots.length) return null;

  return (
    <View className="bg-card p-4 rounded-2xl border border-border shadow-2xs gap-3">
      <View className="flex-row items-center gap-2">
        <Icon as={Hourglass} size={15} className="text-warning" />
        <Text className="font-semibold text-sm text-foreground flex-1">
          {t('amenity_waitlist_title', 'Fully booked: join the waiting list')}
        </Text>
      </View>
      <Text variant="muted" className="text-xs">
        {t(
          'amenity_waitlist_hint',
          "If someone cancels, the first person in line is notified and the time is kept for them for 15 minutes."
        )}
      </Text>

      <View className="gap-2">
        {fullSlots.map((slot) => {
          const entry = joined[slot.startUtc];
          const busy = busyStartUtc === slot.startUtc;
          return (
            <View
              key={slot.startUtc}
              className="flex-row items-center justify-between gap-2 rounded-xl border border-border px-3 py-2"
            >
              <View className="flex-1 min-w-0">
                <Text numberOfLines={1} className="text-xs font-bold text-foreground">
                  {slot.label}
                </Text>
                <Text variant="muted" className="text-[0.6875rem]">
                  {entry
                    ? entry.position
                      ? t('amenity_waitlist_position', "You're #{n} in line", { n: entry.position })
                      : t('amenity_waitlist_on', "You're on the list")
                    : t('amenity_waitlist_full', 'Fully booked')}
                </Text>
              </View>
              {entry ? (
                <Button size="sm" variant="outline" onPress={() => onLeave(slot)} loading={busy} disabled={busy}>
                  <View className="flex-row items-center gap-1">
                    <Icon as={Check} size={12} className="text-success" />
                    <Text className="text-xs font-semibold">{t('amenity_waitlist_leave', 'Leave')}</Text>
                  </View>
                </Button>
              ) : (
                <Button size="sm" purpose="book" purposeLabel={t('amenity_waitlist_join', 'Join waitlist')} onPress={() => onJoin(slot)} loading={busy} disabled={busy}>
                  <Text className="text-xs font-semibold text-primary-foreground">
                    {t('amenity_waitlist_join', 'Join waitlist')}
                  </Text>
                </Button>
              )}
            </View>
          );
        })}
      </View>

      {message ? (
        <Text className="text-xs text-foreground" accessibilityLiveRegion="polite">
          {message}
        </Text>
      ) : null}
    </View>
  );
}

export default WaitlistSection;
