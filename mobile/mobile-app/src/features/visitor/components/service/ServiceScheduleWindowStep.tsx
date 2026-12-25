import { Icon } from '@/components/ui/icon';
import React, { useState } from 'react';
import { View, Platform } from 'react-native';
import { useFormContentStyle } from '../shared/useFormContentStyle';
import { PressableScale } from '@/lib/theme';
import { Text } from '@/components/ui/text';
import { DatePickerModal } from '@/components/common/DatePickerModal';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';
import { ServiceDateRangeData } from './ServiceDateRangeStep';
import { ServiceTimeWindowData } from './ServiceTimeWindowStep';
import { MOCK_WEEKDAYS } from '../../mocks/visitorMocks';
import { toLocalDateKey } from '../../utils/localDate';
import { Calendar, CheckCheck } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export interface ServiceScheduleWindowStepProps {
  dateRange: ServiceDateRangeData;
  onDateRangeChange: (data: ServiceDateRangeData) => void;
  weekdays: string[];
  onWeekdaysChange: (weekdays: string[]) => void;
  timeWindow: ServiceTimeWindowData;
  onTimeWindowChange: (data: ServiceTimeWindowData) => void;
  error?: string;
}

const DURATION_PRESETS = [
  { id: '1_MONTH', label: '1 Month', days: 30, desc: '30 Days' },
  { id: '3_MONTHS', label: '3 Months', days: 90, desc: '90 Days' },
  { id: '6_MONTHS', label: '6 Months', days: 180, desc: '180 Days' },
  { id: '1_YEAR', label: '1 Year', days: 365, desc: '365 Days' },
  { id: '2_YEARS', label: '2 Years', days: 730, desc: 'Extended' },
  { id: 'CUSTOM', label: 'Custom', days: 0, desc: 'Pick date' },
];

export const ServiceScheduleWindowStep: React.FC<ServiceScheduleWindowStepProps> = ({
  dateRange,
  onDateRangeChange,
  weekdays,
  onWeekdaysChange,
  timeWindow,
  onTimeWindowChange,
  error,
}) => {
  const formContentStyle = useFormContentStyle();
  const { t } = useTranslation();
  const [endDatePickerOpen, setEndDatePickerOpen] = useState(false);
  const selectedPreset = timeWindow.preset || 'FULL_DAY';
  const isAllWeekdays = weekdays.length === MOCK_WEEKDAYS.length;

  const setDurationDays = (days: number) => {
    const start = new Date();
    const end = new Date(Date.now() + days * 86400000);
    onDateRangeChange({
      startDate: toLocalDateKey(start),
      endDate: toLocalDateKey(end),
    });
  };

  const toggleAllDays = () => {
    if (isAllWeekdays) {
      onWeekdaysChange([]);
    } else {
      onWeekdaysChange(MOCK_WEEKDAYS.map((d) => d.id));
    }
  };

  const toggleWeekday = (dayId: string) => {
    if (weekdays.includes(dayId)) {
      onWeekdaysChange(weekdays.filter((d) => d !== dayId));
    } else {
      onWeekdaysChange([...weekdays, dayId]);
    }
  };

  return (
    <KeyboardAwareScrollView {...screenScrollProps}
      extraScrollHeight={Platform.OS === 'ios' ? 70 : 80}
      className="flex-1 bg-background"
      contentContainerClassName="p-4 pb-52 gap-4" contentContainerStyle={formContentStyle}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
    >
      {/* Card 1: Pass Validity Duration */}
      <View className="bg-card border border-border rounded-2xl p-4 gap-4 shadow-xs">
        <View className="flex-row items-center justify-between flex-wrap gap-2 mb-0.5">
          <Text className="text-sm font-bold text-foreground">
            {t('pass_validity_duration', '1. Pass Validity Duration')}
          </Text>
          <PressableScale
            onPress={() => setEndDatePickerOpen(true)}
            className="flex-row items-center gap-2 bg-primary/10 border border-primary/25 px-3 py-2 rounded-xl active:bg-primary/20 min-h-[2.75rem]"
            accessibilityRole="button"
            accessibilityLabel={t('select_end_date', 'Select validity end date')}
          >
            <Icon as={Calendar} size={13} className="text-primary shrink-0" />
            <Text numberOfLines={1} className="text-2xs font-bold text-primary-ink">
              {dateRange.startDate} → {dateRange.endDate}
            </Text>
          </PressableScale>
        </View>

        <View className="flex-row flex-wrap gap-2">
          {(() => {
            const start = dateRange.startDate ? new Date(dateRange.startDate).getTime() : NaN;
            const end = dateRange.endDate ? new Date(dateRange.endDate).getTime() : NaN;
            const diffDays =
              !Number.isNaN(start) && !Number.isNaN(end)
                ? Math.round((end - start) / (1000 * 60 * 60 * 24))
                : null;
            const hasPresetMatch = DURATION_PRESETS.some(
              (preset) => preset.days !== null && preset.days === diffDays
            );

            return DURATION_PRESETS.map((p) => {
              const isSelected =
                p.days !== null ? p.days === diffDays : diffDays !== null && !hasPresetMatch;

              return (
                <PressableScale
                  key={p.id}
                  onPress={() => (p.days ? setDurationDays(p.days) : setEndDatePickerOpen(true))}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  className={`w-[31%] flex-grow min-h-[4.25rem] py-2.5 px-1.5 rounded-xl border items-center justify-center gap-1 ${
                    isSelected
                      ? 'bg-primary/10 border-primary'
                      : 'border-border bg-muted/20 active:bg-primary/10 active:border-primary'
                  }`}
                >
                  <Text
                    numberOfLines={2}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                    className={`text-xs font-semibold text-center leading-tight ${
                      isSelected ? 'text-primary-ink' : 'text-foreground'
                    }`}
                  >
                    {p.label}
                  </Text>
                  <Text
                    numberOfLines={2}
                    adjustsFontSizeToFit
                    minimumFontScale={0.8}
                    variant={isSelected ? undefined : 'muted'}
                    className={`text-[0.625rem] text-center leading-tight ${
                      isSelected ? 'text-primary-ink font-medium' : ''
                    }`}
                  >
                    {p.desc}
                  </Text>
                </PressableScale>
              );
            });
          })()}
        </View>
      </View>

      {/* Card 2: Allowed Weekdays */}
      <View className="bg-card border border-border rounded-2xl p-4 gap-4 shadow-xs">
        <View className="flex-row items-center justify-between mb-0.5">
          <Text className="text-sm font-bold text-foreground">
            {t('allowed_days', '2. Allowed Entry Days')}
          </Text>

          <PressableScale
            accessibilityRole="button"
            onPress={toggleAllDays}
            className="flex-row items-center gap-1 px-3 py-1 bg-primary/10 rounded-lg min-h-[2.75rem]"
          >
            <Icon as={CheckCheck} size={12} className="text-primary" />
            <Text className="text-xs font-bold text-primary-ink">
              {isAllWeekdays ? t('clear_all', 'Clear All') : t('select_all_days', 'Select All Days')}
            </Text>
          </PressableScale>
        </View>

        <View className="flex-row justify-between gap-1">
          {MOCK_WEEKDAYS.map((day) => {
            const isSelected = weekdays.includes(day.id);
            return (
              <PressableScale
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                key={day.id}
                onPress={() => toggleWeekday(day.id)}
                className={`flex-1 min-h-[2.75rem] items-center justify-center rounded-xl border ${
                  isSelected
                    ? 'bg-primary border-primary'
                    : 'bg-muted/30 border-border'
                }`}
              >
                <Text
                  className={`text-xs font-bold ${
                    isSelected ? 'text-primary-foreground' : 'text-foreground'
                  }`}
                >
                  {day.label}
                </Text>
              </PressableScale>
            );
          })}
        </View>

        <View className="flex-row gap-2 mt-1">
          <PressableScale
            accessibilityRole="button"
            onPress={() => onWeekdaysChange(['MON', 'TUE', 'WED', 'THU', 'FRI'])}
            className="flex-1 py-2 px-2 bg-muted/40 rounded-lg items-center border border-border min-h-[2.75rem] justify-center"
          >
            <Text className="text-2xs font-medium text-muted-foreground">Mon – Fri (Weekdays)</Text>
          </PressableScale>
          <PressableScale
            accessibilityRole="button"
            onPress={() => onWeekdaysChange(['SAT', 'SUN'])}
            className="flex-1 py-2 px-2 bg-muted/40 rounded-lg items-center border border-border min-h-[2.75rem] justify-center"
          >
            <Text className="text-2xs font-medium text-muted-foreground">Sat – Sun (Weekends)</Text>
          </PressableScale>
        </View>
      </View>

      {/* Date Picker Modal for month, year, and day selection */}
      <DatePickerModal
        visible={endDatePickerOpen}
        onClose={() => setEndDatePickerOpen(false)}
        selectedDate={
          dateRange.endDate ? new Date(dateRange.endDate + 'T12:00:00') : new Date()
        }
        onSelectDate={(date: Date) => {
          onDateRangeChange({
            ...dateRange,
            endDate: toLocalDateKey(date),
          });
          setEndDatePickerOpen(false);
        }}
        title={t('select_validity_end_date', 'Select Pass End Date')}
        minDate={new Date()}
      />
    </KeyboardAwareScrollView>
  );
};

export default ServiceScheduleWindowStep;
