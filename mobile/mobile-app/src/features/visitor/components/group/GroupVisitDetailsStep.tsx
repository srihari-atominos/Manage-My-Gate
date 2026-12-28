import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View, ScrollView } from 'react-native';
import { useFormContentStyle } from '../shared/useFormContentStyle';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/input';
import { PartyPopper, Tag, Ticket } from 'lucide-react-native';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export type TimePresetType = 'NOW' | 'FULL_DAY' | 'CUSTOM' | 'EVENING' | 'LUNCH';

export interface GroupVisitDetailsData {
  eventTitle: string;
  purpose: string;
  visitDate: string;
  timePreset: TimePresetType;
  startTime: string;
  endTime: string;
  numberOfPasses: string;
  aadhaarNumber?: string;
}

export interface GroupVisitDetailsStepProps {
  data: GroupVisitDetailsData;
  onChange: (data: GroupVisitDetailsData) => void;
  errors?: Partial<Record<keyof GroupVisitDetailsData, string>>;
}

export const GroupVisitDetailsStep: React.FC<GroupVisitDetailsStepProps> = ({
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

  return (
    <KeyboardAwareScrollView {...screenScrollProps}
      className="flex-1 bg-background"
      contentContainerClassName="p-4 gap-4" contentContainerStyle={formContentStyle}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    >
      <View className="gap-1">
        <Text variant="large" className="font-bold text-foreground">
          Group Event Details
        </Text>
        <Text variant="muted" className="text-xs">
          Provide basic details about your group gathering and set total passes required.
        </Text>
      </View>

      <View className="bg-card border border-border rounded-2xl p-4 gap-4 shadow-xs">
        <Input
          label="Event / Group Title"
          placeholder="e.g. Housewarming Party, Team Lunch"
          leftIcon={<Icon as={PartyPopper} size={18} className="text-muted-foreground" />}
          value={data.eventTitle}
          onChangeText={(val) => updateField('eventTitle', val)}
          error={errors.eventTitle}
        />

        <Input
          label="Total Expected Passes / Tokens"
          placeholder="e.g. 20"
          keyboardType="numeric"
          leftIcon={<Icon as={Ticket} size={18} className="text-muted-foreground" />}
          value={data.numberOfPasses}
          onChangeText={(val) => updateField('numberOfPasses', val)}
          error={errors.numberOfPasses}
        />

        <Input
          label="Event Description / Purpose"
          placeholder="e.g. Celebration at Villa #402"
          leftIcon={<Icon as={Tag} size={18} className="text-muted-foreground" />}
          value={data.purpose}
          onChangeText={(val) => updateField('purpose', val)}
          error={errors.purpose}
        />
      </View>
    </KeyboardAwareScrollView>
  );
};




