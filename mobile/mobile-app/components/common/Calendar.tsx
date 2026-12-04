import React from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '../../lib/utils';

export interface CalendarProps {
  selectedDate?: Date | null;
  onSelectDate?: (date: Date) => void;
  minDate?: Date;
  maxDate?: Date;
  className?: string;
}

export const Calendar = ({
  selectedDate,
  onSelectDate,
  minDate,
  maxDate,
  className,
}: CalendarProps) => {
  const displayDate = selectedDate || new Date();
  const year = displayDate.getFullYear();
  const month = displayDate.getMonth();

  const daysOfWeek = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  const firstDayIndex = new Date(year, month, 1).getDay();
  const totalDaysInMonth = new Date(year, month + 1, 0).getDate();

  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;
  const todayDateNumber = today.getDate();

  const isSelectedCurrentMonth =
    selectedDate &&
    selectedDate.getFullYear() === year &&
    selectedDate.getMonth() === month;
  const selectedDateNumber = selectedDate ? selectedDate.getDate() : -1;

  const monthName = displayDate.toLocaleDateString('default', { month: 'long', year: 'numeric' });

  return (
    <View className={cn('rounded-2xl border border-border/60 bg-card p-4 shadow-xs', className)}>
      <View className="mb-3 flex-row items-center justify-between">
        <Text skipTranslate accessibilityRole="header" className="text-base font-bold tracking-tight text-foreground">
          {monthName}
        </Text>
      </View>

      {/* Weekday headers */}
      <View className="mb-1 flex-row">
        {daysOfWeek.map((day) => (
          <Text
            key={day}
            skipTranslate
            className="w-[14.28%] text-center text-micro font-bold uppercase tracking-widest text-muted-foreground"
          >
            {day}
          </Text>
        ))}
      </View>

      {/* Days Grid */}
      <View className="flex-row flex-wrap justify-start gap-y-1">
        {/* Leading empty cells */}
        {Array.from({ length: firstDayIndex }).map((_, i) => (
          <View key={`empty-${i}`} className="h-10 w-[14.28%]" />
        ))}

        {/* Days 1..N */}
        {Array.from({ length: totalDaysInMonth }).map((_, i) => {
          const dayNum = i + 1;
          const isSelected = isSelectedCurrentMonth && selectedDateNumber === dayNum;
          const isToday = isCurrentMonth && todayDateNumber === dayNum;
          const currentCellDate = new Date(year, month, dayNum);

          const isBeforeMin = minDate && currentCellDate < minDate;
          const isAfterMax = maxDate && currentCellDate > maxDate;
          const isDisabled = isBeforeMin || isAfterMax;

          return (
            <View key={`day-${dayNum}`} className="w-[14.28%] items-center justify-center">
              <Pressable
                disabled={isDisabled || !onSelectDate}
                onPress={() => onSelectDate && onSelectDate(currentCellDate)}
                accessibilityRole="button"
                accessibilityLabel={`${monthName} ${dayNum}`}
                accessibilityState={{ selected: Boolean(isSelected), disabled: Boolean(isDisabled) }}
                hitSlop={2}
                className={cn(
                  'h-10 w-10 items-center justify-center rounded-full',
                  isSelected
                    ? 'bg-primary'
                    : isToday
                    ? 'bg-primary/10'
                    : 'active:bg-muted',
                  isDisabled && 'opacity-30'
                )}
              >
                <Text
                  skipTranslate
                  className={cn(
                    'text-xs font-semibold',
                    isSelected
                      ? 'text-primary-foreground font-bold'
                      : isToday
                      ? 'text-primary-ink font-bold'
                      : 'text-foreground'
                  )}
                >
                  {dayNum}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
};

export default Calendar;
