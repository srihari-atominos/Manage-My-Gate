import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View, ScrollView } from 'react-native';
import { Text } from '@/components/ui/text';
import { Chip } from '@/components/common/Chip';
import { TextInput } from '@/components/forms/TextInput';
import { ToggleSwitch } from '@/components/forms/ToggleSwitch';
import { Sparkles, Calendar, Clock, ShieldCheck, LayoutGrid } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { EventSessionsEditor } from '../EventSessionsEditor';
import type { EventBookingMode, EventSessionForm } from '../../../utils/mapAmenityCreationPayloadStrategy';
import {
  EVENT_NOTICE_PRESETS,
  ADVANCE_DAYS_PRESETS,
} from '../../../constants/amenityCatalogPresets';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export interface EventSpaceConfigData {
  maxCapacity: number | string;
  requiresApproval: boolean;
  advanceNoticeHours: number | string;
  advanceBookingDays: number | string;
  bookingMode?: EventBookingMode;
  sessions?: EventSessionForm[];
  slotDurationMinutes?: number | string;
}

export interface EventSpaceConfigStepProps {
  data: EventSpaceConfigData;
  onChange: (data: EventSpaceConfigData) => void;
  errors?: Partial<Record<keyof EventSpaceConfigData, string>>;
}

const BOOKING_MODES: { value: EventBookingMode; key: string; label: string }[] = [
  { value: 'FULL_DAY', key: 'amenity_create_mode_full_day', label: 'Whole day' },
  { value: 'SESSION', key: 'amenity_create_mode_session', label: 'Sessions' },
  { value: 'HOURLY', key: 'amenity_create_mode_hourly', label: 'By the hour' },
];
const HOURLY_SLOT_PRESETS = [60, 120, 180, 240];

export const EventSpaceConfigStep: React.FC<EventSpaceConfigStepProps> = ({
  data,
  onChange,
  errors = {},
}) => {
  const { t } = useTranslation();
  const mode: EventBookingMode = data.bookingMode || 'FULL_DAY';
  const slot = parseInt(String(data.slotDurationMinutes || 60), 10);
  const currentNotice = String(data.advanceNoticeHours || '72');
  const currentAdvanceDays = parseInt(String(data.advanceBookingDays || 30), 10);

  return (
    <KeyboardAwareScrollView {...screenScrollProps}
      className="flex-1 bg-background"
      contentContainerClassName="p-4 gap-4 pb-8"
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View className="gap-1">
        <Text variant="large" className="text-lg font-bold tracking-tight text-foreground">
          Event Space & Approval Policies
        </Text>
        <Text variant="muted" className="text-xs">
          Configure party hall occupancy, mandatory approval workflows, and lead times.
        </Text>
      </View>

      {/* Guest Hall Capacity */}
      <View className="rounded-3xl bg-card border border-border p-4 shadow-sm gap-3">
        <View className="flex-row items-center gap-3">
          <View className="h-11 w-11 rounded-xl bg-primary/10 items-center justify-center">
            <Icon as={Sparkles} size={20} className="text-primary" />
          </View>
          <View className="flex-1 min-w-0">
            <Text className="text-sm font-bold text-foreground">
              Maximum Event Headcount
            </Text>
            <Text variant="muted" className="text-xs">
              Total guests and attendees permitted inside the hall/lawn.
            </Text>
          </View>
        </View>

        <TextInput
          label="Hall / Space Max Capacity *"
          placeholder="e.g. 150"
          keyboardType="numeric"
          value={String(data.maxCapacity || '')}
          onChangeText={(val) => onChange({ ...data, maxCapacity: val })}
          error={errors.maxCapacity}
        />
      </View>

      {/* How the venue is booked */}
      <View className="rounded-3xl bg-card border border-border p-4 shadow-sm gap-3">
        <View className="flex-row items-center gap-3">
          <View className="h-11 w-11 rounded-xl bg-primary/10 items-center justify-center">
            <Icon as={LayoutGrid} size={20} className="text-primary" />
          </View>
          <View className="flex-1 min-w-0">
            <Text className="text-sm font-bold text-foreground">{t('amenity_create_mode_title', 'How is it booked?')}</Text>
            <Text variant="muted" className="text-xs">
              {t('amenity_create_mode_sub', 'The whole day, published sessions, or by the hour.')}
            </Text>
          </View>
        </View>
        <View className="flex-row flex-wrap gap-2">
          {BOOKING_MODES.map((m) => (
            <Chip
              key={m.value}
              label={t(m.key, m.label)}
              selected={mode === m.value}
              onPress={() =>
                onChange({
                  ...data,
                  bookingMode: m.value,
                  ...(m.value === 'HOURLY' && !data.slotDurationMinutes ? { slotDurationMinutes: 60 } : {}),
                })
              }
              testID={`event-mode-${m.value}`}
            />
          ))}
        </View>
        {mode === 'SESSION' ? (
          <EventSessionsEditor
            sessions={data.sessions || []}
            onChange={(sessions) => onChange({ ...data, sessions })}
            error={errors.sessions}
          />
        ) : null}
        {mode === 'HOURLY' ? (
          <View className="gap-2">
            <Text className="text-xs font-semibold text-foreground">{t('amenity_create_slot_length', 'Slot length')}</Text>
            <View className="flex-row flex-wrap gap-2">
              {HOURLY_SLOT_PRESETS.map((minutes) => (
                <Chip
                  key={minutes}
                  label={t('amenity_create_hours_n', '{n} h', { n: minutes / 60 })}
                  selected={slot === minutes}
                  onPress={() => onChange({ ...data, slotDurationMinutes: minutes })}
                />
              ))}
            </View>
          </View>
        ) : null}
      </View>

      {/* Mandatory Admin Approval Toggle */}
      <View className="rounded-3xl bg-card border border-border p-4 shadow-sm gap-2">
        <ToggleSwitch
          label="Require Admin Review & Approval"
          description="Holds remain in 'PENDING_APPROVAL' until verified by community management"
          value={data.requiresApproval ?? true}
          onValueChange={(val) => onChange({ ...data, requiresApproval: val })}
        />
      </View>

      {/* Advance Notice Required */}
      <View className="rounded-3xl bg-card border border-border p-4 shadow-sm gap-3">
        <View className="flex-row items-center gap-3">
          <View className="h-11 w-11 rounded-xl bg-primary/10 items-center justify-center">
            <Icon as={Clock} size={20} className="text-primary" />
          </View>
          <View className="flex-1 min-w-0">
            <Text className="text-sm font-bold text-foreground">
              Minimum Advance Notice
            </Text>
            <Text variant="muted" className="text-xs">
              Required lead time prior to event date for staff preparation.
            </Text>
          </View>
        </View>

        <View className="flex-row flex-wrap gap-2">
          {EVENT_NOTICE_PRESETS.map((p) => {
            const isSelected = currentNotice === p.id;
            return (
              <Chip
                key={p.id}
                label={p.label}
                selected={isSelected}
                onPress={() => onChange({ ...data, advanceNoticeHours: p.id })}
              />
            );
          })}
        </View>
      </View>

      {/* Advance Booking Window */}
      <View className="rounded-3xl bg-card border border-border p-4 shadow-sm gap-3">
        <View className="flex-row items-center gap-3">
          <View className="h-11 w-11 rounded-xl bg-primary/10 items-center justify-center">
            <Icon as={Calendar} size={20} className="text-primary" />
          </View>
          <View className="flex-1 min-w-0">
            <Text className="text-sm font-bold text-foreground">
              Advance Booking Horizon
            </Text>
            <Text variant="muted" className="text-xs">
              How far in advance residents can book party dates.
            </Text>
          </View>
        </View>

        <View className="flex-row flex-wrap gap-2">
          {ADVANCE_DAYS_PRESETS.map((days) => (
            <Chip
              key={days}
              label={`${days} Days Ahead`}
              selected={currentAdvanceDays === days}
              onPress={() => onChange({ ...data, advanceBookingDays: days })}
            />
          ))}
          <Chip
            label="60 Days"
            selected={currentAdvanceDays === 60}
            onPress={() => onChange({ ...data, advanceBookingDays: 60 })}
          />
        </View>
      </View>

      {/* Approval & Deposit Note */}
      <View className="bg-primary/5 p-4 rounded-2xl border border-primary/20 flex-row gap-3 items-start">
        <Icon as={ShieldCheck} size={18} className="text-primary mt-0.5 shrink-0" />
        <View className="flex-1 gap-1">
          <Text className="text-xs font-bold text-primary-ink">
            Session Booking Workflow
          </Text>
          <Text className="text-xs text-muted-foreground leading-4">
            Event space bookings trigger a tentative hold ticket for community admin review. Gate access passes are only released once the security deposit is confirmed.
          </Text>
        </View>
      </View>
    </KeyboardAwareScrollView>
  );
};

export default EventSpaceConfigStep;
