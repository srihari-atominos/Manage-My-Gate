import React, { useState } from 'react';
import { View, TouchableOpacity, Platform } from 'react-native';
import { Text } from '@/components/ui/text';
import { TextInput } from '@/components/forms/TextInput';
import { PhoneInput } from '@/components/forms/PhoneInput';
import { ContactPickerButton } from '@/components/forms/ContactPickerButton';
import { DatePickerModal } from '@/components/common/DatePickerModal';
import { DatePicker } from '@/components/common/DatePicker';
import { TimePicker } from '@/components/common/TimePicker';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';
import { toLocalDateKey } from '../../utils/localDate';
import { GuestDetailsData } from './GuestDetailsStep';
import { GuestScheduleData } from './GuestScheduleStep';
import { GuestPassOptionsData } from './GuestPassOptionsStep';
import {
  User,
  Calendar,
  Clock,
  Car,
  ShieldCheck,
  Repeat,
  MessageSquare,
  Check,
} from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';

export interface GuestDetailsTimingStepProps {
  details: GuestDetailsData;
  onDetailsChange: (data: GuestDetailsData) => void;
  schedule: GuestScheduleData;
  onScheduleChange: (data: GuestScheduleData) => void;
  options?: GuestPassOptionsData;
  onOptionsChange?: (data: GuestPassOptionsData) => void;
  error?: string;
}

const GUEST_TIME_SLOTS = [
  { id: 'NOW', label: 'Arriving Now', desc: 'Valid 4 hrs' },
  { id: 'FULL_DAY', label: 'Full Day', desc: 'Until 12 AM' },
  { id: 'CUSTOM', label: 'Custom Timing', desc: 'Pick date & hours' },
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

export const GuestDetailsTimingStep: React.FC<GuestDetailsTimingStepProps> = ({
  details,
  onDetailsChange,
  schedule,
  onScheduleChange,
  options,
  onOptionsChange,
  error,
}) => {
  const { t } = useTranslation();
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const selectedSlot = schedule.timeSlot || 'NOW';
  const entryMode = options?.entryMode || 'SINGLE';

  return (
    <KeyboardAwareScrollView
      extraScrollHeight={Platform.OS === 'ios' ? 70 : 80}
      className="flex-1 bg-background"
      contentContainerClassName="p-4 sm:p-5 pb-52 gap-5"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
    >
      {/* Banner */}
      <View className="bg-primary/5 border border-primary/20 rounded-2xl p-3.5 sm:p-4 flex-row items-center gap-3 sm:gap-3.5">
        <View className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-primary/10 items-center justify-center shrink-0">
          <User size={20} className="text-primary" />
        </View>
        <View className="flex-1 min-w-0">
          <Text className="text-sm font-bold text-foreground">
            {t('guest_invite_title', 'Guest Invitation Details')}
          </Text>
          <Text variant="muted" className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
            {t('guest_invite_sub', 'Pre-approve individual friends or relatives for seamless entry.')}
          </Text>
        </View>
      </View>

      {/* Card 1: Guest Information (Purpose removed per directive) */}
      <View className="bg-card border border-border/80 rounded-2xl p-4.5 sm:p-5 gap-4 shadow-2xs">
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
          leftIcon={<User size={18} className="text-muted-foreground" />}
        />

        {/* Guest Phone + Integrated Contact Picker */}
        <PhoneInput
          label={t('phone_number', 'Phone Number')}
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
      </View>

      {/* Card 2: Visit Schedule (3-Column Side-by-Side Grid with Generous Spacing) */}
      <View className="bg-card border border-border/80 rounded-2xl p-4.5 sm:p-5 gap-3.5 shadow-2xs">
        <View className="flex-row items-center justify-between mb-1">
          <Text className="text-sm font-bold text-foreground">
            {t('visit_schedule', '2. Visit Schedule')}
          </Text>
          <TouchableOpacity
            onPress={() => setDatePickerOpen(true)}
            activeOpacity={0.7}
            className="flex-row items-center gap-1.5 bg-primary/10 border border-primary/25 px-3 py-1.5 rounded-xl active:bg-primary/20"
            accessibilityRole="button"
            accessibilityLabel={t('select_visit_date', 'Select visit date')}
          >
            <Calendar size={14} className="text-primary" />
            <Text className="text-xs font-bold text-primary">
              {schedule.visitDate || toLocalDateKey()}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Responsive 3-Column Grid */}
        <View className="flex-row flex-wrap gap-2 justify-between">
          {GUEST_TIME_SLOTS.map((slot) => {
            const isSelected = selectedSlot === slot.id;
            return (
              <TouchableOpacity
                key={slot.id}
                onPress={() => onScheduleChange({ ...schedule, timeSlot: slot.id as any })}
                activeOpacity={0.7}
                className={`w-[31.5%] min-h-[70px] py-2.5 px-1 rounded-xl border items-center justify-center gap-1 ${
                  isSelected
                    ? 'bg-primary/10 border-primary'
                    : 'bg-muted/20 border-border active:bg-muted/40'
                }`}
              >
                <Clock size={15} className={isSelected ? 'text-primary' : 'text-muted-foreground'} />
                <Text
                  numberOfLines={2}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                  className={`text-[11px] sm:text-[11.5px] font-semibold text-center leading-tight ${
                    isSelected ? 'text-primary font-bold' : 'text-foreground'
                  }`}
                >
                  {slot.label}
                </Text>
                <Text
                  numberOfLines={1}
                  variant="muted"
                  className="text-[10px] text-center leading-3"
                >
                  {slot.desc}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {selectedSlot === 'CUSTOM' ? (
          <View className="mt-2.5 p-3.5 bg-muted/40 border border-border rounded-xl gap-3">
            <Text className="text-xs font-semibold text-foreground">Custom Arrival Window</Text>
            <DatePicker
              label="Visit Date"
              value={schedule.visitDate ? new Date(schedule.visitDate + 'T00:00:00') : new Date()}
              onChange={(date) => onScheduleChange({ ...schedule, visitDate: toLocalDateKey(date) })}
              minDate={new Date()}
            />
            <View className="flex-row gap-2">
              <View className="flex-1">
                <TimePicker
                  label="Start Time"
                  value={parseTimeToDate(schedule.customStartTime || '02:00 PM', schedule.visitDate)}
                  onChange={(time) => onScheduleChange({ ...schedule, customStartTime: formatTimeToAmPm(time) })}
                />
              </View>
              <View className="flex-1">
                <TimePicker
                  label="End Time"
                  value={parseTimeToDate(schedule.customEndTime || '06:00 PM', schedule.visitDate)}
                  onChange={(time) => onScheduleChange({ ...schedule, customEndTime: formatTimeToAmPm(time) })}
                />
              </View>
            </View>
          </View>
        ) : null}
      </View>

      {/* Card 3: Entry Mode & Vehicle (Direct 1-Step Unified Layout) */}
      {options && onOptionsChange && (
        <View className="bg-card border border-border/80 rounded-2xl p-4.5 sm:p-5 gap-4 shadow-2xs">
          <Text className="text-sm font-bold text-foreground mb-0.5">
            {t('entry_details', '3. Entry Options')}
          </Text>

          {/* Entry Mode Chips */}
          <View className="flex-row gap-2.5">
            {[
              { id: 'SINGLE', label: 'Single Entry', desc: '1 checkout', icon: ShieldCheck },
              { id: 'MULTIPLE', label: 'Multi-Entry', desc: 'Multiple visits', icon: Repeat },
            ].map((mode) => {
              const isSelected = entryMode === mode.id;
              const IconComp = mode.icon;
              return (
                <TouchableOpacity
                  key={mode.id}
                  onPress={() =>
                    onOptionsChange({
                      ...options,
                      entryMode: mode.id as any,
                    })
                  }
                  activeOpacity={0.7}
                  className={`flex-1 min-h-[56px] p-2.5 sm:p-3 rounded-xl border flex-row items-center justify-center gap-2 sm:gap-2.5 ${
                    isSelected ? 'bg-primary/10 border-primary' : 'bg-muted/30 border-border'
                  }`}
                >
                  <IconComp size={16} className={`shrink-0 ${isSelected ? 'text-primary' : 'text-muted-foreground'}`} />
                  <View className="min-w-0">
                    <Text
                      numberOfLines={1}
                      className={`text-xs font-bold ${
                        isSelected ? 'text-primary' : 'text-foreground'
                      }`}
                    >
                      {mode.label}
                    </Text>
                    <Text numberOfLines={1} variant="muted" className="text-[10px]">
                      {mode.desc}
                    </Text>
                  </View>
                </TouchableOpacity>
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
            leftIcon={<Car size={16} className="text-muted-foreground" />}
          />

          {/* Gate Instructions (Optional) */}
          <TextInput
            label={t('gate_instructions', 'Security Instructions (Optional)')}
            value={options.gateInstructions}
            onChangeText={(text) =>
              onOptionsChange({ ...options, gateInstructions: text })
            }
            placeholder="e.g. Direct guest to Visitor Parking Bay #3"
            leftIcon={<MessageSquare size={16} className="text-muted-foreground" />}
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
