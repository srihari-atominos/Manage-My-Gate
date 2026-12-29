import React from 'react';
import { Pressable, View } from 'react-native';
import { ChevronRight, CircleX, Clock, LogIn, LogOut, Package, type LucideIcon } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { logTime, unitOf, type EntryLog } from '@/src/features/visitor/utils/todayEntries';
import { useTranslation } from '@/src/utils/i18n';
import { formatClock, localeFor } from '@/src/utils/i18n/locale';

const LOOK: Record<string, { icon: LucideIcon; tile: string; ink: string; key: string; label: string }> = {
  INSIDE: { icon: LogIn, tile: 'bg-success-soft', ink: 'text-success', key: 'gate_log_inside', label: 'Inside' },
  COMPLETED: { icon: LogOut, tile: 'bg-muted', ink: 'text-muted-foreground', key: 'gate_log_left', label: 'Checked out' },
  PENDING: { icon: Clock, tile: 'bg-warning-soft', ink: 'text-warning', key: 'pending', label: 'Pending' },
  REJECTED: { icon: CircleX, tile: 'bg-danger-soft', ink: 'text-danger', key: 'gate_log_denied', label: 'Denied' },
  LEFT_AT_GATE: { icon: Package, tile: 'bg-info-soft', ink: 'text-info', key: 'gate_log_parcel', label: 'Left at gate' },
};

interface Props {
  /** Null while they have never loaded. */
  logs: EntryLog[] | null;
  onViewMore: () => void;
}

/** One person at the gate: who, which villa, what happened, and when. */
export function LogRow({ log, when }: { log: EntryLog; when: string }) {
  const { t } = useTranslation();
  const look = LOOK[log.logStatus || ''] ?? LOOK.PENDING;
  return (
    <View className="min-h-16 flex-row items-center gap-3 py-3">
      <View className={cn('size-11 items-center justify-center rounded-full', look.tile)}>
        <Icon as={look.icon} size={20} className={look.ink} />
      </View>
      <View className="min-w-0 flex-1">
        <Text skipTranslate numberOfLines={1} className="text-base leading-7 font-semibold text-foreground">
          {log.snapshot?.visitorName || t('gate_visitor', 'Visitor')}
        </Text>
        <Text skipTranslate numberOfLines={1} className="text-sm leading-6 font-medium text-muted-foreground">
          {[unitOf(log), t(look.key, look.label)].filter(Boolean).join(' · ')}
        </Text>
      </View>
      {when ? (
        <Text skipTranslate className="shrink-0 text-right text-sm leading-6 font-semibold text-foreground">{when}</Text>
      ) : null}
    </View>
  );
}

/** The last few people at the gate. */
export function RecentLogs({ logs, onViewMore }: Props) {
  const { t, language } = useTranslation();
  const when = (iso: string) => {
    const date = new Date(iso);
    return date.toDateString() === new Date().toDateString()
      ? formatClock(date, language)
      : date.toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short' });
  };

  return (
    <View>
      <View className="min-h-touch flex-row items-center justify-between gap-3">
        <Text
          skipTranslate
          accessibilityRole="header"
          numberOfLines={1}
          className="min-w-0 flex-1 text-base leading-7 font-bold tracking-tight text-foreground"
        >
          {t('gate_recent_logs', 'Recent logs')}
        </Text>
        <Pressable
          onPress={onViewMore}
          accessibilityRole="button"
          className="min-h-touch flex-row items-center gap-1 active:opacity-70"
        >
          <Text skipTranslate className="text-sm leading-6 font-semibold text-primary-ink">
            {t('gate_view_more', 'View more')}
          </Text>
          <Icon as={ChevronRight} size={16} className="text-primary-ink" />
        </Pressable>
      </View>

      {logs?.length ? (
        logs.map((log, index) => {
          const time = logTime(log);
          return (
            <Pressable
              key={log._id || index}
              onPress={onViewMore}
              accessibilityRole="button"
              className={cn('active:opacity-70', index < logs.length - 1 && 'border-b border-border')}
            >
              <LogRow log={log} when={time ? when(time) : ''} />
            </Pressable>
          );
        })
      ) : (
        <View className="rounded-3xl bg-sunken p-4">
          <Text skipTranslate className="text-sm leading-6 font-medium text-muted-foreground">
            {logs ? t('gate_no_logs', 'No visitor logs yet') : t('loading', 'Loading...')}
          </Text>
        </View>
      )}
    </View>
  );
}
