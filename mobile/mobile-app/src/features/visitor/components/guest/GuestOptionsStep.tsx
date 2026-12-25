import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View, Platform } from 'react-native';
import { useFormContentStyle } from '../shared/useFormContentStyle';
import { PressableScale } from '@/lib/theme';
import { Text } from '@/components/ui/text';
import { TextInput } from '@/components/forms/TextInput';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';
import { GuestDetailsData } from './GuestDetailsStep';
import { GuestScheduleData } from './GuestScheduleStep';
import { GuestPassOptionsData } from './GuestPassOptionsStep';
import { Car, ShieldCheck, Repeat, User, Calendar, MessageSquare, Check } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export interface GuestOptionsStepProps {
  details: GuestDetailsData;
  schedule: GuestScheduleData;
  options: GuestPassOptionsData;
  onOptionsChange: (data: GuestPassOptionsData) => void;
}

export const GuestOptionsStep: React.FC<GuestOptionsStepProps> = ({
  details,
  schedule,
  options,
  onOptionsChange,
}) => {
  const formContentStyle = useFormContentStyle();
  const { t } = useTranslation();
  const entryMode = options.entryMode || 'SINGLE';

  return (
    <KeyboardAwareScrollView {...screenScrollProps}
      extraScrollHeight={Platform.OS === 'ios' ? 70 : 80}
      className="flex-1 bg-background"
      contentContainerClassName="p-4 pb-48 gap-4" contentContainerStyle={formContentStyle}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
    >
      {/* Visual Quick Summary Card */}
      <View className="bg-primary/5 border border-primary/20 rounded-2xl p-4 gap-3">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <Icon as={User} size={18} className="text-primary" />
            <Text className="text-sm font-bold text-foreground">
              {details.visitorName || 'Guest Visitor'}
            </Text>
          </View>
          <View className="bg-primary/10 px-3 py-1 rounded-full border border-primary/20">
            <Text className="text-2xs font-bold text-primary-ink">
              {schedule.timeSlot === 'NOW' ? 'Arriving Now' : schedule.timeSlot}
            </Text>
          </View>
        </View>

        <View className="flex-row items-center gap-3 text-xs text-muted-foreground">
          {details.phone ? (
            <Text variant="muted" className="text-xs">
{details.phone}
            </Text>
          ) : null}
          {details.purpose ? (
            <Text variant="muted" className="text-xs">
{details.purpose}
            </Text>
          ) : null}
        </View>
      </View>

      {/* Card 1: Entry Mode */}
      <View className="bg-card border border-border rounded-2xl p-4 gap-3 shadow-xs">
        <Text className="text-sm font-bold text-foreground">
          {t('entry_mode_title', 'Entry Mode')}
        </Text>

        <View className="flex-row gap-2">
          {[
            {
              id: 'SINGLE',
              label: 'Single Entry',
              desc: 'Pass expires after 1 checkout',
              icon: ShieldCheck,
            },
            {
              id: 'MULTIPLE',
              label: 'Multi-Entry',
              desc: 'Valid for multiple gate visits',
              icon: Repeat,
            },
          ].map((mode) => {
            const isSelected = entryMode === mode.id;
            const IconComp = mode.icon;
            return (
              <PressableScale
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                key={mode.id}
                onPress={() =>
                  onOptionsChange({
                    ...options,
                    entryMode: mode.id as any,
                  })
                }
                className={`flex-1 min-h-[3.625rem] p-3 rounded-xl border gap-1 ${
                  isSelected
                    ? 'bg-primary/10 border-primary'
                    : 'bg-muted/30 border-border'
                }`}
              >
                <View className="flex-row items-center gap-2">
                  <IconComp
                    size={15}
                    className={isSelected ? 'text-primary' : 'text-muted-foreground'}
                  />
                  <Text
                    className={`text-xs font-bold ${
                      isSelected ? 'text-primary-ink' : 'text-foreground'
                    }`}
                  >
                    {mode.label}
                  </Text>
                </View>
                <Text variant="muted" className="text-2xs">
                  {mode.desc}
                </Text>
              </PressableScale>
            );
          })}
        </View>
      </View>

      {/* Card 2: Vehicle Registration (Optional) */}
      <View className="bg-card border border-border rounded-2xl p-4 gap-3 shadow-xs">
        <View className="flex-row items-center justify-between">
          <Text className="text-sm font-bold text-foreground">
            {t('vehicle_plate_optional', 'Vehicle Number (Optional)')}
          </Text>
          <View className="flex-row items-center gap-1">
            <Icon as={Car} size={14} className="text-muted-foreground" />
            <Text variant="muted" className="text-xs">
              ANPR Auto-Gate
            </Text>
          </View>
        </View>

        <TextInput
          accessibilityLabel={t('vehicle_plate_optional', 'Vehicle Number (Optional)')}
          value={options.vehicleNo}
          onChangeText={(text) =>
            onOptionsChange({ ...options, vehicleNo: text.toUpperCase() })
          }
          placeholder="e.g. KA-01-AB-1234 (Optional)"
          autoCapitalize="characters"
          autoCorrect={false}
          inputClassName="font-mono text-sm"
          leftIcon={<Icon as={Car} size={16} className="text-muted-foreground" />}
        />
        <Text variant="muted" className="text-2xs">
          Pre-registering license plate allows automatic boom barrier opening upon vehicle arrival.
        </Text>
      </View>

      {/* Card 3: Gate & Security Instructions */}
      <View className="bg-card border border-border rounded-2xl p-4 gap-3 shadow-xs">
        <View className="flex-row items-center gap-2">
          <Icon as={MessageSquare} size={16} className="text-primary" />
          <Text className="text-sm font-bold text-foreground">
            {t('gate_instructions', 'Security Instructions (Optional)')}
          </Text>
        </View>

        <TextInput
          accessibilityLabel={t('gate_instructions', 'Security Instructions (Optional)')}
          value={options.gateInstructions}
          onChangeText={(text) =>
            onOptionsChange({ ...options, gateInstructions: text })
          }
          placeholder="e.g. Direct guest to Visitor Parking Bay #3"
          leftIcon={<Icon as={MessageSquare} size={16} className="text-muted-foreground" />}
        />
      </View>
    </KeyboardAwareScrollView>
  );
};

export default GuestOptionsStep;
