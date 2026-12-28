import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View, ScrollView } from 'react-native';
import { useFormContentStyle } from '../shared/useFormContentStyle';
import { PressableScale } from '@/lib/theme';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/input';
import { Package, Hash, ShieldCheck, DoorOpen } from 'lucide-react-native';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export interface DeliveryDetailsData {
  orderId: string;
  packageCount: string;
  deliveryAction: 'DOORSTEP' | 'LEAVE_AT_GATE';
  instructions: string;
  aadhaarNumber?: string;
}

export interface DeliveryDetailsStepProps {
  data: DeliveryDetailsData;
  onChange: (data: DeliveryDetailsData) => void;
}

export const DeliveryDetailsStep: React.FC<DeliveryDetailsStepProps> = ({
  data,
  onChange,
}) => {
  const formContentStyle = useFormContentStyle();
  return (
    <KeyboardAwareScrollView {...screenScrollProps} extraScrollHeight={70}
      className="flex-1 bg-background"
      contentContainerClassName="p-4 gap-4" contentContainerStyle={formContentStyle}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    >
      <View className="gap-1">
        <Text variant="large" className="font-bold text-foreground">
          Delivery Order Details
        </Text>
        <Text variant="muted" className="text-xs">
          Specify order reference number and entry preference.
        </Text>
      </View>

      <View className="bg-card border border-border rounded-2xl p-4 gap-4 shadow-xs">
        {/* Entry Preference */}
        <View className="gap-2">
          <Text className="text-sm font-semibold text-foreground">Delivery Location</Text>
          <View className="flex-row gap-3">
            <PressableScale
              accessibilityState={{ selected: data.deliveryAction === 'DOORSTEP' }}
              accessibilityRole="button"
              onPress={() => onChange({ ...data, deliveryAction: 'DOORSTEP' })}
              className={`flex-1 p-3 rounded-xl border items-center gap-1 ${
                data.deliveryAction === 'DOORSTEP'
                  ? 'bg-primary/10 border-primary'
                  : 'bg-background border-border'
              }`}
            >
              <Icon as={DoorOpen}
                size={20}
                className={data.deliveryAction === 'DOORSTEP' ? 'text-primary' : 'text-muted-foreground'}
              />
              <Text
                className={`text-xs font-bold ${
                  data.deliveryAction === 'DOORSTEP' ? 'text-primary-ink' : 'text-foreground'
                }`}
              >
                Doorstep Delivery
              </Text>
              <Text variant="muted" className="text-2xs text-center">
                Allow agent to villa door
              </Text>
            </PressableScale>

            <PressableScale
              accessibilityState={{ selected: data.deliveryAction === 'LEAVE_AT_GATE' }}
              accessibilityRole="button"
              onPress={() => onChange({ ...data, deliveryAction: 'LEAVE_AT_GATE' })}
              className={`flex-1 p-3 rounded-xl border items-center gap-1 ${
                data.deliveryAction === 'LEAVE_AT_GATE'
                  ? 'bg-primary/10 border-primary'
                  : 'bg-background border-border'
              }`}
            >
              <Icon as={ShieldCheck}
                size={20}
                className={data.deliveryAction === 'LEAVE_AT_GATE' ? 'text-primary' : 'text-muted-foreground'}
              />
              <Text
                className={`text-xs font-bold ${
                  data.deliveryAction === 'LEAVE_AT_GATE' ? 'text-primary-ink' : 'text-foreground'
                }`}
              >
                Leave at Gate Desk
              </Text>
              <Text variant="muted" className="text-2xs text-center">
                Collect from security gate
              </Text>
            </PressableScale>
          </View>
        </View>

        <Input
          label="Order / Tracking ID (Optional)"
          placeholder="e.g. #ORD-992014"
          leftIcon={<Icon as={Hash} size={18} className="text-muted-foreground" />}
          value={data.orderId}
          onChangeText={(val) => onChange({ ...data, orderId: val })}
        />

        <Input
          label="Number of Packages (Optional)"
          placeholder="1"
          keyboardType="numeric"
          leftIcon={<Icon as={Package} size={18} className="text-muted-foreground" />}
          value={data.packageCount}
          onChangeText={(val) => onChange({ ...data, packageCount: val })}
        />

        <Input
          label="Delivery Instructions for Security"
          placeholder="e.g. Ring bell or drop parcel in lobby box"
          value={data.instructions}
          onChangeText={(val) => onChange({ ...data, instructions: val })}
        />
      </View>
    </KeyboardAwareScrollView>
  );
};
