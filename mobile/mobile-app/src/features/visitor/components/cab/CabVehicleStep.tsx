import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View } from 'react-native';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';
import { useFormContentStyle } from '../shared/useFormContentStyle';
import { PressableScale } from '@/lib/theme';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/input';
import { Car, Bike } from 'lucide-react-native';
import { PhoneInput } from '@/components/forms/PhoneInput';
import { ContactPickerButton } from '@/components/forms/ContactPickerButton';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export interface CabVehicleData {
  vehicleNo: string;
  vehicleType: 'CAB' | 'AUTO' | 'BIKE';
  driverPhone?: string;
  aadhaarNumber?: string;
}

export interface CabVehicleStepProps {
  data: CabVehicleData;
  onChange: (data: CabVehicleData) => void;
  error?: string;
}

export const CabVehicleStep: React.FC<CabVehicleStepProps> = ({
  data,
  onChange,
  error,
}) => {
  const formContentStyle = useFormContentStyle();
  return (
    <KeyboardAwareScrollView {...screenScrollProps} extraScrollHeight={70} className="flex-1 bg-background" contentContainerClassName="p-4 gap-4" contentContainerStyle={formContentStyle} keyboardShouldPersistTaps="handled">
      <View className="gap-1">
        <Text variant="large" className="font-bold text-foreground">
          Vehicle Registration Details
        </Text>
        <Text variant="muted" className="text-xs">
          Enter the license plate number for automatic barrier gate recognition.
        </Text>
      </View>

      <View className="bg-card border border-border rounded-2xl p-4 gap-4 shadow-xs">
        {/* Vehicle Type Selection */}
        <View className="gap-2">
          <Text className="text-sm font-semibold text-foreground">Vehicle Type</Text>
          <View className="flex-row gap-2">
            {[
              { id: 'CAB', label: 'Cab / Taxi', icon: Car },
              { id: 'AUTO', label: 'Auto Rickshaw', icon: Car },
              { id: 'BIKE', label: 'Bike / Scooter', icon: Bike },
            ].map((type) => {
              const isSelected = data.vehicleType === type.id;
              const IconComp = type.icon;
              return (
                <PressableScale
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  key={type.id}
                  onPress={() => onChange({ ...data, vehicleType: type.id as any })}
                  className={`flex-1 min-h-11 py-3 px-2 rounded-xl border items-center justify-center gap-1 ${
                    isSelected
                      ? 'bg-primary/10 border-primary'
                      : 'bg-background border-border'
                  }`}
                >
                  <IconComp
                    size={18}
                    className={isSelected ? 'text-primary' : 'text-muted-foreground'}
                  />
                  <Text
                    className={`text-xs font-bold ${
                      isSelected ? 'text-primary-ink' : 'text-foreground'
                    }`}
                  >
                    {type.label}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
        </View>

        {/* Vehicle Number */}
        <Input
          label="License Plate Number"
          placeholder="e.g. KA-01-MJ-4920"
          leftIcon={<Icon as={Car} size={18} className="text-muted-foreground" />}
          value={data.vehicleNo}
          onChangeText={(val) => onChange({ ...data, vehicleNo: val.toUpperCase() })}
          error={error}
        />

        {/* Driver Phone Number */}
        <PhoneInput
          label="Driver Contact Phone (Optional)"
          value={data.driverPhone || ''}
          onChangeText={(val) => onChange({ ...data, driverPhone: val })}
          testID="cab-driver-phone"
          rightElement={
            <ContactPickerButton onPick={(c) => c.phone && onChange({ ...data, driverPhone: c.phone })} />
          }
        />
      </View>
    </KeyboardAwareScrollView>
  );
};
