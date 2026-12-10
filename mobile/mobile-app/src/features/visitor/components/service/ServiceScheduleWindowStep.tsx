import React, { useState } from 'react';
import { View, TouchableOpacity, Platform } from 'react-native';
import { Text } from '@/components/ui/text';
import { DatePickerModal } from '@/components/common/DatePickerModal';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';
import { ServiceDateRangeData } from './ServiceDateRangeStep';
import { ServiceTimeWindowData } from './ServiceTimeWindowStep';
import { MOCK_WEEKDAYS } from '../../mocks/visitorMocks';
import { toLocalDateKey } from '../../utils/localDate';
import { Calendar, CheckCheck } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';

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
    <KeyboardAwareScrollView
      extraScrollHeight={Platform.OS === 'ios' ? 70 : 80}
      className="flex-1 bg-background"
      contentContainerClassName="p-4 sm:p-5 pb-52 gap-5"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
    >
      {/* Card 1: Pass Validity Duration */}
      <View className="bg-card border border-border/80 rounded-2xl p-4 sm:p-5 gap-4 shadow-2xs">
        <View className="flex-row items-center justify-between flex-wrap gap-2 mb-0.5">
          <Text className="text-sm font-bold text-foreground">
            {t('pass_validity_duration', '1. Pass Validity Duration')}
          </Text>
          <TouchableOpacity
            onPress={() => setEndDatePickerOpen(true)}
            activeOpacity={0.7}
            className="flex-row items-center gap-1.5 bg-primary/10 border border-primary/25 px-2.5 py-1.5 rounded-xl active:bg-primary/20 shrink-0"
            accessibilityRole="button"
            accessibilityLabel={t('select_end_date', 'Select validity end date')}
          >
            <Calendar size={13} className="text-primary shrink-0" />
            <Text numberOfLines={1} className="text-[11px] font-bold text-primary">
              {dateRange.startDate} → {dateRange.endDate}
            </Text>
          </TouchableOpacity>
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
                <TouchableOpacity
                  key={p.id}
                  onPress={() => (p.days ? setDurationDays(p.days) : setEndDatePickerOpen(true))}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  className={`w-[31%] flex-grow min-h-[68px] py-2.5 px-1.5 rounded-xl border items-center justify-center gap-1 ${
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
                      isSelected ? 'text-primary' : 'text-foreground'
                    }`}
                  >
                    {p.label}
                  </Text>
                  <Text
                    numberOfLines={2}
                    adjustsFontSizeToFit
                    minimumFontScale={0.8}
                    variant={isSelected ? undefined : 'muted'}
                    className={`text-[10px] text-center leading-tight ${
                      isSelected ? 'text-primary/80 font-medium' : ''
                    }`}
                  >
                    {p.desc}
                  </Text>
                </TouchableOpacity>
              );
            });
          })()}
        </View>
      </View>

      {/* Card 2: Allowed Weekdays */}
      <View className="bg-card border border-border/80 rounded-2xl p-4 sm:p-5 gap-4 shadow-2xs">
        <View className="flex-row flex-wrap items-center justify-between gap-2 mb-0.5">
          <Text className="text-sm font-bold text-foreground">
            {t('allowed_days', '2. Allowed Entry Days')}
          </Text>

          <TouchableOpacity
            onPress={toggleAllDays}
            activeOpacity={0.7}
            className="flex-row items-center gap-1 px-2.5 py-1 bg-primary/10 rounded-lg shrink-0"
          >
            <CheckCheck size={12} className="text-primary" />
            <Text className="text-xs font-bold text-primary">
              {isAllWeekdays ? t('clear_all', 'Clear All') : t('select_all_days', 'Select All Days')}
            </Text>
          </TouchableOpacity>
        </View>

        <View className="flex-row justify-between gap-1">
          {MOCK_WEEKDAYS.map((day) => {
            const isSelected = weekdays.includes(day.id);
            return (
              <TouchableOpacity
                key={day.id}
                onPress={() => toggleWeekday(day.id)}
                activeOpacity={0.7}
                className={`flex-1 min-h-[44px] items-center justify-center rounded-xl border ${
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
              </TouchableOpacity>
            );
          })}
        </View>

        <View className="flex-row flex-wrap gap-2 mt-1">
          <TouchableOpacity
            onPress={() => onWeekdaysChange(['MON', 'TUE', 'WED', 'THU', 'FRI'])}
            className="flex-1 min-w-[130px] py-2 px-2 bg-muted/40 rounded-lg items-center border border-border"
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              className="text-[11px] font-medium text-muted-foreground"
            >
              Mon – Fri (Weekdays)
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => onWeekdaysChange(['SAT', 'SUN'])}
            className="flex-1 min-w-[130px] py-2 px-2 bg-muted/40 rounded-lg items-center border border-border"
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              className="text-[11px] font-medium text-muted-foreground"
            >
              Sat – Sun (Weekends)
            </Text>
          </TouchableOpacity>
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
