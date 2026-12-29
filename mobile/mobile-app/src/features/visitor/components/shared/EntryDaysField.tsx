import React, { useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import { CalendarRange, LogIn, Minus, Plus, Repeat, type LucideIcon } from 'lucide-react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { haptics } from '@/lib/theme/haptics';
import { PressableScale } from '@/lib/theme/motion';
import { cn } from '@/lib/utils';
import { addDays, fromDateKey } from '@/src/features/visitor/utils/calendar';
import { useTranslation } from '@/src/utils/i18n';
import { localeFor } from '@/src/utils/i18n/locale';

export type EntryMode = 'SINGLE' | 'MULTIPLE';
/** The server allows a gate guest pass no longer than this. */
export const MAX_GUEST_DAYS = 30;
const QUICK_DAYS = [1, 3, 7, 15, 30];

const MODES: { mode: EntryMode; icon: LucideIcon; label: [string, string]; note: [string, string] }[] = [
  { mode: 'SINGLE', icon: LogIn, label: ['entry_single', 'Single Entry'], note: ['entry_single_note', 'Comes in once'] },
  { mode: 'MULTIPLE', icon: Repeat, label: ['entry_multiple', 'Multiple Entry'], note: ['entry_multiple_note', 'Comes and goes'] },
];

/** The last day of a pass; the first day counts. */
export const lastDayOf = (firstDay: Date, days: number) => addDays(firstDay, days - 1);

interface Props {
  mode: EntryMode;
  days: number;
  onChange: (change: { entryMode?: EntryMode; days?: number }) => void;
  /** First day, "2026-12-29". */
  firstDay: string;
  /** At the gate one entry is used up at once, so only a multiple-entry pass has days to choose. */
  singleIsToday?: boolean;
  /** `brand` marks the choice in orange, `ink` in the text colour. */
  accent?: 'brand' | 'ink';
  disabled?: boolean;
}

/** How often a guest may come in, and for how many days. */
export function EntryDaysField({ mode, days, onChange, firstDay, singleIsToday = false, accent = 'brand', disabled = false }: Props) {
  const { t, language } = useTranslation();
  const chosen = accent === 'brand'
    ? { box: 'border-primary bg-primary/10', icon: 'text-primary-ink', tile: 'bg-primary/15', chip: 'border-primary bg-primary', chipText: 'text-primary-foreground' }
    : { box: 'border-foreground bg-foreground/[0.05]', icon: 'text-foreground', tile: 'bg-foreground/10', chip: 'border-chip bg-chip', chipText: 'text-chip-foreground' };
  const showDays = !(singleIsToday && mode === 'SINGLE');
  const until = lastDayOf(fromDateKey(firstDay), days).toLocaleDateString(localeFor(language), {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  });
  const setDays = (next: number) => {
    const allowed = Math.min(MAX_GUEST_DAYS, Math.max(1, next));
    if (allowed === days) return;
    haptics.tap();
    onChange({ days: allowed });
  };

  return (
    <View className="gap-4">
      <View className="gap-2">
        <Text skipTranslate className="text-sm leading-6 font-semibold text-foreground">{t('entry_label', 'Entry')}</Text>
        <View className="flex-row gap-3" accessibilityRole="radiogroup">
          {MODES.map((item) => {
            const selected = item.mode === mode;
            return (
              <PressableScale
                key={item.mode}
                onPress={() => {
                  haptics.tap();
                  onChange({ entryMode: item.mode });
                }}
                disabled={disabled}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected, disabled }}
                accessibilityLabel={`${t(...item.label)}. ${t(...item.note)}`}
                testID={`entry-${item.mode.toLowerCase()}`}
                style={{ flex: 1 }}
              >
                <View className={cn('min-h-24 grow justify-between gap-2 rounded-2xl border bg-card p-3', selected ? chosen.box : 'border-input')}>
                  <View className={cn('h-10 w-10 items-center justify-center rounded-xl', selected ? chosen.tile : 'bg-muted')}>
                    <Icon as={item.icon} size={20} className={selected ? chosen.icon : 'text-muted-foreground'} />
                  </View>
                  <View>
                    <Text skipTranslate className="text-base leading-7 font-bold text-foreground">{t(...item.label)}</Text>
                    <Text skipTranslate className="text-xs leading-5 font-medium text-muted-foreground">{t(...item.note)}</Text>
                  </View>
                </View>
              </PressableScale>
            );
          })}
        </View>
      </View>

      {showDays ? (
        <View className="gap-3 rounded-2xl border border-input bg-card p-3">
          <View className="flex-row items-center gap-3">
            <Text skipTranslate className="min-w-0 flex-1 text-sm leading-6 font-semibold text-foreground">
              {t('entry_days', 'Number of days')}
            </Text>
            <StepButton icon={Minus} label={t('entry_day_less', 'One day less')} onPress={() => setDays(days - 1)} disabled={disabled || days <= 1} />
            <DayCount days={days} />
            <StepButton icon={Plus} label={t('entry_day_more', 'One day more')} onPress={() => setDays(days + 1)} disabled={disabled || days >= MAX_GUEST_DAYS} />
          </View>
          <View className="flex-row gap-2">
            {QUICK_DAYS.map((quick) => {
              const selected = quick === days;
              return (
                <Pressable
                  key={quick}
                  onPress={() => setDays(quick)}
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={t('entry_days_count', '{count} days', { count: quick })}
                  className={cn('min-h-11 flex-1 items-center justify-center rounded-full border active:opacity-80', selected ? chosen.chip : 'border-border bg-muted')}
                >
                  <Text skipTranslate className={cn('text-sm leading-6 font-bold', selected ? chosen.chipText : 'text-foreground')}>{quick}</Text>
                </Pressable>
              );
            })}
          </View>
          <View className="flex-row items-center gap-2 rounded-xl bg-muted px-3 py-2">
            <Icon as={CalendarRange} size={18} className="text-muted-foreground" />
            <Text skipTranslate testID="entry-until" className="min-w-0 flex-1 text-sm leading-6 font-semibold text-foreground">
              {t('gate_until', 'Until {date}', { date: until })}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

function StepButton({ icon, label, onPress, disabled }: { icon: LucideIcon; label: string; onPress: () => void; disabled: boolean }) {
  return (
    <PressableScale onPress={onPress} disabled={disabled} scaleTo={0.88} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}>
      <View className={cn('h-12 w-12 items-center justify-center rounded-full border border-input bg-muted', disabled && 'opacity-40')}>
        <Icon as={icon} size={22} className="text-foreground" />
      </View>
    </PressableScale>
  );
}

/** The number jumps a little when it changes. */
function DayCount({ days }: { days: number }) {
  const still = useReducedMotion();
  const scale = useSharedValue(1);
  const shown = useRef(days);
  useEffect(() => {
    if (shown.current === days) return;
    shown.current = days;
    if (!still) scale.value = withSequence(withTiming(1.25, { duration: 90 }), withSpring(1, { damping: 10, stiffness: 260 }));
  }, [days, scale, still]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={[{ minWidth: 40, alignItems: 'center' }, style]} accessibilityLiveRegion="polite">
      <Text skipTranslate testID="entry-days" className="text-2xl leading-9 font-extrabold text-foreground">{days}</Text>
    </Animated.View>
  );
}
