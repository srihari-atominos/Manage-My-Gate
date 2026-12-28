import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View, Platform } from 'react-native';
import { useFormContentStyle } from '../shared/useFormContentStyle';
import { PressableScale } from '@/lib/theme';
import { Text } from '@/components/ui/text';
import { TextInput } from '@/components/forms/TextInput';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';
import { MOCK_DELIVERY_PARTNERS } from '../../mocks/visitorMocks';
import { DeliveryDetailsData } from './DeliveryDetailsStep';
import { DeliveryValidityData } from './DeliveryValidityStep';
import { Package, DoorOpen, Shield, Check, Calendar } from 'lucide-react-native';
import { DatePicker } from '@/components/common/DatePicker';
import { toLocalDateKey } from '../../utils/localDate';
import { useTranslation } from '@/src/utils/i18n';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { resolveProviderOptions, getAllowedDeliveryDropOffs } from '../../utils/configuredProviders';
import { useLiveVisitorConfig } from '../../hooks/useLiveVisitorConfig';
import { AadhaarNumberInput } from '../shared/AadhaarNumberInput';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export interface DeliveryUnifiedPassStepProps {
  selectedPartner: string;
  onSelectPartner: (providerId: string) => void;
  customPartnerName?: string;
  onCustomPartnerChange?: (name: string) => void;
  detailsData: DeliveryDetailsData;
  onDetailsChange: (data: DeliveryDetailsData) => void;
  validityData: DeliveryValidityData;
  onValidityChange: (data: DeliveryValidityData) => void;
}

export const DeliveryUnifiedPassStep: React.FC<DeliveryUnifiedPassStepProps> = ({
  selectedPartner,
  onSelectPartner,
  customPartnerName = '',
  onCustomPartnerChange,
  detailsData,
  onDetailsChange,
  validityData,
  onValidityChange,
}) => {
  const formContentStyle = useFormContentStyle();
  const { t } = useTranslation();
  const { user: sessionUser } = useAuth();
  const user = useLiveVisitorConfig(sessionUser);
  // The role's configured Delivery partners; the full built-in list only when none were configured.
  const partnerOptions = React.useMemo(
    () =>
      resolveProviderOptions(user, 'delivery', MOCK_DELIVERY_PARTNERS, (id, label) => ({
        id,
        label,
        color: '#6b7280',
      })),
    [user]
  );
  // A default or earlier pick that the role no longer allows must not stay selected.
  React.useEffect(() => {
    if (partnerOptions.length > 0 && !partnerOptions.some((p) => p.id === selectedPartner)) {
      onSelectPartner(partnerOptions[0].id);
    }
  }, [partnerOptions, selectedPartner, onSelectPartner]);
  const validityDuration = validityData.validityDuration || 'ONE_HOUR';
  const allowedDropOffs = React.useMemo(() => getAllowedDeliveryDropOffs(user), [user]);
  const deliveryAction = detailsData.deliveryAction || 'DOORSTEP';
  // A choice the role no longer offers must not stay selected.
  React.useEffect(() => {
    if (!allowedDropOffs.includes(deliveryAction as any)) {
      onDetailsChange({ ...detailsData, deliveryAction: allowedDropOffs[0] });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowedDropOffs, deliveryAction]);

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
          <Icon as={Package} size={20} className="text-primary" />
        </View>
        <View className="flex-1 min-w-0">
          <Text className="text-sm font-bold text-foreground">
            {t('delivery_quick_pass', 'Delivery Pre-Approval')}
          </Text>
          <Text variant="muted" className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
            {t('delivery_sub', 'Pre-approve food delivery and courier agents for instant gate entry.')}
          </Text>
        </View>
      </View>

      {/* Card 1: Partner Selection */}
      <View className="bg-card border border-border rounded-2xl p-4 gap-4 shadow-xs">
        <View className="flex-row items-center justify-between mb-0.5">
          <Text className="text-sm font-bold text-foreground">
            {t('delivery_partner', '1. Delivery Partner')}
          </Text>
          <Text variant="muted" className="text-xs">
            {t('required', 'Required')}
          </Text>
        </View>

        <View className="flex-row flex-wrap gap-2">
          {partnerOptions.map((partner) => {
            const isSelected = selectedPartner === partner.id;
            return (
              <PressableScale
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                key={partner.id}
                onPress={() => onSelectPartner(partner.id)}
                className={`min-h-[2.75rem] px-4 py-2 rounded-xl border flex-row items-center gap-2 ${
                  isSelected
                    ? 'bg-primary/10 border-primary'
                    : 'bg-muted/30 border-border'
                }`}
              >
                <View
                  style={{ backgroundColor: partner.color }}
                  className="w-3 h-3 rounded-full shrink-0"
                />
                <Text
                  className={`text-xs font-semibold ${
                    isSelected ? 'text-primary-ink font-bold' : 'text-foreground'
                  }`}
                >
                  {partner.label}
                </Text>
                {isSelected ? (
                  <View className="w-4 h-4 rounded-full bg-primary items-center justify-center ms-0.5">
                    <Icon as={Check} size={10} className="text-primary-foreground" />
                  </View>
                ) : null}
              </PressableScale>
            );
          })}
        </View>

        {selectedPartner === 'other' && onCustomPartnerChange ? (
          <View className="mt-1">
            <TextInput
              label={t('custom_delivery_partner', 'Specify Courier / Logistics Partner')}
              value={customPartnerName}
              onChangeText={onCustomPartnerChange}
              placeholder="e.g. DTDC, Delhivery, Local Grocer"
              leftIcon={<Icon as={Package} size={16} className="text-muted-foreground" />}
            />
          </View>
        ) : null}
      </View>

      {/* Card 2: Drop-Off Preference & Order Info */}
      <View className="bg-card border border-border rounded-2xl p-4 gap-4 shadow-xs">
        <Text className="text-sm font-bold text-foreground mb-0.5">
          {t('dropoff_details', '2. Delivery & Drop-off Instructions')}
        </Text>

        {/* Dropoff Preference Chips */}
        <View className="flex-row flex-wrap gap-2">
          {[
            {
              id: 'DOORSTEP',
              label: 'Doorstep Delivery',
              desc: 'Allow entry to villa door',
              icon: DoorOpen,
            },
            {
              id: 'LEAVE_AT_GATE',
              label: 'Leave at Security Gate',
              desc: 'Keep at security desk',
              icon: Shield,
            },
          ].filter((action) => allowedDropOffs.includes(action.id as any)).map((action) => {
            const isSelected = deliveryAction === action.id;
            const IconComp = action.icon;
            return (
              <PressableScale
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                key={action.id}
                onPress={() =>
                  onDetailsChange({
                    ...detailsData,
                    deliveryAction: action.id as any,
                  })
                }
                className={`flex-1 min-w-[8.75rem] min-h-[4rem] p-3 rounded-xl border gap-1 justify-center ${
                  isSelected
                    ? 'bg-primary/10 border-primary'
                    : 'bg-muted/30 border-border'
                }`}
              >
                <View className="flex-row items-center gap-2 min-w-0">
                  <IconComp
                    size={16}
                    className={`shrink-0 ${isSelected ? 'text-primary' : 'text-muted-foreground'}`}
                  />
                  <Text
                    numberOfLines={2}
                    className={`text-xs font-bold flex-1 ${
                      isSelected ? 'text-primary-ink' : 'text-foreground'
                    }`}
                  >
                    {action.label}
                  </Text>
                </View>
                <Text numberOfLines={1} variant="muted" className="text-2xs">
                  {action.desc}
                </Text>
              </PressableScale>
            );
          })}
        </View>

        {/* Order ID Input */}
        <TextInput
          label={t('order_id_optional', 'Order Number (Optional)')}
          value={detailsData.orderId}
          onChangeText={(text) =>
            onDetailsChange({ ...detailsData, orderId: text })
          }
          placeholder="e.g. #ORD-992014"
          autoCapitalize="characters"
          inputClassName="font-mono text-sm"
          leftIcon={<Icon as={Package} size={16} className="text-muted-foreground" />}
        />

        {/* Instructions */}
        <TextInput
          label={t('gate_instructions_optional', 'Gate / Delivery Instructions (Optional)')}
          value={detailsData.instructions || ''}
          onChangeText={(text) =>
            onDetailsChange({ ...detailsData, instructions: text })
          }
          placeholder="e.g. Leave package with guard or ring doorbell"
          leftIcon={<Icon as={DoorOpen} size={16} className="text-muted-foreground" />}
        />

        {/* Delivery Agent Aadhaar Number (Optional) */}
        <AadhaarNumberInput
          label={t('delivery_aadhaar_optional', 'Agent Aadhaar Number (Optional)')}
          value={detailsData.aadhaarNumber || ''}
          onChangeText={(aadhaarNumber) =>
            onDetailsChange({ ...detailsData, aadhaarNumber })
          }
          helperText={t('aadhaar_optional_helper', 'Optional 12-digit ID for gate verification & blacklist check')}
        />
      </View>

      {/* Card 3: Pass Validity Window */}
      <View className="bg-card border border-border rounded-2xl p-4 gap-3. shadow-xs5 shadow-xs">
        <Text className="text-sm font-bold text-foreground mb-0.5">
          {t('delivery_date_label', '3. Delivery Date')}
        </Text>

        {(() => {
          const todayKey = toLocalDateKey(new Date());
          const tomorrowKey = toLocalDateKey(new Date(Date.now() + 86400000));
          const activeDate = validityData.customVisitDate || todayKey;
          const activePreset =
            validityDuration === 'CUSTOM' && activeDate !== todayKey && activeDate !== tomorrowKey
              ? 'PICK_DATE'
              : activeDate === tomorrowKey
              ? 'TOMORROW'
              : validityDuration === 'CUSTOM'
              ? 'PICK_DATE'
              : 'TODAY';

          return (
            <View className="gap-3">
              <View className="flex-row flex-wrap gap-2">
                {[
                  { id: 'TODAY', label: t('today', 'Today'), subtitle: t('valid_all_day', 'Valid all day'), dateKey: todayKey, dur: 'FULL_DAY' },
                  { id: 'TOMORROW', label: t('tomorrow', 'Tomorrow'), subtitle: t('valid_all_day', 'Valid all day'), dateKey: tomorrowKey, dur: 'FULL_DAY' },
                  { id: 'PICK_DATE', label: t('pick_date', 'Pick Date'), subtitle: t('calendar', 'Calendar'), dateKey: activeDate, dur: 'CUSTOM' },
                ].map((preset) => {
                  const isSelected = activePreset === preset.id;
                  return (
                    <PressableScale
                      accessibilityRole="button"
                      key={preset.id}
                      onPress={() =>
                        onValidityChange({
                          ...validityData,
                          validityDuration: preset.dur as any,
                          customVisitDate: preset.dateKey,
                        })
                      }
                      className={`flex-1 min-w-[5.75rem] min-h-[4.25rem] py-2.5 px-2 rounded-xl border items-center justify-center gap-1 ${
                        isSelected
                          ? 'bg-primary/10 border-primary'
                          : 'bg-muted/20 border-border active:bg-muted/40'
                      }`}
                    >
                      <Icon as={Calendar}
                        size={15}
                        className={isSelected ? 'text-primary' : 'text-muted-foreground'}
                      />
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
                        {preset.subtitle}
                      </Text>
                    </PressableScale>
                  );
                })}
              </View>

              <DatePicker
                label={t('selected_delivery_date', 'Selected Delivery Date')}
                value={activeDate ? new Date(activeDate + 'T00:00:00') : new Date()}
                onChange={(date) =>
                  onValidityChange({
                    ...validityData,
                    validityDuration: 'CUSTOM',
                    customVisitDate: toLocalDateKey(date),
                  })
                }
                minDate={new Date()}
              />
            </View>
          );
        })()}
      </View>
    </KeyboardAwareScrollView>
  );
};

export default DeliveryUnifiedPassStep;
