import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { addMonths } from '@/src/features/visitor/utils/calendar';
import { useTranslation } from '@/src/utils/i18n';
import { localeFor } from '@/src/utils/i18n/locale';

interface Props {
  value: Date;
  onChange: (day: Date) => void;
  min?: Date;
  max?: Date;
}

const dayNumber = (date: Date) => date.getFullYear() * 10000 + date.getMonth() * 100 + date.getDate();
const monthNumber = (date: Date) => date.getFullYear() * 12 + date.getMonth();
/** Any Sunday; the week header counts on from it. */
const SUNDAY = new Date(2023, 0, 1);

/** One month of days. Days outside `min` and `max` cannot be picked. */
export function MiniCalendar({ value, onChange, min, max }: Props) {
  const { t, language, isRTL } = useTranslation();
  const locale = localeFor(language);
  // Follows a day picked elsewhere (a duration button), but may be turned to another month by hand.
  const [turned, setTurned] = useState<{ from: number; month: Date } | null>(null);
  const month = turned?.from === dayNumber(value) ? turned.month : value;
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = [...Array(first.getDay()).fill(0), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(0);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));

  const turn = (icon: typeof ChevronLeft, by: number, label: string, blocked: boolean) => (
    <Pressable
      onPress={() => setTurned({ from: dayNumber(value), month: addMonths(first, by) })}
      disabled={blocked}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: blocked }}
      className={cn('size-12 items-center justify-center rounded-full bg-muted active:opacity-70', blocked && 'opacity-30')}
    >
      <Icon as={icon} size={22} className="text-foreground" />
    </Pressable>
  );

  return (
    <View className="gap-1">
      <View className="flex-row items-center justify-between gap-2 pb-1">
        {turn(isRTL ? ChevronRight : ChevronLeft, -1, t('gate_prev_month', 'Previous month'), Boolean(min && monthNumber(first) <= monthNumber(min)))}
        <Text skipTranslate className="min-w-0 shrink text-base leading-7 font-bold text-foreground">
          {first.toLocaleDateString(locale, { month: 'long', year: 'numeric' })}
        </Text>
        {turn(isRTL ? ChevronLeft : ChevronRight, 1, t('gate_next_month', 'Next month'), Boolean(max && monthNumber(first) >= monthNumber(max)))}
      </View>
      <View className="flex-row">
        {weeks[0].map((_, i) => (
          <Text key={i} skipTranslate numberOfLines={1} className="flex-1 text-center text-xs leading-5 font-semibold text-muted-foreground">
            {new Date(SUNDAY.getFullYear(), 0, 1 + i).toLocaleDateString(locale, { weekday: 'short' })}
          </Text>
        ))}
      </View>
      {weeks.map((week, row) => (
        <View key={row} className="flex-row">
          {week.map((day, i) => {
            if (!day) return <View key={i} className="flex-1" />;
            const date = new Date(first.getFullYear(), first.getMonth(), day);
            const selected = dayNumber(date) === dayNumber(value);
            const today = dayNumber(date) === dayNumber(new Date());
            const blocked = Boolean((min && dayNumber(date) < dayNumber(min)) || (max && dayNumber(date) > dayNumber(max)));
            return (
              <View key={i} className="flex-1 items-center">
                <Pressable
                  onPress={() => onChange(date)}
                  disabled={blocked}
                  accessibilityRole="button"
                  accessibilityLabel={date.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })}
                  accessibilityState={{ selected, disabled: blocked }}
                  className={cn(
                    'size-11 items-center justify-center rounded-full',
                    selected ? 'bg-primary' : today ? 'bg-primary/10' : 'active:bg-muted',
                    blocked && 'opacity-30'
                  )}
                >
                  <Text
                    skipTranslate
                    className={cn(
                      'text-base leading-7 font-semibold',
                      selected ? 'text-primary-foreground' : today ? 'text-primary-ink' : 'text-foreground'
                    )}
                  >
                    {day}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}
