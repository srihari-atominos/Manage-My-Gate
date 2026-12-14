import * as React from 'react';
import { View, Pressable, Modal, Platform } from 'react-native';
import { cva, type VariantProps } from 'class-variance-authority';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  X,
  Check,
} from 'lucide-react-native';
import { Text } from './text';
import { Icon } from './icon';
import { Button } from './button';
import { cn } from '../../lib/utils';
import { useTheme } from '../../lib/theme/useTheme';
import { useResponsive } from '../../lib/theme/responsive';

// Note: For native system date pickers, install: npx expo install @react-native-community/datetimepicker
let DateTimePickerComponent: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  DateTimePickerComponent = require('@react-native-community/datetimepicker');
  if (DateTimePickerComponent && DateTimePickerComponent.default) {
    DateTimePickerComponent = DateTimePickerComponent.default;
  }
} catch (e) {
  DateTimePickerComponent = null;
}

const MONTH_NAMES = [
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

const DAY_NAMES = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function formatDate(date: Date | null, placeholder = 'Select date'): string {
  if (!date) return placeholder;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function isSameDay(d1: Date | null, d2: Date | null): boolean {
  if (!d1 || !d2) return false;
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
}

const dateRangePickerVariants = cva('w-full flex-col', {
  variants: {
    variant: {
      default: '',
      bordered: 'rounded-3xl bg-card border border-border/60 p-4 shadow-sm',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
});

const dateTriggerVariants = cva(
  'min-h-[3.25rem] flex-1 flex-row items-center rounded-2xl border border-input bg-card px-4 py-3 active:bg-muted',
  {
    variants: {
      hasValue: {
        true: '',
        false: '',
      },
    },
    defaultVariants: {
      hasValue: false,
    },
  }
);

export interface DateRangePickerProps
  extends React.ComponentPropsWithoutRef<typeof View>,
    VariantProps<typeof dateRangePickerVariants> {
  startDate: Date | null;
  endDate?: Date | null;
  onStartDateChange?: (date: Date) => void;
  onEndDateChange?: (date: Date) => void;
  onDateChange?: (start: Date | null, end: Date | null) => void;
  mode?: 'single' | 'range';
  label?: string;
  minDate?: Date;
  className?: string;
}

export const DateRangePicker = React.forwardRef<React.ComponentRef<typeof View>, DateRangePickerProps>(
  (
    {
      startDate,
      endDate = null,
      onStartDateChange,
      onEndDateChange,
      onDateChange,
      mode = 'single',
      label,
      minDate,
      variant,
      className,
      ...props
    },
    ref
  ) => {
    const { colors } = useTheme();
    const { dialogMaxWidth } = useResponsive();
    const [modalVisible, setModalVisible] = React.useState(false);
    const [activeTarget, setActiveTarget] = React.useState<'start' | 'end' | null>(null);

    const initialDate = React.useMemo(() => {
      if (activeTarget === 'end' && endDate) return endDate;
      if (activeTarget === 'end' && startDate) return startDate;
      if (startDate) return startDate;
      return new Date();
    }, [activeTarget, startDate, endDate]);

    const [tempDate, setTempDate] = React.useState<Date>(initialDate);
    const [viewYear, setViewYear] = React.useState<number>(initialDate.getFullYear());
    const [viewMonth, setViewMonth] = React.useState<number>(initialDate.getMonth());

    const openPicker = (target: 'start' | 'end') => {
      setActiveTarget(target);
      const targetDate =
        target === 'end'
          ? endDate || startDate || new Date()
          : startDate || new Date();
      setTempDate(targetDate);
      setViewYear(targetDate.getFullYear());
      setViewMonth(targetDate.getMonth());
      setModalVisible(true);
    };

    const applyDateSelection = React.useCallback(
      (selected: Date) => {
        if (activeTarget === 'start') {
          onStartDateChange?.(selected);
          onDateChange?.(selected, endDate);
        } else if (activeTarget === 'end') {
          onEndDateChange?.(selected);
          onDateChange?.(startDate, selected);
        }
        setModalVisible(false);
      },
      [activeTarget, endDate, startDate, onStartDateChange, onEndDateChange, onDateChange]
    );

    const handleNativeChange = (event: any, selectedDate?: Date) => {
      if (Platform.OS === 'android') {
        setModalVisible(false);
      }
      if (selectedDate) {
        setTempDate(selectedDate);
        if (Platform.OS === 'android') {
          applyDateSelection(selectedDate);
        }
      }
    };

    const handleConfirmModal = () => {
      applyDateSelection(tempDate);
    };

    const handlePrevMonth = () => {
      if (viewMonth === 0) {
        setViewMonth(11);
        setViewYear((y) => y - 1);
      } else {
        setViewMonth((m) => m - 1);
      }
    };

    const handleNextMonth = () => {
      if (viewMonth === 11) {
        setViewMonth(0);
        setViewYear((y) => y + 1);
      } else {
        setViewMonth((m) => m + 1);
      }
    };

    const isDateDisabled = React.useCallback(
      (year: number, month: number, day: number) => {
        const checkDate = new Date(year, month, day, 23, 59, 59);

        if (minDate) {
          const minStart = new Date(minDate);
          minStart.setHours(0, 0, 0, 0);
          if (checkDate < minStart) return true;
        }

        if (activeTarget === 'end' && startDate) {
          const startStart = new Date(startDate);
          startStart.setHours(0, 0, 0, 0);
          if (checkDate < startStart) return true;
        }

        return false;
      },
      [minDate, activeTarget, startDate]
    );

    const calendarCells = React.useMemo(() => {
      const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay();
      const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

      const cells: (number | null)[] = [];
      for (let i = 0; i < firstDayIndex; i++) {
        cells.push(null);
      }
      for (let d = 1; d <= daysInMonth; d++) {
        cells.push(d);
      }
      return cells;
    }, [viewYear, viewMonth]);

    const isSingle = mode === 'single';

    return (
      <View
        ref={ref}
        className={cn(dateRangePickerVariants({ variant }), className)}
        {...props}
      >
        {label ? (
          <Text className="mb-2 text-xs font-semibold text-foreground">
            {label}
          </Text>
        ) : null}

        {isSingle ? (
          <Pressable
            onPress={() => openPicker('start')}
            className={cn(dateTriggerVariants({ hasValue: Boolean(startDate) }), 'active:opacity-70')}
            accessibilityRole="button"
            accessibilityLabel={label || 'Select date'}
          >
            <Icon as={Calendar} size={20} className="me-3 shrink-0 text-muted-foreground" />
            <Text
              className={cn(
                'min-w-0 flex-1 text-sm font-medium',
                startDate ? 'text-foreground' : 'text-muted-foreground'
              )}
              numberOfLines={1}
            >
              {formatDate(startDate, 'Select date')}
            </Text>
          </Pressable>
        ) : (
          <View className="flex-row items-center gap-3">
            {/* Start Date Trigger */}
            <View className="min-w-0 flex-1">
              <Text className="mb-2 text-micro font-bold uppercase tracking-widest text-muted-foreground">
                From
              </Text>
              <Pressable
                onPress={() => openPicker('start')}
                className={cn(dateTriggerVariants({ hasValue: Boolean(startDate) }), 'active:opacity-70')}
                accessibilityRole="button"
                accessibilityLabel="Select start date"
              >
                <Icon as={Calendar} size={16} className="me-2 shrink-0 text-muted-foreground" />
                <Text
                  className={cn(
                    'min-w-0 flex-1 text-sm font-medium',
                    startDate ? 'text-foreground' : 'text-muted-foreground'
                  )}
                  numberOfLines={1}
                >
                  {formatDate(startDate, 'Start date')}
                </Text>
              </Pressable>
            </View>

            {/* End Date Trigger */}
            <View className="min-w-0 flex-1">
              <Text className="mb-2 text-micro font-bold uppercase tracking-widest text-muted-foreground">
                To
              </Text>
              <Pressable
                onPress={() => openPicker('end')}
                className={cn(dateTriggerVariants({ hasValue: Boolean(endDate) }), 'active:opacity-70')}
                accessibilityRole="button"
                accessibilityLabel="Select end date"
              >
                <Icon as={Calendar} size={16} className="me-2 shrink-0 text-muted-foreground" />
                <Text
                  className={cn(
                    'min-w-0 flex-1 text-sm font-medium',
                    endDate ? 'text-foreground' : 'text-muted-foreground'
                  )}
                  numberOfLines={1}
                >
                  {formatDate(endDate, 'End date')}
                </Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Modal Date Picker */}
        <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']}
          visible={modalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setModalVisible(false)}
        >
          <View className="flex-1 items-center justify-center p-4">
            <Pressable
              className="absolute inset-0"
              style={{ backgroundColor: colors.overlay }}
              onPress={() => setModalVisible(false)}
              accessible={false}
            />
            <View
              className="w-full rounded-3xl bg-popover p-5 shadow-2xl"
              style={{ maxWidth: Math.min(dialogMaxWidth, 400) }}
            >
              {/* Header */}
              <View className="mb-3 flex-row items-center justify-between">
                <Text className="text-lg font-bold tracking-tight text-foreground" accessibilityRole="header">
                  {activeTarget === 'end'
                    ? 'Select End Date'
                    : activeTarget === 'start' && mode === 'range'
                    ? 'Select Start Date'
                    : 'Select Date'}
                </Text>
                <Pressable
                  onPress={() => setModalVisible(false)}
                  hitSlop={8}
                  className="h-9 w-9 items-center justify-center rounded-full bg-muted active:opacity-80"
                  accessibilityRole="button"
                  accessibilityLabel="Close date picker modal"
                >
                  <Icon as={X} size={18} className="text-foreground" />
                </Pressable>
              </View>

              {/* Native DateTimePicker or Fallback Custom Calendar */}
              {DateTimePickerComponent ? (
                <View className="items-center py-2">
                  <DateTimePickerComponent
                    value={tempDate}
                    mode="date"
                    display={Platform.OS === 'ios' ? 'inline' : 'default'}
                    onChange={handleNativeChange}
                    minimumDate={activeTarget === 'end' && startDate ? startDate : minDate}
                    accentColor={colors.primary}
                  />
                  {Platform.OS === 'ios' && (
                    <View className="mt-4 w-full flex-row justify-end gap-3">
                      <Button variant="outline" size="sm" className="flex-1" onPress={() => setModalVisible(false)}>
                        <Text>Cancel</Text>
                      </Button>
                      <Button size="sm" className="flex-1" onPress={handleConfirmModal}>
                        <Text>Done</Text>
                      </Button>
                    </View>
                  )}
                </View>
              ) : (
                /* Fallback Custom Calendar */
                <View>
                  {/* Month Navigation */}
                  <View className="mb-3 flex-row items-center justify-between">
                    <Pressable
                      onPress={handlePrevMonth}
                      hitSlop={6}
                      className="h-9 w-9 items-center justify-center rounded-full bg-muted active:opacity-80"
                      accessibilityRole="button"
                      accessibilityLabel="Previous month"
                    >
                      <Icon as={ChevronLeft} size={18} className="text-foreground" />
                    </Pressable>

                    <Text className="text-base font-semibold text-foreground">
                      {MONTH_NAMES[viewMonth]} {viewYear}
                    </Text>

                    <Pressable
                      onPress={handleNextMonth}
                      hitSlop={6}
                      className="h-9 w-9 items-center justify-center rounded-full bg-muted active:opacity-80"
                      accessibilityRole="button"
                      accessibilityLabel="Next month"
                    >
                      <Icon as={ChevronRight} size={18} className="text-foreground" />
                    </Pressable>
                  </View>

                  {/* Day of Week Headers */}
                  <View className="mb-1 flex-row justify-between">
                    {DAY_NAMES.map((day) => (
                      <Text
                        key={day}
                        className="w-[14.28%] text-center text-2xs font-semibold text-muted-foreground"
                      >
                        {day}
                      </Text>
                    ))}
                  </View>

                  {/* Calendar Grid */}
                  <View className="mb-4 flex-row flex-wrap">
                    {calendarCells.map((day, idx) => {
                      if (day === null) {
                        return <View key={`empty-${idx}`} className="h-10 w-[14.28%]" />;
                      }

                      const cellDate = new Date(viewYear, viewMonth, day);
                      const isSelected = isSameDay(cellDate, tempDate);
                      const disabled = isDateDisabled(viewYear, viewMonth, day);
                      const isTodayDate = isSameDay(cellDate, new Date());

                      return (
                        <Pressable
                          key={`day-${day}`}
                          disabled={disabled}
                          onPress={() => setTempDate(cellDate)}
                          className={cn(
                            'my-0.5 h-11 w-[14.28%] items-center justify-center rounded-full',
                            isSelected
                              ? 'bg-primary'
                              : isTodayDate
                              ? 'border border-primary/50 bg-primary/10'
                              : 'active:bg-muted',
                            disabled && 'opacity-30', 'min-h-[2.75rem]')}
                          accessibilityRole="button"
                          accessibilityState={{ selected: isSelected, disabled }}
                        >
                          <Text
                            className={cn(
                              'text-center text-xs font-medium',
                              isSelected ? 'font-bold text-primary-foreground' : 'text-foreground'
                            )}
                          >
                            {day}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {/* Footer Actions */}
                  <View className="flex-row items-center justify-between gap-2 border-t border-border pt-4">
                    <Button variant="ghost" size="sm" onPress={() => setTempDate(new Date())}>
                      <Text>Today</Text>
                    </Button>

                    <View className="flex-row items-center gap-2">
                      <Button variant="outline" size="sm" onPress={() => setModalVisible(false)}>
                        <Text>Cancel</Text>
                      </Button>
                      <Button size="sm" onPress={handleConfirmModal}>
                        <Icon as={Check} size={16} className="text-primary-foreground" />
                        <Text>Confirm</Text>
                      </Button>
                    </View>
                  </View>
                </View>
              )}
            </View>
          </View>
        </Modal>
      </View>
    );
  }
);

DateRangePicker.displayName = 'DateRangePicker';

export { dateRangePickerVariants, dateTriggerVariants };
export default DateRangePicker;
