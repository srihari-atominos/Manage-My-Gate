import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { CalendarRange, ChevronRight } from 'lucide-react-native';
import { TextInput } from '@/components/forms/TextInput';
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

const YEAR = LENGTHS[5];

const UNITS = [
  { unit: 'DAYS', key: 'gate_days', label: 'Days', last: (today: Date, count: number) => addDays(today, count - 1) },
  { unit: 'WEEKS', key: 'gate_weeks', label: 'Weeks', last: (today: Date, count: number) => addDays(today, count * 7 - 1) },
  { unit: 'MONTHS', key: 'gate_months', label: 'Months', last: (today: Date, count: number) => addDays(addMonths(today, count), -1) },
] as const;
type Unit = (typeof UNITS)[number]['unit'];

/** The last day of a length the guard typed, or null when it is empty or longer than a year. */
export const typedLastDay = (today: Date, count: string, unit: Unit): Date | null => {
  const number = Number(count);
  if (!Number.isInteger(number) || number < 1) return null;
  const last = UNITS.find((item) => item.unit === unit)!.last(today, number);
  return toLocalDateKey(last) <= toLocalDateKey(YEAR.last(today)) ? last : null;
};

const daysUntil = (today: Date, last: Date) =>
  Math.round((Date.UTC(last.getFullYear(), last.getMonth(), last.getDate()) - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / 864e5) + 1;

interface Props {
  /** The last day, "2026-12-29". */
  value: string | null;
  onChange: (lastDay: string) => void;
  /** Defaults to "Duration of pass". */
  label?: string;
  error?: string;
  disabled?: boolean;
}

/** How long a pass works: a ready length, one the guard types, or any last day within a year. */
export function PassDurationField({ value, onChange, label: ownLabel, error, disabled }: Props) {
  const { t, language } = useTranslation();
  const [draft, setDraft] = useState<Date | null>(null);
  /** What was typed under "Other"; null while a ready length or a day is used. */
  const [other, setOther] = useState<{ count: string; unit: Unit } | null>(null);
  const today = new Date();
  const show = (date: Date) =>
    date.toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short', year: 'numeric' });
  const lengthOf = (key: string) => LENGTHS.find((length) => toLocalDateKey(length.last(today)) === key);
  const label = ownLabel ?? t('gate_pass_duration', 'Duration of pass');
  const known = value ? lengthOf(value) : undefined;
  const until = value ? t('gate_until', 'Until {date}', { date: show(fromDateKey(value)) }) : '';
  const text = value ? [
        known ? t(known.key, known.label) : t('entry_days_count', '{count} days', { count: daysUntil(today, fromDateKey(value)) }),
        until,
      ].join(' · ') : t('gate_tap_to_select', 'Tap to select');

  const chosen = other ? typedLastDay(today, other.count, other.unit) : draft;
  const close = () => {
    setDraft(null);
    setOther(null);
  };
  const chip = (selected: boolean) =>
    cn(
      'min-h-12 grow items-center justify-center rounded-full border px-2 active:opacity-80',
      selected ? 'border-primary bg-primary' : 'border-border bg-card'
    );
  const chipText = (selected: boolean) => cn('text-sm leading-6 font-bold', selected ? 'text-primary-foreground' : 'text-foreground');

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
        onClose={close}
        title={label}
        footer={
          <Button
            onPress={() => {
              if (chosen) onChange(toLocalDateKey(chosen));
              close();
            }}
            disabled={!chosen}
            className="h-16 w-full"
          >
            <Text skipTranslate numberOfLines={1} className="shrink text-lg leading-8 font-bold text-primary-foreground">
              {chosen ? t('gate_until', 'Until {date}', { date: show(chosen) }) : t('gate_type_length', 'Type how long')}
            </Text>
          </Button>
        }
      >
        {draft ? (
          <View className="gap-4 py-2">
            <View className="flex-row flex-wrap gap-2">
              {LENGTHS.map((length) => {
                const last = length.last(today);
                const selected = !other && toLocalDateKey(last) === toLocalDateKey(draft);
                return (
                  <Pressable
                    key={length.key}
                    onPress={() => {
                      setDraft(last);
                      setOther(null);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    className={cn('w-[30%]', chip(selected))}
                  >
                    <Text
                      skipTranslate
                      numberOfLines={1}
                      className={chipText(selected)}
                    >
                      {t(length.key, length.label)}
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => setOther((prev) => prev ?? { count: '', unit: 'DAYS' })}
                accessibilityRole="button"
                accessibilityState={{ selected: Boolean(other) }}
                testID="duration-other"
                className={cn('w-full', chip(Boolean(other)))}
              >
                <Text className={chipText(Boolean(other))}>Other</Text>
              </Pressable>
            </View>
            {other ? (
              <>
                <TextInput
                  className="min-h-16"
                  inputClassName="text-base"
                  labelClassName="text-sm leading-6"
                  label={t('gate_type_length', 'Type how long')}
                  placeholder="45"
                  value={other.count}
                  onChangeText={(count) => setOther({ ...other, count: count.replace(/\D/g, '') })}
                  keyboardType="number-pad"
                  maxLength={3}
                  autoFocus
                  error={other.count && !chosen ? t('gate_length_limit', 'It can be 1 day to 1 year.') : undefined}
                  testID="duration-count"
                />
                <View className="flex-row gap-2" accessibilityRole="radiogroup">
                  {UNITS.map(({ unit, key, label: name }) => (
                    <Pressable
                      key={unit}
                      onPress={() => setOther({ ...other, unit })}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: other.unit === unit }}
                      className={cn('flex-1', chip(other.unit === unit))}
                    >
                      <Text skipTranslate className={cn('capitalize', chipText(other.unit === unit))}>{t(key, name)}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : (
              <>
                <Text skipTranslate className="text-sm leading-6 font-medium text-muted-foreground">
                  {t('gate_pick_last_day', 'Or pick the last day')}
                </Text>
                <MiniCalendar value={draft} onChange={setDraft} min={today} max={YEAR.last(today)} />
              </>
            )}
          </View>
        ) : null}
      </BottomSheet>
    </View>
  );
}
