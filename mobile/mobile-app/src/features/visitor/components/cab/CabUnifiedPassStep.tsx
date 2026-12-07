import React from 'react';
import { View, TouchableOpacity, Platform } from 'react-native';
import { Text } from '@/components/ui/text';
import { TextInput } from '@/components/forms/TextInput';
import { PhoneInput } from '@/components/forms/PhoneInput';
import { ContactPickerButton } from '@/components/forms/ContactPickerButton';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';
import { MOCK_CAB_PROVIDERS, MOCK_WEEKDAYS } from '../../mocks/visitorMocks';
import { CabVehicleData } from './CabVehicleStep';
import { CabScheduleData, TimeSlotWindow } from './CabScheduleStep';
import { Car, Bike, Check, Calendar, Zap } from 'lucide-react-native';
import { DatePicker } from '@/components/common/DatePicker';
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
  const { t, translateText } = useTranslation();
  const { user: sessionUser } = useAuth();
  const user = useLiveVisitorConfig(sessionUser);
  // The role's configured Cab / Auto providers; the full built-in list only when none were configured.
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
      contentContainerClassName="p-4 sm:p-5 pb-52 gap-5"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
    >
      {/* Quick Summary Pill Banner */}
      <View className="bg-primary/5 border border-primary/20 rounded-2xl p-3.5 sm:p-4 flex-row items-center gap-3 sm:gap-3.5">
        <View className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-primary/10 items-center justify-center shrink-0">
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
      <View className="bg-card border border-border/80 rounded-2xl p-4.5 sm:p-5 gap-4 shadow-2xs">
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
              <TouchableOpacity
                key={provider.id}
                onPress={() => onSelectProvider(provider.id)}
                activeOpacity={0.7}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl border flex-row items-center gap-2 ${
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
                    isSelected ? 'text-primary font-bold' : 'text-foreground'
                  }`}
                >
                  {provider.label}
                </Text>
                {isSelected ? (
                  <View className="w-4 h-4 rounded-full bg-primary items-center justify-center ms-0.5">
                    <Check size={10} color="#fff" />
                  </View>
                ) : null}
              </TouchableOpacity>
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
      <View className="bg-card border border-border/80 rounded-2xl p-4.5 sm:p-5 gap-4 shadow-2xs">
        <Text className="text-sm font-bold text-foreground mb-0.5">
          {t('vehicle_details', '2. Vehicle Details')}
        </Text>

        {/* Vehicle Type Switcher */}
        <View className="flex-row gap-1.5 sm:gap-2">
          {[
            { id: 'CAB', label: 'Cab / Taxi', icon: Car },
            { id: 'AUTO', label: 'Auto', icon: Car },
            { id: 'BIKE', label: 'Bike', icon: Bike },
          ].map((type) => {
            const isSelected = vehicleData.vehicleType === type.id;
            const IconComp = type.icon;
            return (
              <TouchableOpacity
                key={type.id}
                onPress={() => onVehicleChange({ ...vehicleData, vehicleType: type.id as any })}
                activeOpacity={0.7}
                className={`flex-1 min-h-[46px] py-2 px-1.5 sm:px-2 rounded-xl border items-center justify-center flex-row gap-1 sm:gap-1.5 ${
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
                  className={`text-[11px] sm:text-xs font-semibold ${
                    isSelected ? 'text-primary font-bold' : 'text-foreground'
                  }`}
                >
                  {type.label}
                </Text>
              </TouchableOpacity>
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

      {/* Card 3: Visit Date (Full-Day Validity) */}
      <View className="bg-card border border-border/80 rounded-2xl p-4 sm:p-5 gap-3.5 shadow-2xs">
        <View className="flex-row flex-wrap items-center justify-between gap-2 mb-1">
          <Text className="text-sm font-bold text-foreground">
            {t('visit_date_label', '3. Visit Date')}
          </Text>
          {/* Usage Type Switcher */}
          <View className="flex-row bg-muted rounded-xl p-0.5 border border-border shrink-0">
            <TouchableOpacity
              onPress={() => onScheduleChange({ ...scheduleData, usageType: 'ONE_TIME' })}
              className={`px-3 py-1.5 rounded-lg ${
                usageType === 'ONE_TIME' ? 'bg-background shadow-xs' : ''
              }`}
            >
              <Text
                numberOfLines={1}
                className={`text-[11px] font-bold ${
                  usageType === 'ONE_TIME' ? 'text-foreground' : 'text-muted-foreground'
                }`}
              >
                {t('one_time', 'One-Time')}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => onScheduleChange({ ...scheduleData, usageType: 'MULTI_USE' })}
              className={`px-3 py-1.5 rounded-lg ${
                usageType === 'MULTI_USE' ? 'bg-background shadow-xs' : ''
              }`}
            >
              <Text
                numberOfLines={1}
                className={`text-[11px] font-bold ${
                  usageType === 'MULTI_USE' ? 'text-foreground' : 'text-muted-foreground'
                }`}
              >
                {t('recurring', 'Recurring')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {usageType === 'ONE_TIME' ? (() => {
          const todayKey = toLocalDateKey(new Date());
          const tomorrowKey = toLocalDateKey(new Date(Date.now() + 86400000));
          const activeDate = scheduleData.customVisitDate || todayKey;
          const activePreset =
            arrivalWindow === 'CUSTOM' && activeDate !== todayKey && activeDate !== tomorrowKey
              ? 'PICK_DATE'
              : activeDate === tomorrowKey
              ? 'TOMORROW'
              : arrivalWindow === 'CUSTOM'
              ? 'PICK_DATE'
              : 'TODAY';

          return (
            <View className="gap-3">
              <View className="flex-row flex-wrap gap-2">
                {[
                  { id: 'TODAY', label: t('today', 'Today'), subtitle: t('valid_all_day', 'Valid all day'), dateKey: todayKey, win: 'FULL_DAY' },
                  { id: 'TOMORROW', label: t('tomorrow', 'Tomorrow'), subtitle: t('valid_all_day', 'Valid all day'), dateKey: tomorrowKey, win: 'FULL_DAY' },
                  { id: 'PICK_DATE', label: t('pick_date', 'Pick Date'), subtitle: t('calendar', 'Calendar'), dateKey: activeDate, win: 'CUSTOM' },
                ].map((preset) => {
                  const isSelected = activePreset === preset.id;
                  return (
                    <TouchableOpacity
                      key={preset.id}
                      onPress={() =>
                        onScheduleChange({
                          ...scheduleData,
                          arrivalWindow: preset.win as any,
                          customVisitDate: preset.dateKey,
                        })
                      }
                      activeOpacity={0.7}
                      className={`flex-1 min-w-[92px] min-h-[68px] py-2.5 px-2 rounded-xl border items-center justify-center gap-1 ${
                        isSelected
                          ? 'bg-primary/10 border-primary'
                          : 'bg-muted/20 border-border active:bg-muted/40'
                      }`}
                    >
                      <Calendar size={15} className={isSelected ? 'text-primary' : 'text-muted-foreground'} />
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
                        className="text-[10px] text-center"
                      >
                        {preset.subtitle}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <DatePicker
                label={t('selected_visit_date', 'Selected Visit Date')}
                value={activeDate ? new Date(activeDate + 'T00:00:00') : new Date()}
                onChange={(date) =>
                  onScheduleChange({
                    ...scheduleData,
                    arrivalWindow: 'CUSTOM',
                    customVisitDate: toLocalDateKey(date),
                  })
                }
                minDate={new Date()}
              />
            </View>
          );
        })() : (
          /* Recurring Cab Commute */
          <View className="gap-3">
            <Text className="text-xs font-medium text-muted-foreground">
              Allowed Commute Days
            </Text>
            <View className="flex-row justify-between gap-1">
              {MOCK_WEEKDAYS.map((day) => {
                const isSelected = selectedWeekdays.includes(day.id);
                return (
                  <TouchableOpacity
                    key={day.id}
                    onPress={() => toggleWeekday(day.id)}
                    activeOpacity={0.7}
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
                  </TouchableOpacity>
                );
              })}
            </View>

            <View className="p-3 bg-muted/30 border border-border rounded-xl flex-row items-center gap-2">
              <Zap size={16} className="text-amber-500 shrink-0" />
              <Text className="text-[11px] text-muted-foreground flex-1">
                Cab pass stays valid all day on your selected commute days.
              </Text>
            </View>
          </View>
        )}
      </View>
    </KeyboardAwareScrollView>
  );
};

export default CabUnifiedPassStep;
