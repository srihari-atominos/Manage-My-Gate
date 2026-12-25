import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View, ScrollView } from 'react-native';
import { useFormContentStyle } from '../shared/useFormContentStyle';
import { PressableScale } from '@/lib/theme';
import { Text } from '@/components/ui/text';
import { TextInput } from '@/components/forms/TextInput';
import { Clock, Zap, Plus, Trash2, Calendar } from 'lucide-react-native';
import { DatePicker } from '@/components/common/DatePicker';
import { TimePicker } from '@/components/common/TimePicker';
import { MOCK_WEEKDAYS } from '../../mocks/visitorMocks';
import { toLocalDateKey } from '../../utils/localDate';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export interface TimeSlotWindow {
  startTime: string; // e.g. "07:30 AM" or "07:30"
  endTime: string;   // e.g. "09:00 AM" or "09:00"
}

export interface CabScheduleData {
  usageType: 'ONE_TIME' | 'MULTI_USE';
  arrivalWindow: 'IMMEDIATE' | 'FULL_DAY' | 'CUSTOM' | 'THIRTY_MINS' | 'ONE_HOUR' | 'TODAY_LATER';
  customVisitDate?: string;
  customStartTime?: string;
  customEndTime?: string;
  customTimeWindow?: string;
  selectedWeekdays: string[];
  timeSlots: TimeSlotWindow[];
}

export interface CabScheduleStepProps {
  data: CabScheduleData;
  onChange: (data: CabScheduleData) => void;
}

const CAB_SCHEDULE_OPTIONS = [
  { id: 'IMMEDIATE', label: 'Arriving Now (Next 15 Mins)', subtitle: 'Immediate auto-approval' },
  { id: 'FULL_DAY', label: 'Full Day Pass', subtitle: 'Valid until midnight' },
  { id: 'CUSTOM', label: 'Custom Timing', subtitle: 'Specify custom date & arrival time window' },
];

const formatTimeToAmPm = (d: Date): string => {
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
};

const parseTimeToDate = (timeStr?: string, baseDateKey?: string): Date => {
  const d = baseDateKey ? new Date(baseDateKey + 'T00:00:00') : new Date();
  if (!timeStr) return d;
  const match = timeStr.match(/(\d+):(\d+)\s*(AM|PM)?/i);
  if (match) {
    let hours = parseInt(match[1], 10);
    const minutes = parseInt(match[2], 10);
    const ampm = match[3]?.toUpperCase();
    if (ampm === 'PM' && hours < 12) hours += 12;
    if (ampm === 'AM' && hours === 12) hours = 0;
    d.setHours(hours, minutes, 0, 0);
  }
  return d;
};

const DEFAULT_TIME_SLOT: TimeSlotWindow = {
  startTime: '07:30 AM',
  endTime: '09:00 AM',
};

export const CabScheduleStep: React.FC<CabScheduleStepProps> = ({
  data,
  onChange,
}) => {
  const formContentStyle = useFormContentStyle();
  const usageType = data.usageType || 'ONE_TIME';
  const selectedWeekdays = data.selectedWeekdays || ['MON', 'TUE', 'WED', 'THU', 'FRI'];
  const timeSlots = data.timeSlots && data.timeSlots.length > 0 ? data.timeSlots : [{ startTime: '07:00 AM', endTime: '09:00 PM' }];
  const isAllSelected = selectedWeekdays.length === MOCK_WEEKDAYS.length;

  const toggleAllWeekdays = () => {
    if (isAllSelected) {
      onChange({ ...data, selectedWeekdays: [] });
    } else {
      onChange({ ...data, selectedWeekdays: MOCK_WEEKDAYS.map((d) => d.id) });
    }
  };

  const toggleWeekday = (dayId: string) => {
    const exists = selectedWeekdays.includes(dayId);
    const updated = exists
      ? selectedWeekdays.filter((d) => d !== dayId)
      : [...selectedWeekdays, dayId];
    onChange({ ...data, selectedWeekdays: updated });
  };

  const addTimeSlot = () => {
    const nextSlots = [...timeSlots, { ...DEFAULT_TIME_SLOT, startTime: '03:30 PM', endTime: '05:00 PM' }];
    onChange({ ...data, timeSlots: nextSlots });
  };

  const removeTimeSlot = (index: number) => {
    if (timeSlots.length <= 1) return;
    const nextSlots = timeSlots.filter((_, i) => i !== index);
    onChange({ ...data, timeSlots: nextSlots });
  };

  const updateTimeSlot = (index: number, key: 'startTime' | 'endTime', value: string) => {
    const nextSlots = timeSlots.map((slot, i) => (i === index ? { ...slot, [key]: value } : slot));
    onChange({ ...data, timeSlots: nextSlots });
  };

  return (
    <KeyboardAwareScrollView {...screenScrollProps} className="flex-1 bg-background" contentContainerClassName="gap-4" contentContainerStyle={formContentStyle}>
      {/* Usage Type Segmented Toggle */}
      <View className="flex-row bg-muted/30 p-1 rounded-2xl border border-border">
        <PressableScale
          accessibilityState={{ selected: usageType === 'ONE_TIME' }}
          accessibilityRole="button"
          onPress={() => onChange({ ...data, usageType: 'ONE_TIME' })}
          className={`flex-1 py-3 rounded-xl items-center justify-center ${
            usageType === 'ONE_TIME' ? 'bg-card border border-border shadow-xs' : ''
          } min-h-[2.75rem]`}
        >
          <Text
            className={`text-xs font-bold ${
              usageType === 'ONE_TIME' ? 'text-primary-ink' : 'text-muted-foreground'
            }`}
          >
            One-time Ride
          </Text>
        </PressableScale>

        <PressableScale
          accessibilityState={{ selected: usageType === 'MULTI_USE' }}
          accessibilityRole="button"
          onPress={() => onChange({ ...data, usageType: 'MULTI_USE' })}
          className={`flex-1 py-3 rounded-xl items-center justify-center ${
            usageType === 'MULTI_USE' ? 'bg-card border border-border shadow-xs' : ''
          } min-h-[2.75rem]`}
        >
          <Text
            className={`text-xs font-bold ${
              usageType === 'MULTI_USE' ? 'text-primary-ink' : 'text-muted-foreground'
            }`}
          >
            Recurring / Multi-Use
          </Text>
        </PressableScale>
      </View>

      {usageType === 'ONE_TIME' ? (
        <>
          <View className="gap-1">
            <Text variant="large" className="font-bold text-foreground">
              Expected Arrival Window
            </Text>
            <Text variant="muted" className="text-xs">
              Select how soon the cab or auto will reach the gate barrier.
            </Text>
          </View>

          <View className="gap-3">
            {CAB_SCHEDULE_OPTIONS.map((opt) => {
              const isSelected = data.arrivalWindow === opt.id;
              return (
                <PressableScale
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  key={opt.id}
                  onPress={() => onChange({ ...data, arrivalWindow: opt.id as any })}
                  className={`p-4 rounded-2xl border flex-row items-center justify-between ${
                    isSelected
                      ? 'bg-primary/10 border-primary'
                      : 'bg-card border-border'
                  }`}
                >
                  <View className="gap-0.5 flex-1 pe-2">
                    <View className="flex-row items-center gap-2">
                      {opt.id === 'IMMEDIATE' ? (
                        <Icon as={Zap} size={16} className="text-warning" />
                      ) : (
                        <Icon as={Clock} size={16} className="text-muted-foreground" />
                      )}
                      <Text
                        className={`text-sm font-bold ${
                          isSelected ? 'text-primary-ink' : 'text-foreground'
                        }`}
                      >
                        {opt.label}
                      </Text>
                    </View>
                    <Text variant="muted" className="text-xs">
                      {opt.subtitle}
                    </Text>
                  </View>

                  <View
                    className={`w-5 h-5 rounded-full border items-center justify-center ${
                      isSelected ? 'border-primary bg-primary' : 'border-muted-foreground/40'
                    }`}
                  >
                    {isSelected ? <View className="w-2 h-2 rounded-full bg-primary-foreground" /> : null}
                  </View>
                </PressableScale>
              );
            })}
          </View>

          {data.arrivalWindow === 'CUSTOM' ? (
            <View className="bg-card border border-border rounded-2xl p-4 gap-3 shadow-xs">
              <DatePicker
                label="Visit Date"
                value={data.customVisitDate ? new Date(data.customVisitDate + 'T00:00:00') : new Date()}
                onChange={(date) => onChange({ ...data, customVisitDate: toLocalDateKey(date) })}
                minDate={new Date()}
              />
              <View className="flex-row items-center gap-3">
                <View className="flex-1">
                  <TimePicker
                    label="Start Time"
                    value={parseTimeToDate(data.customStartTime || '02:00 PM', data.customVisitDate)}
                    onChange={(time) => onChange({ ...data, customStartTime: formatTimeToAmPm(time) })}
                  />
                </View>
                <View className="flex-1">
                  <TimePicker
                    label="End Time"
                    value={parseTimeToDate(data.customEndTime || '06:00 PM', data.customVisitDate)}
                    onChange={(time) => onChange({ ...data, customEndTime: formatTimeToAmPm(time) })}
                  />
                </View>
              </View>
            </View>
          ) : null}
        </>
      ) : (
        <>
          {/* Header section with responsive layout */}
          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-1 gap-0.5">
              <Text variant="large" className="font-bold text-foreground">
                Allowed Entry Weekdays
              </Text>
              <Text variant="muted" className="text-xs">
                Select days when cab entry is authorized.
              </Text>
            </View>

            <PressableScale
              accessibilityRole="button"
              onPress={toggleAllWeekdays}
              className="min-h-11 bg-primary/10 border border-primary/20 px-3 py-2 rounded-full shrink-0 items-center justify-center"
            >
              <Text className="text-xs font-bold text-primary-ink">
                {isAllSelected ? 'Deselect All' : 'Select All'}
              </Text>
            </PressableScale>
          </View>

          {/* Compact Horizontal Flex Day Chips */}
          <View className="flex-row items-center justify-between gap-2 my-1">
            {MOCK_WEEKDAYS.map((day) => {
              const isSelected = selectedWeekdays.includes(day.id);
              return (
                <PressableScale
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  key={day.id}
                  onPress={() => toggleWeekday(day.id)}
                  className={`flex-1 py-3 rounded-xl items-center justify-center border ${
                    isSelected
                      ? 'bg-primary border-primary shadow-xs'
                      : 'bg-card border-border'
                  } min-h-[2.75rem]`}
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

          {/* Time Windows Section */}
          <View className="gap-3 mt-2">
            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-1 gap-0.5">
                <Text variant="large" className="font-bold text-foreground">
                  Entry Time Windows
                </Text>
                <Text variant="muted" className="text-xs">
                  Configure daily entry time slots.
                </Text>
              </View>

              <PressableScale
                accessibilityRole="button"
                onPress={addTimeSlot}
              className="min-h-11 flex-row items-center justify-center gap-1 bg-primary/10 border border-primary/20 px-3 py-2 rounded-full shrink-0"
              >
                <Icon as={Plus} size={13} className="text-primary" />
                <Text className="text-xs font-bold text-primary-ink">Add Time Window</Text>
              </PressableScale>
            </View>

            {timeSlots.map((slot, index) => (
              <View key={index} className="p-4 bg-card border border-border rounded-2xl gap-3 shadow-xs">
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-2">
                    <Icon as={Clock} size={16} className="text-primary" />
                    <Text className="text-xs font-bold text-foreground">
                      Time Window #{index + 1}
                    </Text>
                  </View>
                  {timeSlots.length > 1 && (
                    <PressableScale
                      accessibilityRole="button"
                      onPress={() => removeTimeSlot(index)}
                      className="min-h-11 px-3 py-2 rounded-xl bg-destructive/10 border border-destructive/20 flex-row items-center justify-center gap-1"
                    >
                      <Icon as={Trash2} size={12} className="text-destructive" />
                      <Text className="text-xs font-bold text-destructive">Remove</Text>
                    </PressableScale>
                  )}
                </View>

                <View className="flex-row items-center gap-3">
                  <View className="flex-1">
                    <TextInput
                      label="Start Time"
                      value={slot.startTime}
                      onChangeText={(txt) => updateTimeSlot(index, 'startTime', txt)}
                      placeholder="e.g. 07:30 AM"
                      inputClassName="text-xs font-semibold"
                    />
                  </View>

                  <View className="pt-4">
                    <Text className="text-xs font-bold text-muted-foreground">to</Text>
                  </View>

                  <View className="flex-1">
                    <TextInput
                      label="End Time"
                      value={slot.endTime}
                      onChangeText={(txt) => updateTimeSlot(index, 'endTime', txt)}
                      placeholder="e.g. 09:00 AM"
                      inputClassName="text-xs font-semibold"
                    />
                  </View>
                </View>
              </View>
            ))}
          </View>

          <View className="p-3 bg-muted/20 border border-border rounded-xl mt-1">
            <Text variant="muted" className="text-xs text-center">
              Multi-use cab passes are valid for 30 days on the selected weekdays & time slots.
            </Text>
          </View>
        </>
      )}
    </KeyboardAwareScrollView>
  );
};

export default CabScheduleStep;

