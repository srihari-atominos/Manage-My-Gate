import React from 'react';
import { View, ScrollView } from 'react-native';
import { useFormContentStyle } from '../shared/useFormContentStyle';
import { PressableScale } from '@/lib/theme';
import { Text } from '@/components/ui/text';
import { TimePicker } from '@/components/common/TimePicker';
import { Clock, Sun, Sunset, Moon } from 'lucide-react-native';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
const formatTimeToAmPm = (d: Date): string => {
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
};

const parseTimeToDate = (timeStr?: string): Date => {
  const d = new Date();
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

export interface ServiceTimeWindowData {
  startTime: string;
  endTime: string;
  preset: 'MORNING' | 'EVENING' | 'FULL_DAY' | 'CUSTOM';
}

export interface ServiceTimeWindowStepProps {
  data: ServiceTimeWindowData;
  onChange: (data: ServiceTimeWindowData) => void;
}

const TIME_SLOT_PRESETS = [
  { id: 'MORNING', label: 'Morning Slot (08:00 AM - 01:00 PM)', startTime: '08:00 AM', endTime: '01:00 PM', icon: Sun },
  { id: 'EVENING', label: 'Evening Slot (04:00 PM - 09:00 PM)', startTime: '04:00 PM', endTime: '09:00 PM', icon: Sunset },
  { id: 'FULL_DAY', label: 'Full Work Day (07:00 AM - 08:00 PM)', startTime: '07:00 AM', endTime: '08:00 PM', icon: Clock },
  { id: 'CUSTOM', label: 'Custom Time Slot', startTime: '09:00 AM', endTime: '06:00 PM', icon: Clock },
];

export const ServiceTimeWindowStep: React.FC<ServiceTimeWindowStepProps> = ({
  data,
  onChange,
}) => {
  const formContentStyle = useFormContentStyle();
  const handleSelectPreset = (preset: any) => {
    onChange({
      preset: preset.id,
      startTime: preset.startTime,
      endTime: preset.endTime,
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
          Daily Allowed Time Window
        </Text>
        <Text variant="muted" className="text-xs">
          Select daily hours during which staff can pass through gate security.
        </Text>
      </View>

      <View className="gap-3">
        {TIME_SLOT_PRESETS.map((slot) => {
          const isSelected = data.preset === slot.id;
          const IconComp = slot.icon;
          return (
            <PressableScale
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              key={slot.id}
              onPress={() => handleSelectPreset(slot)}
              className={`p-4 rounded-2xl border flex-row items-center justify-between ${
                isSelected
                  ? 'bg-primary/10 border-primary'
                  : 'bg-card border-border'
              }`}
            >
              <View className="flex-row items-center gap-3">
                <IconComp
                  size={20}
                  className={isSelected ? 'text-primary' : 'text-muted-foreground'}
                />
                <Text
                  className={`text-xs font-bold ${
                    isSelected ? 'text-primary-ink' : 'text-foreground'
                  }`}
                >
                  {slot.label}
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

      {data.preset === 'CUSTOM' ? (
        <View className="bg-card border border-border/60 rounded-2xl p-4 gap-3 shadow-xs">
          <TimePicker
            label="Allowed Start Time"
            value={parseTimeToDate(data.startTime || '09:00 AM')}
            onChange={(val) => onChange({ ...data, startTime: formatTimeToAmPm(val) })}
          />
          <TimePicker
            label="Allowed End Time"
            value={parseTimeToDate(data.endTime || '06:00 PM')}
            onChange={(val) => onChange({ ...data, endTime: formatTimeToAmPm(val) })}
          />
        </View>
      ) : null}
    </ScrollView>
  );
};
