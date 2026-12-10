import React from 'react';
import { View, Platform } from 'react-native';
import { useFormContentStyle } from '../shared/useFormContentStyle';
import { PressableScale } from '@/lib/theme';
import { Text } from '@/components/ui/text';
import { TextInput } from '@/components/forms/TextInput';
import { PhoneInput } from '@/components/forms/PhoneInput';
import { ContactPickerButton } from '@/components/forms/ContactPickerButton';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';
import { MOCK_CAB_PROVIDERS, MOCK_WEEKDAYS } from '../../mocks/visitorMocks';
import { CabVehicleData } from './CabVehicleStep';
import { CabScheduleData, TimeSlotWindow } from './CabScheduleStep';
import { Car, Bike, Check, Clock, Calendar, ShieldCheck, Zap } from 'lucide-react-native';
import { DatePicker } from '@/components/common/DatePicker';
import { TimePicker } from '@/components/common/TimePicker';
import { toLocalDateKey } from '../../utils/localDate';
import { useTranslation } from '@/src/utils/i18n';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { resolveProviderOptions } from '../../utils/configuredProviders';
import { useLiveVisitorConfig } from '../../hooks/useLiveVisitorConfig';

export interface CabUnifiedPassStepProps {
  selectedProvider: string;
  onSelectProvider: (providerId: string) => void;
  customProviderName?: string;
  onCustomProviderChange?: (name: string) => void;
  vehicleData: CabVehicleData;
  onVehicleChange: (data: CabVehicleData) => void;
  scheduleData: CabScheduleData;
  onScheduleChange: (data: CabScheduleData) => void;
}

const CAB_ARRIVAL_PRESETS = [
  { id: 'IMMEDIATE', label: 'Arriving Now', subtitle: 'Next 15 mins' },
  { id: 'FULL_DAY', label: 'Full Day', subtitle: 'All-day pass' },
  { id: 'CUSTOM', label: 'Custom Timing', subtitle: 'Pick date & hours' },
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

export const CabUnifiedPassStep: React.FC<CabUnifiedPassStepProps> = ({
  selectedProvider,
  onSelectProvider,
  customProviderName = '',
  onCustomProviderChange,
  vehicleData,
  onVehicleChange,
  scheduleData,
  onScheduleChange,
}) => {
  const formContentStyle = useFormContentStyle();
  const { t, translateText } = useTranslation();
  const { user: sessionUser } = useAuth();
  const user = useLiveVisitorConfig(sessionUser);
  // The role's configured cab/auto providers; the full built-in list only when none were configured.
  const providerOptions = React.useMemo(
    () =>
      resolveProviderOptions(user, 'cabAuto', MOCK_CAB_PROVIDERS, (id, label) => ({ id, label, icon: 'Car' })),
    [user]
  );
  // A default or earlier pick that the role no longer allows must not stay selected.
  React.useEffect(() => {
    if (providerOptions.length > 0 && !providerOptions.some((p) => p.id === selectedProvider)) {
      onSelectProvider(providerOptions[0].id);
    }
  }, [providerOptions, selectedProvider, onSelectProvider]);
  const usageType = scheduleData.usageType || 'ONE_TIME';
  const selectedWeekdays = scheduleData.selectedWeekdays || ['MON', 'TUE', 'WED', 'THU', 'FRI'];
  const arrivalWindow = scheduleData.arrivalWindow || 'IMMEDIATE';

  const toggleWeekday = (dayId: string) => {
    if (selectedWeekdays.includes(dayId)) {
      onScheduleChange({
        ...scheduleData,
        selectedWeekdays: selectedWeekdays.filter((d) => d !== dayId),
      });
    } else {
      onScheduleChange({
        ...scheduleData,
        selectedWeekdays: [...selectedWeekdays, dayId],
      });
    }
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
      {/* Quick Summary Pill Banner */}
      <View className="bg-primary/5 border border-primary/20 rounded-2xl p-4 flex-row items-center gap-3">
        <View className="h-11 w-11 rounded-xl bg-primary/10 items-center justify-center shrink-0">
          <Car size={20} className="text-primary" />
        </View>
        <View className="flex-1 min-w-0">
          <Text className="text-sm font-bold text-foreground">
            {t('cab_instant_pass', 'Cab & Auto Pre-Clearance')}
          </Text>
          <Text variant="muted" className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
            {t('cab_pass_sub', 'Pre-approve ride entry for automated boom barrier clearance.')}
          </Text>
        </View>
      </View>

      {/* Card 1: Provider Selection */}
      <View className="bg-card border border-border/60 rounded-2xl p-4 gap-4 shadow-xs">
        <View className="flex-row items-center justify-between mb-0.5">
          <Text className="text-sm font-bold text-foreground">
            {t('select_provider', '1. Select Provider')}
          </Text>
          <Text variant="muted" className="text-xs">
            {t('required', 'Required')}
          </Text>
        </View>

        {/* Horizontal Wrap Provider Chips */}
        <View className="flex-row flex-wrap gap-2">
          {providerOptions.map((provider) => {
            const isSelected = selectedProvider === provider.id;
            return (
              <PressableScale
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                key={provider.id}
                onPress={() => onSelectProvider(provider.id)}
                className={`min-h-[44px] px-4 py-2 rounded-xl border flex-row items-center gap-2 ${
                  isSelected
                    ? 'bg-primary/10 border-primary'
                    : 'bg-muted/30 border-border'
                }`}
              >
                {provider.icon === 'Bike' ? (
                  <Bike size={16} className={isSelected ? 'text-primary' : 'text-muted-foreground'} />
                ) : (
                  <Car size={16} className={isSelected ? 'text-primary' : 'text-muted-foreground'} />
                )}
                <Text
                  className={`text-xs font-semibold ${
                    isSelected ? 'text-primary-ink font-bold' : 'text-foreground'
                  }`}
                >
                  {provider.label}
                </Text>
                {isSelected ? (
                  <View className="w-4 h-4 rounded-full bg-primary items-center justify-center ms-0.5">
                    <Check size={10} className="text-primary-foreground" />
                  </View>
                ) : null}
              </PressableScale>
            );
          })}
        </View>

        {selectedProvider === 'other' && onCustomProviderChange ? (
          <View className="mt-1">
            <TextInput
              label={t('custom_provider_name', 'Specify Taxi / Transport Service')}
              value={customProviderName}
              onChangeText={onCustomProviderChange}
              placeholder="e.g. City Taxi, FastTrack, Airport Shuttle"
              leftIcon={<Car size={16} className="text-muted-foreground" />}
            />
          </View>
        ) : null}
      </View>

      {/* Card 2: Vehicle & Driver Registration */}
      <View className="bg-card border border-border/60 rounded-2xl p-4 gap-4 shadow-xs">
        <Text className="text-sm font-bold text-foreground mb-0.5">
          {t('vehicle_details', '2. Vehicle Details')}
        </Text>

        {/* Vehicle Type Switcher */}
        <View className="flex-row gap-2 tablet:gap-2">
          {[
            { id: 'CAB', label: 'Cab / Taxi', icon: Car },
            { id: 'AUTO', label: 'Auto', icon: Car },
            { id: 'BIKE', label: 'Bike', icon: Bike },
          ].map((type) => {
            const isSelected = vehicleData.vehicleType === type.id;
            const IconComp = type.icon;
            return (
              <PressableScale
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                key={type.id}
                onPress={() => onVehicleChange({ ...vehicleData, vehicleType: type.id as any })}
                className={`flex-1 min-h-[46px] py-2 px-2 tablet:px-2 rounded-xl border items-center justify-center flex-row gap-1 tablet:gap-2 ${
                  isSelected
                    ? 'bg-primary/10 border-primary'
                    : 'bg-muted/30 border-border'
                }`}
              >
                <IconComp size={15} className={`shrink-0 ${isSelected ? 'text-primary' : 'text-muted-foreground'}`} />
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                  className={`text-2xs font-semibold ${
                    isSelected ? 'text-primary-ink font-bold' : 'text-foreground'
                  }`}
                >
                  {type.label}
                </Text>
              </PressableScale>
            );
          })}
        </View>

        {/* License Plate Input */}
        <TextInput
          label={t('vehicle_plate_label', 'Vehicle Number / License Plate')}
          value={vehicleData.vehicleNo}
          onChangeText={(text) => onVehicleChange({ ...vehicleData, vehicleNo: text.toUpperCase() })}
          placeholder="e.g. KA-01-MJ-4920"
          autoCapitalize="characters"
          autoCorrect={false}
          inputClassName="font-mono text-sm"
          helperText={t('plate_sub', 'Helps boom barrier ANPR cameras match and auto-open gate')}
          leftIcon={<Car size={16} className="text-muted-foreground" />}
        />

        {/* Driver Phone Input (Optional) */}
        <PhoneInput
          label={t('driver_phone_optional', 'Driver Contact (Optional)')}
          value={vehicleData.driverPhone || ''}
          onChangeText={(phone: string) => onVehicleChange({ ...vehicleData, driverPhone: phone })}
          testID="cab-driver-phone"
          rightElement={
            <ContactPickerButton
              onPick={(contact) => {
                if (contact.phone) {
                  onVehicleChange({ ...vehicleData, driverPhone: contact.phone });
                }
              }}
            />
          }
        />
      </View>

      {/* Card 3: Arrival Timing Window */}
      <View className="bg-card border border-border/60 rounded-2xl p-4 gap-3. shadow-xs5 shadow-xs">
        <View className="flex-row items-center justify-between mb-1">
          <Text className="text-sm font-bold text-foreground">
            {t('arrival_window', '3. Arrival Timing')}
          </Text>
          {/* Usage Type Switcher */}
          <View className="flex-row bg-muted rounded-xl p-0.5 border border-border">
            <PressableScale
              accessibilityState={{ selected: usageType === 'ONE_TIME' }}
              accessibilityRole="button"
              onPress={() => onScheduleChange({ ...scheduleData, usageType: 'ONE_TIME' })}
              className={`px-3 py-2 rounded-lg ${
                usageType === 'ONE_TIME' ? 'bg-background shadow-xs' : ''
              } min-h-[44px] justify-center`}
            >
              <Text
                className={`text-2xs font-bold ${
                  usageType === 'ONE_TIME' ? 'text-foreground' : 'text-muted-foreground'
                }`}
              >
                {t('one_time', 'One-Time')}
              </Text>
            </PressableScale>
            <PressableScale
              accessibilityState={{ selected: usageType === 'MULTI_USE' }}
              accessibilityRole="button"
              onPress={() => onScheduleChange({ ...scheduleData, usageType: 'MULTI_USE' })}
              className={`px-3 py-2 rounded-lg ${
                usageType === 'MULTI_USE' ? 'bg-background shadow-xs' : ''
              } min-h-[44px] justify-center`}
            >
              <Text
                className={`text-2xs font-bold ${
                  usageType === 'MULTI_USE' ? 'text-foreground' : 'text-muted-foreground'
                }`}
              >
                {t('recurring', 'Recurring')}
              </Text>
            </PressableScale>
          </View>
        </View>

        {usageType === 'ONE_TIME' ? (
          <View className="gap-2">
            <View className="flex-row flex-wrap gap-2 justify-between">
              {CAB_ARRIVAL_PRESETS.map((preset) => {
                const isSelected = arrivalWindow === preset.id;
                return (
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    key={preset.id}
                    onPress={() => onScheduleChange({ ...scheduleData, arrivalWindow: preset.id as any })}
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
                      {preset.subtitle}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>

            {arrivalWindow === 'CUSTOM' ? (
              <View className="mt-3 p-4 bg-muted/40 border border-border rounded-xl gap-3">
                <Text className="text-xs font-semibold text-foreground">Custom Arrival Window</Text>
                <DatePicker
                  label="Visit Date"
                  value={scheduleData.customVisitDate ? new Date(scheduleData.customVisitDate + 'T00:00:00') : new Date()}
                  onChange={(date) => onScheduleChange({ ...scheduleData, customVisitDate: toLocalDateKey(date) })}
                  minDate={new Date()}
                />
                <View className="flex-row gap-2">
                  <View className="flex-1">
                    <TimePicker
                      label="Start Time"
                      value={parseTimeToDate(scheduleData.customStartTime || '02:00 PM', scheduleData.customVisitDate)}
                      onChange={(time) => onScheduleChange({ ...scheduleData, customStartTime: formatTimeToAmPm(time) })}
                    />
                  </View>
                  <View className="flex-1">
                    <TimePicker
                      label="End Time"
                      value={parseTimeToDate(scheduleData.customEndTime || '06:00 PM', scheduleData.customVisitDate)}
                      onChange={(time) => onScheduleChange({ ...scheduleData, customEndTime: formatTimeToAmPm(time) })}
                    />
                  </View>
                </View>
              </View>
            ) : null}
          </View>
        ) : (
          /* Recurring Cab Commute */
          <View className="gap-3">
            <Text className="text-xs font-medium text-muted-foreground">
              Allowed Commute Days
            </Text>
            <View className="flex-row justify-between gap-1">
              {MOCK_WEEKDAYS.map((day) => {
                const isSelected = selectedWeekdays.includes(day.id);
                return (
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    key={day.id}
                    onPress={() => toggleWeekday(day.id)}
                    className={`flex-1 min-h-[44px] items-center justify-center rounded-xl border ${
                      isSelected
                        ? 'bg-primary border-primary'
                        : 'bg-muted/30 border-border'
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        isSelected ? 'text-primary-foreground' : 'text-foreground'
                      }`}
                    >
                      {day.label}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>

            <View className="p-3 bg-muted/30 border border-border rounded-xl flex-row items-center gap-2">
              <Zap size={16} className="text-warning shrink-0" />
              <Text className="text-2xs text-muted-foreground flex-1">
                Cab pass will stay pre-approved during typical office commute hours (7:30 AM - 9:00 AM & 6:00 PM - 8:30 PM).
              </Text>
            </View>
          </View>
        )}
      </View>
    </KeyboardAwareScrollView>
  );
};

export default CabUnifiedPassStep;
