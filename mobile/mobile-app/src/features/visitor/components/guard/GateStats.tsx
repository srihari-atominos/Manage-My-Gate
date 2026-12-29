import React from 'react';
import { View } from 'react-native';
import { Clock, DoorOpen, History, UserCheck, type LucideIcon } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { PressableScale } from '@/lib/theme/motion';
import { cn } from '@/lib/utils';
import type { TodayEntries } from '@/src/features/visitor/utils/todayEntries';
import { useTranslation } from '@/src/utils/i18n';
import { formatClock } from '@/src/utils/i18n/locale';

interface Props {
  active: number;
  pending: number;
  /** Null while the figures have never loaded. */
  today: TodayEntries | null;
  onActive: () => void;
  onPending: () => void;
  onEntries: () => void;
}

/** Who is inside, how many came today, who came last, and who is still waiting for a flat to answer. */
export function GateStats({ active, pending, today, onActive, onPending, onEntries }: Props) {
  const { t, language } = useTranslation();
  const last = today?.last;
  const lastWho = last ? [last.name, last.villa].filter(Boolean).join(' · ') : undefined;
  return (
    <View className="gap-3">
      <View className="flex-row gap-3">
        <Tile icon={UserCheck} label={t('gate_active_visitors', 'Active visitors')} value={String(active)} onPress={onActive} />
        <Tile
          icon={DoorOpen}
          label={t('gate_today_entries', "Today's entries")}
          value={today ? String(today.count) : '–'}
          onPress={onEntries}
        />
      </View>
      <View className="flex-row gap-3">
        <Tile
          icon={History}
          label={t('gate_last_entry', 'Last entry')}
          value={last ? formatClock(new Date(last.at), language) : '–'}
          detail={lastWho}
          onPress={onEntries}
        />
        <Tile icon={Clock} label={t('pending', 'Pending')} value={String(pending)} onPress={onPending} urgent={pending > 0} />
      </View>
    </View>
  );
}

interface TileProps {
  icon: LucideIcon;
  label: string;
  value: string;
  detail?: string;
  urgent?: boolean;
  onPress: () => void;
}

function Tile({ icon, label, value, detail, urgent = false, onPress }: TileProps) {
  return (
    <PressableScale
      scaleTo={0.96}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[`${label}: ${value}`, detail].filter(Boolean).join(', ')}
      style={{ flex: 1 }}
    >
      <View className={cn('grow gap-2 rounded-3xl p-4', urgent ? 'bg-warning-soft' : 'bg-sunken')}>
        <View className="flex-row items-center justify-between gap-2">
          <Text
            skipTranslate
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
            className="min-w-0 flex-1 text-2xl leading-10 font-extrabold tracking-tight text-foreground"
          >
            {value}
          </Text>
          <View className={cn('size-10 items-center justify-center rounded-full', urgent ? 'bg-warning/20' : 'bg-primary/10')}>
            <Icon as={icon} size={20} className={urgent ? 'text-warning' : 'text-primary-ink'} />
          </View>
        </View>
        <View>
          <Text skipTranslate numberOfLines={2} className="text-sm leading-6 font-semibold text-foreground">{label}</Text>
          {detail ? (
            <Text skipTranslate numberOfLines={1} className="text-xs leading-5 font-medium text-muted-foreground">{detail}</Text>
          ) : null}
        </View>
      </View>
    </PressableScale>
  );
}
