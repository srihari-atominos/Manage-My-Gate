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
import { Package, Clock, ShieldCheck, DoorOpen, Shield, Check, Calendar } from 'lucide-react-native';
import { DatePicker } from '@/components/common/DatePicker';
import { TimePicker } from '@/components/common/TimePicker';
import { toLocalDateKey } from '../../utils/localDate';
import { useTranslation } from '@/src/utils/i18n';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { resolveProviderOptions, getAllowedDeliveryDropOffs } from '../../utils/configuredProviders';
import { useLiveVisitorConfig } from '../../hooks/useLiveVisitorConfig';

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

const DELIVERY_VALIDITY_PRESETS = [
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
          <Package size={20} className="text-primary" />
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
      <View className="bg-card border border-border/60 rounded-2xl p-4 gap-4 shadow-xs">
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
                className={`min-h-[44px] px-4 py-2 rounded-xl border flex-row items-center gap-2 ${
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
                    <Check size={10} className="text-primary-foreground" />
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
              leftIcon={<Package size={16} className="text-muted-foreground" />}
            />
          </View>
        ) : null}
      </View>

      {/* Card 2: Drop-Off Preference & Order Info */}
      <View className="bg-card border border-border/60 rounded-2xl p-4 gap-4 shadow-xs">
        <Text className="text-sm font-bold text-foreground mb-0.5">
          {t('dropoff_details', '2. Delivery & Drop-off Instructions')}
        </Text>

        {/* Dropoff Preference Chips */}
        <View className="flex-row gap-2">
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
                className={`flex-1 min-h-[60px] p-3 tablet:p-3 rounded-xl border gap-1 justify-center ${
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
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.8}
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
          leftIcon={<Package size={16} className="text-muted-foreground" />}
        />

        {/* Instructions */}
        <TextInput
          label={t('gate_instructions_optional', 'Gate / Delivery Instructions (Optional)')}
          value={detailsData.instructions || ''}
          onChangeText={(text) =>
            onDetailsChange({ ...detailsData, instructions: text })
          }
          placeholder="e.g. Leave package with guard or ring doorbell"
          leftIcon={<DoorOpen size={16} className="text-muted-foreground" />}
        />
      </View>

      {/* Card 3: Pass Validity Window */}
      <View className="bg-card border border-border/60 rounded-2xl p-4 gap-3. shadow-xs5 shadow-xs">
        <Text className="text-sm font-bold text-foreground mb-0.5">
          {t('pass_validity', '3. Pass Validity')}
        </Text>

        <View className="gap-2">
          <View className="flex-row flex-wrap gap-2 justify-between">
            {DELIVERY_VALIDITY_PRESETS.map((preset) => {
              const isSelected = validityDuration === preset.id;
              return (
                <PressableScale
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  key={preset.id}
                  onPress={() =>
                    onValidityChange({
                      ...validityData,
                      validityDuration: preset.id as any,
                    })
                  }
                  className={`w-[31.5%] min-h-[70px] py-3 px-1 rounded-xl border items-center justify-center gap-1 ${
                    isSelected
                      ? 'bg-primary/10 border-primary'
                      : 'bg-muted/20 border-border active:bg-muted/40'
                  }`}
                >
                  <Clock
                    size={15}
                    className={isSelected ? 'text-primary' : 'text-muted-foreground'}
                  />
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

          {validityDuration === 'CUSTOM' ? (
            <View className="mt-3 p-4 bg-muted/40 border border-border rounded-xl gap-3">
              <Text className="text-xs font-semibold text-foreground">
                Custom Arrival Window
              </Text>
              <DatePicker
                label="Visit Date"
                value={validityData.customVisitDate ? new Date(validityData.customVisitDate + 'T00:00:00') : new Date()}
                onChange={(date) =>
                  onValidityChange({
                    ...validityData,
                    customVisitDate: toLocalDateKey(date),
                  })
                }
                minDate={new Date()}
              />
              <View className="flex-row gap-2">
                <View className="flex-1">
                  <TimePicker
                    label="Start Time"
                    value={parseTimeToDate(validityData.customStartTime || '02:00 PM', validityData.customVisitDate)}
                    onChange={(time) =>
                      onValidityChange({
                        ...validityData,
                        customStartTime: formatTimeToAmPm(time),
                      })
                    }
                  />
                </View>
                <View className="flex-1">
                  <TimePicker
                    label="End Time"
                    value={parseTimeToDate(validityData.customEndTime || '06:00 PM', validityData.customVisitDate)}
                    onChange={(time) =>
                      onValidityChange({
                        ...validityData,
                        customEndTime: formatTimeToAmPm(time),
                      })
                    }
                  />
                </View>
              </View>
            </View>
          ) : null}
        </View>
      </View>
    </KeyboardAwareScrollView>
  );
};

export default DeliveryUnifiedPassStep;
