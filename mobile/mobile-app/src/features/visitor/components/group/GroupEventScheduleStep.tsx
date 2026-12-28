import { Icon } from '@/components/ui/icon';
import React, { useState } from 'react';
import { View, Platform } from 'react-native';
import { useFormContentStyle } from '../shared/useFormContentStyle';
import { PressableScale } from '@/lib/theme';
import { Text } from '@/components/ui/text';
import { TextInput } from '@/components/forms/TextInput';
import { PhoneInput } from '@/components/forms/PhoneInput';
import { ContactPickerButton } from '@/components/forms/ContactPickerButton';
import { Button } from '@/components/ui/button';
import { DatePickerModal } from '@/components/common/DatePickerModal';
import { DatePicker } from '@/components/common/DatePicker';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';
import { toLocalDateKey } from '../../utils/localDate';
import { GroupVisitDetailsData } from './GroupVisitDetailsStep';
import { GroupGuestItem } from './AddGroupGuestsStep';
import { Users, Calendar, Sparkles, UserPlus, Trash2, User } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { validatePhone } from '@/src/utils/validation';
import { isValidAadhaar, maskAadhaar, normalizeAadhaar } from '@/src/utils/aadhaar';
import { AadhaarNumberInput } from '../shared/AadhaarNumberInput';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export interface GroupEventScheduleStepProps {
  data: GroupVisitDetailsData;
  onChange: (data: GroupVisitDetailsData) => void;
  guests?: GroupGuestItem[];
  onAddGuest?: (guest: GroupGuestItem) => void;
  onRemoveGuest?: (id: string) => void;
  error?: string;
}

export const GroupEventScheduleStep: React.FC<GroupEventScheduleStepProps> = ({
  data,
  onChange,
  guests = [],
  onAddGuest,
  onRemoveGuest,
  error,
}) => {
  const formContentStyle = useFormContentStyle();
  const { t } = useTranslation();
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [newGuestName, setNewGuestName] = useState('');
  const [newGuestPhone, setNewGuestPhone] = useState('');
  const [newGuestAadhaar, setNewGuestAadhaar] = useState('');
  const [guestError, setGuestError] = useState('');
  const timePreset = data.timePreset || 'FULL_DAY';

  const handleAddGuest = () => {
    if (!newGuestName.trim()) {
      setGuestError('Guest name is required');
      return;
    }
    if (newGuestPhone && newGuestPhone.trim() && !validatePhone(newGuestPhone).isValid) {
      setGuestError('Enter a valid phone number');
      return;
    }
    if (newGuestAadhaar.trim() && !isValidAadhaar(newGuestAadhaar)) {
      setGuestError('Aadhaar number must contain exactly 12 digits');
      return;
    }
    setGuestError('');
    onAddGuest?.({
      id: `guest-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      name: newGuestName.trim(),
      phone: newGuestPhone.trim(),
      aadhaarNumber: newGuestAadhaar.trim() ? normalizeAadhaar(newGuestAadhaar) : undefined,
    });
    setNewGuestName('');
    setNewGuestPhone('');
    setNewGuestAadhaar('');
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
      {/* Banner */}
      <View className="bg-primary/5 border border-primary/20 rounded-2xl p-4 flex-row items-center gap-3">
        <View className="h-11 w-11 rounded-xl bg-primary/10 items-center justify-center shrink-0">
          <Icon as={Users} size={20} className="text-primary" />
        </View>
        <View className="flex-1 min-w-0">
          <Text className="text-sm font-bold text-foreground">
            {t('group_visit_pass', 'Group Visit & Event Pass')}
          </Text>
          <Text variant="muted" className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
            {t('group_visit_sub', 'Pre-approve multiple guests for celebrations, parties, or meetings.')}
          </Text>
        </View>
      </View>

      {/* Card 1: Event Details */}
      <View className="bg-card border border-border rounded-2xl p-4 gap-4 shadow-xs">
        <View className="flex-row items-center justify-between mb-0.5">
          <Text className="text-sm font-bold text-foreground">
            {t('event_details', '1. Event Details')}
          </Text>
          <Text variant="muted" className="text-xs">
            {t('required', 'Required')}
          </Text>
        </View>

        {/* Event Title */}
        <TextInput
          label={t('event_title', 'Event / Occasion Name')}
          required
          value={data.eventTitle}
          onChangeText={(text) => onChange({ ...data, eventTitle: text })}
          placeholder="e.g. Housewarming Party, Team Lunch"
          autoCapitalize="words"
          leftIcon={<Icon as={Sparkles} size={16} className="text-muted-foreground" />}
        />

        {/* Expected Passes / Headcount */}
        <TextInput
          label={t('expected_guests_count', 'Estimated Headcount / Passes Needed')}
          value={data.numberOfPasses}
          onChangeText={(text) => onChange({ ...data, numberOfPasses: text })}
          placeholder="e.g. 20"
          keyboardType="numeric"
          inputClassName="font-mono"
          helperText={t('passes_note', 'Determines the total entry barcode limit for this gathering.')}
          leftIcon={<Icon as={Users} size={16} className="text-muted-foreground" />}
        />

        {/* Event Host / Coordinator Aadhaar Number (Optional) */}
        <AadhaarNumberInput
          label={t('event_aadhaar_optional', 'Organizer Aadhaar Number (Optional)')}
          value={data.aadhaarNumber || ''}
          onChangeText={(aadhaarNumber) => onChange({ ...data, aadhaarNumber })}
          helperText={t('aadhaar_optional_helper', 'Optional 12-digit ID for gate verification')}
        />
      </View>

      {/* Card 2: Event Timing (3-Column Side-by-Side Grid with Generous Spacing) */}
      <View className="bg-card border border-border rounded-2xl p-4 gap-3. shadow-xs5 shadow-xs">
        <View className="flex-row items-center justify-between mb-1">
          <Text className="text-sm font-bold text-foreground">
            {t('event_date_label', '2. Event Date')}
          </Text>
          <PressableScale
            onPress={() => setDatePickerOpen(true)}
            className="flex-row items-center gap-2 bg-primary/10 border border-primary/25 px-3 py-2 rounded-xl active:bg-primary/20 min-h-[2.75rem]"
            accessibilityRole="button"
            accessibilityLabel={t('select_event_date', 'Select event date')}
          >
            <Icon as={Calendar} size={14} className="text-primary" />
            <Text className="text-xs font-bold text-primary-ink">
              {data.visitDate || toLocalDateKey()}
            </Text>
          </PressableScale>
        </View>

        {(() => {
          const todayKey = toLocalDateKey(new Date());
          const tomorrowKey = toLocalDateKey(new Date(Date.now() + 86400000));
          const activeDate = data.visitDate || todayKey;
          const activePreset =
            timePreset === 'CUSTOM' && activeDate !== todayKey && activeDate !== tomorrowKey
              ? 'PICK_DATE'
              : activeDate === tomorrowKey
              ? 'TOMORROW'
              : timePreset === 'CUSTOM'
              ? 'PICK_DATE'
              : 'TODAY';

          return (
            <View className="gap-3">
              <View className="flex-row flex-wrap gap-2">
                {[
                  { id: 'TODAY', label: t('today', 'Today'), desc: t('valid_all_day', 'Valid all day'), dateKey: todayKey, preset: 'FULL_DAY' },
                  { id: 'TOMORROW', label: t('tomorrow', 'Tomorrow'), desc: t('valid_all_day', 'Valid all day'), dateKey: tomorrowKey, preset: 'FULL_DAY' },
                  { id: 'PICK_DATE', label: t('pick_date', 'Pick Date'), desc: t('calendar', 'Calendar'), dateKey: activeDate, preset: 'CUSTOM' },
                ].map((preset) => {
                  const isSelected = activePreset === preset.id;
                  return (
                    <PressableScale
                      accessibilityRole="button"
                      key={preset.id}
                      onPress={() =>
                        onChange({
                          ...data,
                          timePreset: preset.preset as any,
                          visitDate: preset.dateKey,
                        })
                      }
                      className={`flex-1 min-w-[5.75rem] min-h-[4.25rem] py-2.5 px-2 rounded-xl border items-center justify-center gap-1 ${
                        isSelected
                          ? 'bg-primary/10 border-primary'
                          : 'bg-muted/20 border-border active:bg-muted/40'
                      }`}
                    >
                      <Icon as={Calendar} size={15} className={isSelected ? 'text-primary' : 'text-muted-foreground'} />
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.85}
                        className={`text-xs font-semibold text-center ${
                          isSelected ? 'text-primary font-bold' : 'text-foreground'
                        }`}
                      >
                        {preset.label}
                      </Text>
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                        variant="muted"
                        className="text-[0.625rem] text-center"
                      >
                        {preset.desc}
                      </Text>
                    </PressableScale>
                  );
                })}
              </View>

              <DatePicker
                label={t('selected_event_date', 'Selected Event Date')}
                value={activeDate ? new Date(activeDate + 'T00:00:00') : new Date()}
                onChange={(date) =>
                  onChange({
                    ...data,
                    timePreset: 'CUSTOM',
                    visitDate: toLocalDateKey(date),
                  })
                }
                minDate={new Date()}
              />
            </View>
          );
        })()}
      </View>

      {/* Card 3: Guest List (Inline 1-Step Addition with Clean Spacing) */}
      <View className="bg-card border border-border rounded-2xl p-4 gap-4 shadow-xs">
        <View className="flex-row items-center justify-between mb-0.5">
          <Text className="text-sm font-bold text-foreground">
            3. Guest List ({guests.length} Added)
          </Text>
          <Text variant="muted" className="text-xs">
            Optional Pre-Registration
          </Text>
        </View>

        {guestError ? (
          <Text className="text-xs text-destructive font-medium">{guestError}</Text>
        ) : null}

        <TextInput
          label="Guest Name"
          required
          placeholder="e.g. Ananya Roy"
          value={newGuestName}
          onChangeText={setNewGuestName}
          leftIcon={<Icon as={User} size={16} className="text-muted-foreground" />}
        />

        <PhoneInput
          label="Phone Number (Optional)"
          value={newGuestPhone}
          onChangeText={setNewGuestPhone}
          testID="group-guest-phone"
          rightElement={
            <ContactPickerButton
              onPick={(c) => {
                if (c.name) setNewGuestName(c.name);
                if (c.phone) setNewGuestPhone(c.phone);
              }}
            />
          }
        />

        <AadhaarNumberInput
          label="Guest Aadhaar Number (Optional)"
          value={newGuestAadhaar}
          onChangeText={setNewGuestAadhaar}
        />

        <Button
          variant="outline"
          onPress={handleAddGuest}
          className="h-10 rounded-xl flex-row items-center justify-center gap-2"
        >
          <Icon as={UserPlus} size={15} className="text-foreground" />
          <Text className="text-xs font-bold text-foreground">Add Guest to List</Text>
        </Button>

        {/* Added Guests Chip List */}
        {guests.length > 0 && (
          <View className="gap-2 pt-2 border-t border-border">
            {guests.map((g) => (
              <View
                key={g.id}
                className="flex-row items-center justify-between bg-muted/30 border border-border px-3 py-2 rounded-xl"
              >
                <View className="flex-row items-center gap-2">
                  <Icon as={User} size={14} className="text-primary" />
                  <Text className="text-xs font-semibold text-foreground">{g.name}</Text>
                  {g.phone ? (
                    <Text variant="muted" className="text-2xs">({g.phone})</Text>
                  ) : null}
                  {g.aadhaarNumber ? (
                    <Text variant="muted" className="text-2xs font-mono">
                      · {maskAadhaar(g.aadhaarNumber)}
                    </Text>
                  ) : null}
                </View>
                {onRemoveGuest ? (
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel={`Remove guest ${g.name}`}
                    onPress={() => onRemoveGuest(g.id)}
                    className="p-1 min-h-[2.75rem] min-w-[2.75rem] justify-center items-center"
                  >
                    <Icon as={Trash2} size={14} className="text-destructive" />
                  </PressableScale>
                ) : null}
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Date Picker Modal */}
      <DatePickerModal
        visible={datePickerOpen}
        onClose={() => setDatePickerOpen(false)}
        selectedDate={
          data.visitDate ? new Date(data.visitDate + 'T12:00:00') : new Date()
        }
        onSelectDate={(date: Date) => {
          onChange({
            ...data,
            visitDate: toLocalDateKey(date),
          });
          setDatePickerOpen(false);
        }}
        title={t('select_event_date', 'Select Event Date')}
        minDate={new Date()}
      />
    </KeyboardAwareScrollView>
  );
};

export default GroupEventScheduleStep;
