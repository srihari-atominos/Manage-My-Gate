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
import { TimePicker } from '@/components/common/TimePicker';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';
import { toLocalDateKey } from '../../utils/localDate';
import { GroupVisitDetailsData } from './GroupVisitDetailsStep';
import { GroupGuestItem } from './AddGroupGuestsStep';
import { Users, Calendar, Clock, Sparkles, UserPlus, Trash2, Check, User } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { validatePhone } from '@/src/utils/validation';

export interface GroupEventScheduleStepProps {
  data: GroupVisitDetailsData;
  onChange: (data: GroupVisitDetailsData) => void;
  guests?: GroupGuestItem[];
  onAddGuest?: (guest: GroupGuestItem) => void;
  onRemoveGuest?: (id: string) => void;
  error?: string;
}

const EVENT_TIME_PRESETS = [
  { id: 'NOW', label: 'Arriving Now', desc: 'Immediate entry' },
  { id: 'FULL_DAY', label: 'Full Day', desc: 'All-day pass' },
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
    setGuestError('');
    onAddGuest?.({
      id: `guest-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      name: newGuestName.trim(),
      phone: newGuestPhone.trim(),
    });
    setNewGuestName('');
    setNewGuestPhone('');
  };

  return (
    <KeyboardAwareScrollView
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
          <Users size={20} className="text-primary" />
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
      <View className="bg-card border border-border/60 rounded-2xl p-4 gap-4 shadow-xs">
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
          leftIcon={<Sparkles size={16} className="text-muted-foreground" />}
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
          leftIcon={<Users size={16} className="text-muted-foreground" />}
        />
      </View>

      {/* Card 2: Event Timing (3-Column Side-by-Side Grid with Generous Spacing) */}
      <View className="bg-card border border-border/60 rounded-2xl p-4 gap-3. shadow-xs5 shadow-xs">
        <View className="flex-row items-center justify-between mb-1">
          <Text className="text-sm font-bold text-foreground">
            {t('event_schedule', '2. Event Schedule')}
          </Text>
          <PressableScale
            onPress={() => setDatePickerOpen(true)}
            className="flex-row items-center gap-2 bg-primary/10 border border-primary/25 px-3 py-2 rounded-xl active:bg-primary/20 min-h-[44px]"
            accessibilityRole="button"
            accessibilityLabel={t('select_event_date', 'Select event date')}
          >
            <Calendar size={14} className="text-primary" />
            <Text className="text-xs font-bold text-primary-ink">
              {data.visitDate || toLocalDateKey()}
            </Text>
          </PressableScale>
        </View>

        {/* Responsive 3-Column Grid */}
        <View className="flex-row flex-wrap gap-2 justify-between">
          {EVENT_TIME_PRESETS.map((preset) => {
            const isSelected = timePreset === preset.id;
            return (
              <PressableScale
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                key={preset.id}
                onPress={() => {
                  if (preset.id === 'NOW' || preset.id === 'FULL_DAY') {
                    onChange({
                      ...data,
                      timePreset: preset.id as any,
                      startTime: '07:00 AM',
                      endTime: '11:59 PM',
                    });
                  } else {
                    onChange({
                      ...data,
                      timePreset: 'CUSTOM',
                      startTime: data.startTime || '02:00 PM',
                      endTime: data.endTime || '06:00 PM',
                    });
                  }
                }}
                className={`w-[31.5%] min-h-[70px] py-3 px-1 rounded-xl border items-center justify-center gap-1 ${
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
                  className={`text-2xs font-semibold text-center leading-tight ${
                    isSelected ? 'text-primary-ink font-bold' : 'text-foreground'
                  }`}
                >
                  {preset.label}
                </Text>
                <Text
                  numberOfLines={1}
                  variant="muted"
                  className="text-2xs text-center"
                >
                  {preset.desc}
                </Text>
              </PressableScale>
            );
          })}
        </View>

        {timePreset === 'CUSTOM' ? (
          <View className="mt-3 p-4 bg-muted/40 border border-border rounded-xl gap-3">
            <Text className="text-xs font-semibold text-foreground">Custom Arrival Window</Text>
            <DatePicker
              label="Visit Date"
              value={data.visitDate ? new Date(data.visitDate + 'T00:00:00') : new Date()}
              onChange={(date) => onChange({ ...data, visitDate: toLocalDateKey(date) })}
              minDate={new Date()}
            />
            <View className="flex-row gap-2">
              <View className="flex-1">
                <TimePicker
                  label="Start Time"
                  value={parseTimeToDate(data.startTime || '02:00 PM', data.visitDate)}
                  onChange={(time) => onChange({ ...data, startTime: formatTimeToAmPm(time) })}
                />
              </View>
              <View className="flex-1">
                <TimePicker
                  label="End Time"
                  value={parseTimeToDate(data.endTime || '06:00 PM', data.visitDate)}
                  onChange={(time) => onChange({ ...data, endTime: formatTimeToAmPm(time) })}
                />
              </View>
            </View>
          </View>
        ) : null}
      </View>

      {/* Card 3: Guest List (Inline 1-Step Addition with Clean Spacing) */}
      <View className="bg-card border border-border/60 rounded-2xl p-4 gap-4 shadow-xs">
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
          placeholder="e.g. Ananya Roy"
          value={newGuestName}
          onChangeText={setNewGuestName}
          leftIcon={<User size={16} className="text-muted-foreground" />}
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

        <Button
          variant="outline"
          onPress={handleAddGuest}
          className="h-10 rounded-xl flex-row items-center justify-center gap-2"
        >
          <UserPlus size={15} className="text-foreground" />
          <Text className="text-xs font-bold text-foreground">Add Guest to List</Text>
        </Button>

        {/* Added Guests Chip List */}
        {guests.length > 0 && (
          <View className="gap-2 pt-2 border-t border-border/60">
            {guests.map((g) => (
              <View
                key={g.id}
                className="flex-row items-center justify-between bg-muted/30 border border-border px-3 py-2 rounded-xl"
              >
                <View className="flex-row items-center gap-2">
                  <User size={14} className="text-primary" />
                  <Text className="text-xs font-semibold text-foreground">{g.name}</Text>
                  {g.phone ? (
                    <Text variant="muted" className="text-2xs">({g.phone})</Text>
                  ) : null}
                </View>
                {onRemoveGuest ? (
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel={`Remove guest ${g.name}`}
                    onPress={() => onRemoveGuest(g.id)}
                    className="p-1 min-h-[44px] min-w-[44px] justify-center items-center"
                  >
                    <Trash2 size={14} className="text-destructive" />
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
