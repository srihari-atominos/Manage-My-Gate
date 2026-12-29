import React from 'react';
import { View, ScrollView } from 'react-native';
import { useFormContentStyle } from '../shared/useFormContentStyle';
import { PressableScale } from '@/lib/theme';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/input';
import { Calendar, Clock, Sparkles } from 'lucide-react-native';
import { DatePicker } from '@/components/common/DatePicker';
import { TimePicker } from '@/components/common/TimePicker';
import { toLocalDateKey } from '../../utils/localDate';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export interface GuestScheduleData {
  visitDate: string;
  timeSlot: string; // 'NOW' | 'FULL_DAY' | 'CUSTOM' | 'TODAY_EVENING' | 'TOMORROW'
  customTimeWindow?: string;
  customStartTime?: string;
  customEndTime?: string;
  /** How many days the pass works, the visit date included. One when missing. */
  days?: number;
}

export interface GuestScheduleStepProps {
  data: GuestScheduleData;
  onChange: (data: GuestScheduleData) => void;
}

const SCHEDULE_PRESETS = [
  { id: 'NOW', label: 'Arriving Now (Valid 4 Hours)', subtitle: 'Immediate single entry' },
  { id: 'FULL_DAY', label: 'Full Day Pass', subtitle: 'Valid until midnight' },
  { id: 'CUSTOM', label: 'Custom Time Window', subtitle: 'Specify custom start/end time' },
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

export const GuestScheduleStep: React.FC<GuestScheduleStepProps> = ({
  data,
  onChange,
}) => {
  const formContentStyle = useFormContentStyle();
  const handleSelectPreset = (id: string) => {
    let visitDate = toLocalDateKey();
    if (id === 'TOMORROW') {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      visitDate = toLocalDateKey(tomorrow);
    }

    onChange({
      ...data,
      timeSlot: id,
      visitDate,
    });
  };

  return (
    <ScrollView {...screenScrollProps}
      className="flex-1 bg-background"
      contentContainerClassName="p-4 gap-4" contentContainerStyle={formContentStyle}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    >
      <View className="gap-1">
        <Text variant="large" className="font-bold text-foreground">
          Visit Schedule & Time Window
        </Text>
        <Text variant="muted" className="text-xs">
          Select when your guest is expected to arrive at the gate.
        </Text>
      </View>

      <View className="gap-3">
        {SCHEDULE_PRESETS.map((preset) => {
          const isSelected = data.timeSlot === preset.id;
          return (
            <PressableScale
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              key={preset.id}
              onPress={() => handleSelectPreset(preset.id)}
              className={`p-4 rounded-2xl border flex-row items-center justify-between ${
                isSelected
                  ? 'bg-primary/10 border-primary'
                  : 'bg-card border-border'
              }`}
            >
              <View className="gap-0.5 flex-1 pe-2">
                <Text
                  className={`text-sm font-bold ${
                    isSelected ? 'text-primary-ink' : 'text-foreground'
                  }`}
                >
                  {preset.label}
                </Text>
                <Text variant="muted" className="text-xs">
                  {preset.subtitle}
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

      {data.timeSlot === 'CUSTOM' ? (
        <View className="bg-card border border-border rounded-2xl p-4 gap-3 shadow-xs">
          <DatePicker
            label="Visit Date"
            value={data.visitDate ? new Date(data.visitDate + 'T00:00:00') : new Date()}
            onChange={(date) => onChange({ ...data, visitDate: toLocalDateKey(date) })}
            minDate={new Date()}
          />
          <View className="flex-row items-center gap-3">
            <View className="flex-1">
              <TimePicker
                label="Start Time"
                value={parseTimeToDate(data.customStartTime || '02:00 PM', data.visitDate)}
                onChange={(time) => onChange({ ...data, customStartTime: formatTimeToAmPm(time) })}
              />
            </View>
            <View className="flex-1">
              <TimePicker
                label="End Time"
                value={parseTimeToDate(data.customEndTime || '06:00 PM', data.visitDate)}
                onChange={(time) => onChange({ ...data, customEndTime: formatTimeToAmPm(time) })}
              />
            </View>
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
};
