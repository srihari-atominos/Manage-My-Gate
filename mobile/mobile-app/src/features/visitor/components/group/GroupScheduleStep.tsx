import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View, ScrollView } from 'react-native';
import { useFormContentStyle } from '../shared/useFormContentStyle';
import { PressableScale } from '@/lib/theme';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/input';
import { Calendar, Clock, Sun, Sunset, Sparkles } from 'lucide-react-native';
import { GroupVisitDetailsData, TimePresetType } from './GroupVisitDetailsStep';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export interface GroupScheduleStepProps {
  data: GroupVisitDetailsData;
  onChange: (data: GroupVisitDetailsData) => void;
  errors?: Partial<Record<keyof GroupVisitDetailsData, string>>;
}

const TIME_PRESETS = [
  { id: 'FULL_DAY', label: 'Full Event Day', timeRange: '07:00 AM - 11:59 PM', startTime: '07:00 AM', endTime: '11:59 PM', icon: Sparkles },
  { id: 'EVENING', label: 'Evening Party', timeRange: '04:00 PM - 11:00 PM', startTime: '04:00 PM', endTime: '11:00 PM', icon: Sunset },
  { id: 'LUNCH', label: 'Lunch / Day Event', timeRange: '11:00 AM - 04:00 PM', startTime: '11:00 AM', endTime: '04:00 PM', icon: Sun },
  { id: 'CUSTOM', label: 'Custom Hours', timeRange: 'Specify exact times', startTime: '09:00 AM', endTime: '06:00 PM', icon: Clock },
];

const TIME_PILLS = ['08:00 AM', '11:00 AM', '02:00 PM', '05:00 PM', '08:00 PM', '11:00 PM'];

export const GroupScheduleStep: React.FC<GroupScheduleStepProps> = ({
  data,
  onChange,
  errors = {},
}) => {
  const formContentStyle = useFormContentStyle();
  const updateField = (field: keyof GroupVisitDetailsData, value: any) => {
    onChange({
      ...data,
      [field]: value,
    });
  };

  const handleSelectPreset = (preset: typeof TIME_PRESETS[number]) => {
    onChange({
      ...data,
      timePreset: preset.id as TimePresetType,
      startTime: preset.startTime,
      endTime: preset.endTime,
    });
  };

  return (
    <KeyboardAwareScrollView {...screenScrollProps}
      className="flex-1 bg-background"
      contentContainerClassName="p-4 gap-4" contentContainerStyle={formContentStyle}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    >
      <View className="gap-1">
        <Text variant="large" className="font-bold text-foreground">
          Event Schedule & Time Window
        </Text>
        <Text variant="muted" className="text-xs">
          Select date and time range for your group event.
        </Text>
      </View>

      <View className="bg-card border border-border rounded-2xl p-4 gap-4 shadow-xs">
        {/* Visit Date Input */}
        <Input
          label="Event Date (YYYY-MM-DD)"
          placeholder="2026-08-05"
          leftIcon={<Icon as={Calendar} size={18} className="text-muted-foreground" />}
          value={data.visitDate}
          onChangeText={(val) => updateField('visitDate', val)}
          error={errors.visitDate}
        />

        {/* Time Range Preset Selection */}
        <View className="gap-2">
          <Text className="text-xs font-bold text-foreground">Event Time Slot</Text>
          <View className="gap-2">
            {TIME_PRESETS.map((preset) => {
              const isSelected = (data.timePreset || 'FULL_DAY') === preset.id;
              const IconComp = preset.icon;
              return (
                <PressableScale
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  key={preset.id}
                  onPress={() => handleSelectPreset(preset)}
                  className={`p-4 rounded-xl border flex-row items-center justify-between ${
                    isSelected
                      ? 'bg-primary/10 border-primary'
                      : 'bg-background border-border'
                  }`}
                >
                  <View className="flex-row items-center gap-3">
                    <IconComp
                      size={18}
                      className={isSelected ? 'text-primary' : 'text-muted-foreground'}
                    />
                    <View>
                      <Text
                        className={`text-xs font-bold ${
                          isSelected ? 'text-primary-ink' : 'text-foreground'
                        }`}
                      >
                        {preset.label}
                      </Text>
                      <Text variant="muted" className="text-2xs">
                        {preset.timeRange}
                      </Text>
                    </View>
                  </View>

                  <View
                    className={`w-4 h-4 rounded-full border items-center justify-center ${
                      isSelected ? 'border-primary bg-primary' : 'border-muted-foreground/40'
                    }`}
                  >
                    {isSelected ? <View className="w-1.5 h-1.5 rounded-full bg-primary-foreground" /> : null}
                  </View>
                </PressableScale>
              );
            })}
          </View>
        </View>

        {/* Custom Time Selection (Stacked Full Width) */}
        {data.timePreset === 'CUSTOM' && (
          <View className="gap-3 pt-2 border-t border-border">
            <Input
              label="Start Time"
              placeholder="e.g. 06:00 PM"
              leftIcon={<Icon as={Clock} size={18} className="text-muted-foreground" />}
              value={data.startTime}
              onChangeText={(val) => updateField('startTime', val)}
              error={errors.startTime}
            />

            {/* Quick Time Pills for Start Time */}
            <View className="flex-row flex-wrap gap-2">
              {TIME_PILLS.map((pill) => (
                <PressableScale
                  accessibilityState={{ selected: data.startTime === pill }}
                  accessibilityRole="button"
                  key={`start-${pill}`}
                  onPress={() => updateField('startTime', pill)}
                  className={`px-3 py-2 rounded-lg border text-xs ${
                    data.startTime === pill ? 'bg-primary border-primary' : 'bg-background border-border'
                  } min-h-[2.75rem] justify-center`}
                >
                  <Text className={`text-xs font-semibold ${data.startTime === pill ? 'text-primary-foreground' : 'text-foreground'}`}>
                    {pill}
                  </Text>
                </PressableScale>
              ))}
            </View>

            <Input
              label="End Time"
              placeholder="e.g. 11:00 PM"
              leftIcon={<Icon as={Clock} size={18} className="text-muted-foreground" />}
              value={data.endTime}
              onChangeText={(val) => updateField('endTime', val)}
              error={errors.endTime}
            />

            {/* Quick Time Pills for End Time */}
            <View className="flex-row flex-wrap gap-2">
              {TIME_PILLS.map((pill) => (
                <PressableScale
                  accessibilityState={{ selected: data.endTime === pill }}
                  accessibilityRole="button"
                  key={`end-${pill}`}
                  onPress={() => updateField('endTime', pill)}
                  className={`px-3 py-2 rounded-lg border text-xs ${
                    data.endTime === pill ? 'bg-primary border-primary' : 'bg-background border-border'
                  } min-h-[2.75rem] justify-center`}
                >
                  <Text className={`text-xs font-semibold ${data.endTime === pill ? 'text-primary-foreground' : 'text-foreground'}`}>
                    {pill}
                  </Text>
                </PressableScale>
              ))}
            </View>
          </View>
        )}
      </View>
    </KeyboardAwareScrollView>
  );
};
