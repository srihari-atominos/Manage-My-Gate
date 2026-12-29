import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { CalendarRange, ChevronRight } from 'lucide-react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { addDays, addMonths, fromDateKey } from '@/src/features/visitor/utils/calendar';
import { toLocalDateKey } from '@/src/features/visitor/utils/localDate';
import { useTranslation } from '@/src/utils/i18n';
import { localeFor } from '@/src/utils/i18n/locale';
import { MiniCalendar } from './MiniCalendar';

/** Today counts as the first day, so "1 week" from Monday ends on Sunday. */
const LENGTHS: { key: string; label: string; last: (today: Date) => Date }[] = [
  { key: 'gate_1_day', label: '1 Day', last: (today) => today },
  { key: 'gate_1_week', label: '1 week', last: (today) => addDays(today, 6) },
  { key: 'gate_1_month', label: '1 month', last: (today) => addDays(addMonths(today, 1), -1) },
  { key: 'gate_3_months', label: '3 months', last: (today) => addDays(addMonths(today, 3), -1) },
  { key: 'gate_6_months', label: '6 months', last: (today) => addDays(addMonths(today, 6), -1) },
  { key: 'gate_1_year', label: '1 year', last: (today) => addDays(addMonths(today, 12), -1) },
];

interface Props {
  /** The last day, "2026-12-29". */
  value: string | null;
  onChange: (lastDay: string) => void;
  error?: string;
  disabled?: boolean;
}

/** How long a staff pass works: a ready length, or any last day within a year. */
export function PassDurationField({ value, onChange, error, disabled }: Props) {
  const { t, language } = useTranslation();
  const [draft, setDraft] = useState<Date | null>(null);
  const today = new Date();
  const show = (date: Date) =>
    date.toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short', year: 'numeric' });
  const lengthOf = (key: string) => LENGTHS.find((length) => toLocalDateKey(length.last(today)) === key);
  const label = t('gate_pass_duration', 'Duration of pass');
  const known = value ? lengthOf(value) : undefined;
  const until = value ? t('gate_until', 'Until {date}', { date: show(fromDateKey(value)) }) : '';
  const text = value ? [known && t(known.key, known.label), until].filter(Boolean).join(' · ') : t('gate_tap_to_select', 'Tap to select');

  return (
    <View className="gap-2">
      <Text skipTranslate className="text-sm leading-6 font-semibold text-foreground">
        {label}
        <Text skipTranslate className="text-sm leading-6 font-semibold text-danger"> *</Text>
      </Text>
      <Pressable
        onPress={() => setDraft(value ? fromDateKey(value) : LENGTHS[2].last(today))}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}. ${text}`}
        className={cn(
          'min-h-16 flex-row items-center gap-3 rounded-2xl border bg-card px-4 py-3 active:bg-muted',
          error ? 'border-danger' : 'border-input'
        )}
      >
        <Icon as={CalendarRange} size={22} className="text-primary-ink" />
        <Text
          skipTranslate
          className={cn('min-w-0 flex-1 text-base leading-7 font-medium', value ? 'text-foreground' : 'text-muted-foreground')}
        >
          {text}
        </Text>
        <Icon as={ChevronRight} size={20} className="text-muted-foreground" />
      </Pressable>
      {error ? <Text skipTranslate className="text-xs leading-5 font-medium text-danger">{error}</Text> : null}

      <BottomSheet
        visible={draft !== null}
        onClose={() => setDraft(null)}
        title={label}
        footer={
          <Button
            onPress={() => {
              if (draft) onChange(toLocalDateKey(draft));
              setDraft(null);
            }}
            className="h-16 w-full"
          >
            <Text skipTranslate numberOfLines={1} className="shrink text-lg leading-8 font-bold text-primary-foreground">
              {draft ? t('gate_until', 'Until {date}', { date: show(draft) }) : ''}
            </Text>
          </Button>
        }
      >
        {draft ? (
          <View className="gap-4 py-2">
            <View className="flex-row flex-wrap gap-2">
              {LENGTHS.map((length) => {
                const last = length.last(today);
                const selected = toLocalDateKey(last) === toLocalDateKey(draft);
                return (
                  <Pressable
                    key={length.key}
                    onPress={() => setDraft(last)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    className={cn(
                      'min-h-12 w-[30%] grow items-center justify-center rounded-full border px-2 active:opacity-80',
                      selected ? 'border-primary bg-primary' : 'border-border bg-card'
                    )}
                  >
                    <Text
                      skipTranslate
                      numberOfLines={1}
                      className={cn('text-sm leading-6 font-bold', selected ? 'text-primary-foreground' : 'text-foreground')}
                    >
                      {t(length.key, length.label)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text skipTranslate className="text-sm leading-6 font-medium text-muted-foreground">
              {t('gate_pick_last_day', 'Or pick the last day')}
            </Text>
            <MiniCalendar value={draft} onChange={setDraft} min={today} max={LENGTHS[5].last(today)} />
          </View>
        ) : null}
      </BottomSheet>
    </View>
  );
}
