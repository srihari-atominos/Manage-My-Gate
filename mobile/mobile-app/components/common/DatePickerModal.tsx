import React, { useState } from 'react';
import { View, Pressable, ScrollView } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, ChevronDown, Calendar as CalendarIcon } from 'lucide-react-native';
import { cn } from '../../lib/utils';

export interface DatePickerModalProps {
  visible: boolean;
  onClose: () => void;
  selectedDate: Date | null;
  onSelectDate: (date: Date) => void;
  title?: string;
  minDate?: Date;
  maxDate?: Date;
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const formatDateString = (dateObj: Date): string => {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export function DatePickerModal({
  visible,
  onClose,
  selectedDate,
  onSelectDate,
  title = 'Select Date',
  minDate,
  maxDate,
}: DatePickerModalProps) {
  const initialDate = selectedDate || new Date();
  const [viewYear, setViewYear] = useState<number>(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(initialDate.getMonth());
  const [showMonthSelector, setShowMonthSelector] = useState<boolean>(false);

  if (!visible) return null;

  // Month navigation helpers
  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((prev) => prev - 1);
    } else {
      setViewMonth((prev) => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((prev) => prev + 1);
    } else {
      setViewMonth((prev) => prev + 1);
    }
  };

  const handleSelectDay = (dayNumber: number) => {
    const chosenDate = new Date(viewYear, viewMonth, dayNumber, 12, 0, 0);
    onSelectDate(chosenDate);
    onClose();
  };

  // Days grid calculation
  const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay();
  const totalDaysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const today = new Date();
  const isTodayMonth = today.getFullYear() === viewYear && today.getMonth() === viewMonth;
  const todayDateNumber = today.getDate();

  const isSelectedMonth =
    selectedDate &&
    selectedDate.getFullYear() === viewYear &&
    selectedDate.getMonth() === viewMonth;
  const selectedDateNumber = selectedDate ? selectedDate.getDate() : -1;

  // Generate Year Options (e.g. 2023 - 2032)
  const currentYear = new Date().getFullYear();
  const yearsList = Array.from({ length: 10 }, (_, i) => currentYear - 3 + i);

  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      <View className="py-2">
        {/* Month & Year Navigation Header */}
        <View className="mb-4 flex-row items-center justify-between gap-2">
          <Pressable
            onPress={handlePrevMonth}
            className="h-touch w-touch items-center justify-center rounded-full bg-muted active:opacity-70"
            accessibilityRole="button"
            accessibilityLabel="Previous Month"
          >
            <Icon as={ChevronLeft} size={18} className="text-foreground" />
          </Pressable>

          <Pressable
            onPress={() => setShowMonthSelector(!showMonthSelector)}
            className="min-h-touch min-w-0 shrink flex-row items-center gap-2 rounded-full bg-secondary px-4 active:opacity-80"
            accessibilityRole="button"
            accessibilityLabel="Select Month and Year"
            accessibilityState={{ expanded: showMonthSelector }}
          >
            <Icon as={CalendarIcon} size={16} className="text-primary" />
            <Text numberOfLines={1} className="shrink text-sm font-bold text-secondary-foreground">
              {MONTHS[viewMonth]} {viewYear}
            </Text>
            <Icon as={ChevronDown} size={14} className="text-muted-foreground" />
          </Pressable>

          <Pressable
            onPress={handleNextMonth}
            className="h-touch w-touch items-center justify-center rounded-full bg-muted active:opacity-70"
            accessibilityRole="button"
            accessibilityLabel="Next Month"
          >
            <Icon as={ChevronRight} size={18} className="text-foreground" />
          </Pressable>
        </View>

        {/* Quick Month & Year Picker Overlay */}
        {showMonthSelector ? (
          <View className="mb-4 rounded-2xl bg-muted p-3">
            <Text className="mb-2 text-micro font-bold uppercase tracking-widest text-muted-foreground">Select Month</Text>
            <View className="mb-3 flex-row flex-wrap gap-2">
              {MONTHS.map((m, idx) => (
                <Pressable
                  key={m}
                  onPress={() => {
                    setViewMonth(idx);
                    setShowMonthSelector(false);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: viewMonth === idx }}
                  className={cn(
                    'min-h-[2.75rem] w-[30%] grow items-center justify-center rounded-full',
                    viewMonth === idx ? 'bg-primary' : 'bg-card active:opacity-70'
                  )}
                >
                  <Text
                    className={cn(
                      'text-xs font-semibold',
                      viewMonth === idx ? 'font-bold text-primary-foreground' : 'text-foreground'
                    )}
                  >
                    {m.substring(0, 3)}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text className="mb-2 text-micro font-bold uppercase tracking-widest text-muted-foreground">Select Year</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {yearsList.map((yr) => (
                <Pressable
                  key={yr}
                  onPress={() => {
                    setViewYear(yr);
                    setShowMonthSelector(false);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: viewYear === yr }}
                  className={cn(
                    'min-h-[2.75rem] items-center justify-center rounded-full px-4',
                    viewYear === yr ? 'bg-primary' : 'bg-card active:opacity-70'
                  )}
                >
                  <Text
                    className={cn(
                      'text-xs font-semibold',
                      viewYear === yr ? 'font-bold text-primary-foreground' : 'text-foreground'
                    )}
                  >
                    {yr}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* Days of Week Header - 7 Columns */}
        <View className="mb-1 w-full flex-row">
          {DAYS_OF_WEEK.map((day) => (
            <Text
              key={day}
              className="w-[14.28%] text-center text-micro font-bold uppercase tracking-widest text-muted-foreground"
            >
              {day}
            </Text>
          ))}
        </View>

        {/* Calendar Days Grid - 7 Columns */}
        <View className="mb-4 w-full flex-row flex-wrap justify-start gap-y-1">
          {/* Empty lead cells */}
          {Array.from({ length: firstDayIndex }).map((_, i) => (
            <View key={`empty-${i}`} className="h-10 w-[14.28%]" />
          ))}

          {/* Days 1..N */}
          {Array.from({ length: totalDaysInMonth }).map((_, i) => {
            const dayNum = i + 1;
            const isSelected = isSelectedMonth && selectedDateNumber === dayNum;
            const isToday = isTodayMonth && todayDateNumber === dayNum;

            const cellDate = new Date(viewYear, viewMonth, dayNum, 23, 59, 59);
            const isPastMin = minDate ? cellDate < new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate(), 0, 0, 0) : false;
            const isFutureMax = maxDate ? cellDate > new Date(maxDate.getFullYear(), maxDate.getMonth(), maxDate.getDate(), 23, 59, 59) : false;
            const isDisabled = isPastMin || isFutureMax;

            return (
              <View key={`day-${dayNum}`} className="w-[14.28%] items-center justify-center">
                <Pressable
                  disabled={isDisabled}
                  onPress={() => !isDisabled && handleSelectDay(dayNum)}
                  accessibilityRole="button"
                  accessibilityLabel={`${MONTHS[viewMonth]} ${dayNum}, ${viewYear}`}
                  accessibilityState={{ selected: Boolean(isSelected), disabled: isDisabled }}
                  hitSlop={2}
                  className={cn(
                    'h-10 w-10 items-center justify-center rounded-full',
                    isDisabled
                      ? 'opacity-30'
                      : isSelected
                      ? 'bg-primary'
                      : isToday
                      ? 'bg-primary/10'
                      : 'active:bg-muted'
                  )}
                >
                  <Text
                    className={cn(
                      'text-sm font-semibold',
                      isDisabled
                        ? 'text-muted-foreground line-through'
                        : isSelected
                        ? 'font-bold text-primary-foreground'
                        : isToday
                        ? 'font-bold text-primary-ink'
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

        {/* Footer Actions */}
        <View className="flex-row gap-3 border-t border-border pt-4">
          <Button
            variant="outline"
            onPress={() => {
              const now = new Date();
              setViewYear(now.getFullYear());
              setViewMonth(now.getMonth());
              onSelectDate(now);
              onClose();
            }}
            className="flex-1"
          >
            Select Today
          </Button>
          <Button variant="secondary" onPress={onClose} className="flex-1">
            Close
          </Button>
        </View>
      </View>
    </BottomSheet>
  );
}

export default DatePickerModal;
