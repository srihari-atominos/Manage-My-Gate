import { Icon } from '@/components/ui/icon';
import React, { useState } from 'react';
import { View, Platform } from 'react-native';
import { useFormContentStyle } from '../shared/useFormContentStyle';
import { PressableScale } from '@/lib/theme';
import { Text } from '@/components/ui/text';
import { TextInput } from '@/components/forms/TextInput';
import { PhoneInput } from '@/components/forms/PhoneInput';
import { ContactPickerButton } from '@/components/forms/ContactPickerButton';
import { DatePickerModal } from '@/components/common/DatePickerModal';
import { DatePicker } from '@/components/common/DatePicker';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';
import { toLocalDateKey } from '../../utils/localDate';
import { GuestDetailsData } from './GuestDetailsStep';
import { GuestScheduleData } from './GuestScheduleStep';
import { GuestPassOptionsData } from './GuestPassOptionsStep';
import {
  User,
  Calendar,
  Car,
  ShieldCheck,
  Repeat,
  MessageSquare,
} from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { TimePicker } from '@/components/common/TimePicker';
import { AadhaarNumberInput } from '../shared/AadhaarNumberInput';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export interface GuestDetailsTimingStepProps {
  details: GuestDetailsData;
  onDetailsChange: (data: GuestDetailsData) => void;
  schedule: GuestScheduleData;
  onScheduleChange: (data: GuestScheduleData) => void;
  options?: GuestPassOptionsData;
  onOptionsChange?: (data: GuestPassOptionsData) => void;
  error?: string;
}

export const GuestDetailsTimingStep: React.FC<GuestDetailsTimingStepProps> = ({
  details,
  onDetailsChange,
  schedule,
  onScheduleChange,
  options,
  onOptionsChange,
  error,
}) => {
  const formContentStyle = useFormContentStyle();
  const { t } = useTranslation();
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const selectedSlot = schedule.timeSlot || 'NOW';
  const entryMode = options?.entryMode || 'SINGLE';

  return (
    <KeyboardAwareScrollView {...screenScrollProps}
      extraScrollHeight={Platform.OS === 'ios' ? 70 : 80}
      className="flex-1 bg-background"
      contentContainerClassName="p-4 pb-52 gap-4" contentContainerStyle={formContentStyle}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
    >
      {/* Banner */}
      <View className="bg-primary/5 border border-primary/20 rounded-2xl p-4 flex-row items-center gap-3">
        <View className="h-11 w-11 rounded-xl bg-primary/10 items-center justify-center shrink-0">
          <Icon as={User} size={20} className="text-primary" />
        </View>
        <View className="flex-1 min-w-0">
          <Text className="text-sm font-bold text-foreground">
            {t('guest_invite_title', 'Guest Invitation Details')}
          </Text>
          <Text variant="muted" className="text-xs text-muted-foreground mt-0.5 leading-snug">
            {t('guest_invite_sub', 'Pre-approve individual friends or relatives for seamless entry.')}
          </Text>
        </View>
      </View>

      {/* Card 1: Guest Information (Purpose removed per directive) */}
      <View className="bg-card border border-border rounded-2xl p-4 gap-4 shadow-xs">
        <View className="flex-row items-center justify-between mb-0.5">
          <Text className="text-sm font-bold text-foreground">
            {t('guest_info', '1. Guest Information')}
          </Text>
          <Text variant="muted" className="text-xs">
            {t('required', 'Required')}
          </Text>
        </View>

        {/* Guest Name */}
        <TextInput
          label={t('guest_name', 'Guest Full Name')}
          required
          value={details.visitorName}
          onChangeText={(text) => onDetailsChange({ ...details, visitorName: text })}
          placeholder="e.g. Ramesh Chandra"
          autoCapitalize="words"
          leftIcon={<Icon as={User} size={18} className="text-muted-foreground" />}
        />

        {/* Guest Phone + Integrated Contact Picker */}
        <PhoneInput
          label={t('phone_number', 'Phone Number')}
          required
          value={details.phone}
          onChangeText={(phone: string) => onDetailsChange({ ...details, phone })}
          testID="guest-phone"
          helperText={t('guest_phone_sub', 'Used to send WhatsApp/SMS digital QR entry pass')}
          rightElement={
            <ContactPickerButton
              onPick={(contact) => {
                onDetailsChange({
                  ...details,
                  visitorName: details.visitorName || contact.name,
                  phone: contact.phone || details.phone,
                });
              }}
            />
          }
        />

        {/* Guest Aadhaar Number (Optional) */}
        <AadhaarNumberInput
          label={t('aadhaar_number_optional', 'Aadhaar Number (Optional)')}
          value={details.aadhaarNumber || ''}
          onChangeText={(aadhaarNumber) => onDetailsChange({ ...details, aadhaarNumber })}
          helperText={t('aadhaar_optional_helper', 'Optional 12-digit ID for gate verification & blacklist check')}
        />
      </View>

      {/* Card 2: Visit Date (Full-Day Validity) */}
      <View className="bg-card border border-border rounded-2xl p-3.5 sm:p-5 gap-2.5 shadow-2xs">
        <Text className="text-sm font-bold text-foreground">
          {t('visit_date_label', '2. Visit Date')}
        </Text>

        <DatePicker
          label={t('selected_visit_date', 'Selected Visit Date')}
          value={schedule.visitDate ? new Date(schedule.visitDate + 'T00:00:00') : new Date()}
          onChange={(date) =>
            onScheduleChange({
              ...schedule,
              timeSlot: 'CUSTOM',
              visitDate: toLocalDateKey(date),
            })
          }
          minDate={new Date()}
        />
      </View>

      {/* Card 3: Entry Mode & Vehicle (Direct 1-Step Unified Layout) */}
      {options && onOptionsChange && (
        <View className="bg-card border border-border rounded-2xl p-4 gap-4 shadow-xs">
          <Text className="text-sm font-bold text-foreground mb-0.5">
            {t('entry_details', '3. Entry Options')}
          </Text>

          {/* Entry Mode Chips */}
          <View className="flex-row gap-3">
            {[
              { id: 'SINGLE', label: 'Single Entry', desc: '1 checkout', icon: ShieldCheck },
              { id: 'MULTIPLE', label: 'Multi-Entry', desc: 'Multiple visits', icon: Repeat },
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
                  className={`flex-1 min-h-[3.25rem] px-2.5 py-2 rounded-xl border flex-row items-center justify-center gap-2 ${
                    isSelected ? 'bg-primary/10 border-primary' : 'bg-muted/30 border-border'
                  }`}
                >
                  <Icon as={IconComp as any} size={16} className={`shrink-0 ${isSelected ? 'text-primary' : 'text-muted-foreground'}`} />
                  <View className="min-w-0">
                    <Text
                      numberOfLines={1}
                      className={`text-xs font-bold ${
                        isSelected ? 'text-primary-ink' : 'text-foreground'
                      }`}
                    >
                      {mode.label}
                    </Text>
                    <Text numberOfLines={1} variant="muted" className="text-2xs">
                      {mode.desc}
                    </Text>
                  </View>
                </PressableScale>
              );
            })}
          </View>

          {/* Vehicle Number (Optional) */}
          <TextInput
            label={t('vehicle_plate_optional', 'Vehicle Number (Optional)')}
            value={options.vehicleNo}
            onChangeText={(text) =>
              onOptionsChange({ ...options, vehicleNo: text.toUpperCase() })
            }
            placeholder="e.g. KA-01-AB-1234 (Optional)"
            autoCapitalize="characters"
            autoCorrect={false}
            inputClassName="font-mono text-sm"
            helperText="Allows automatic boom barrier opening upon vehicle arrival."
            leftIcon={<Icon as={Car} size={16} className="text-muted-foreground" />}
          />

          {/* Gate Instructions (Optional) */}
          <TextInput
            label={t('gate_instructions', 'Security Instructions (Optional)')}
            value={options.gateInstructions}
            onChangeText={(text) =>
              onOptionsChange({ ...options, gateInstructions: text })
            }
            placeholder="e.g. Direct guest to Visitor Parking Bay #3"
            leftIcon={<Icon as={MessageSquare} size={16} className="text-muted-foreground" />}
          />
        </View>
      )}

      {/* Date Picker Modal */}
      <DatePickerModal
        visible={datePickerOpen}
        onClose={() => setDatePickerOpen(false)}
        selectedDate={
          schedule.visitDate ? new Date(schedule.visitDate + 'T12:00:00') : new Date()
        }
        onSelectDate={(date: Date) => {
          onScheduleChange({
            ...schedule,
            visitDate: toLocalDateKey(date),
          });
          setDatePickerOpen(false);
        }}
        title={t('select_visit_date', 'Select Visit Date')}
        minDate={new Date()}
      />
    </KeyboardAwareScrollView>
  );
};

export default GuestDetailsTimingStep;
