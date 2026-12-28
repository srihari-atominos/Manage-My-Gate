import { Icon } from '@/components/ui/icon';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { TextInput } from '@/components/forms/TextInput';
import { UserPlus, Building, CircleCheck, ShieldAlert } from 'lucide-react-native';
import { PhoneInput } from '@/components/forms/PhoneInput';
import { validatePhone } from '@/src/utils/validation';
import {
  WalkInDestinationChips,
  type SelectedWalkInDestination,
} from '../guard/WalkInDestinationChips';

export interface AdminWalkInRegistrationCardProps {
  onSubmit: (data: {
    visitorName: string;
    phone: string;
    idProofNumber?: string;
    vehicleNumber?: string;
    destinations: SelectedWalkInDestination[];
  }) => Promise<void>;
  loading?: boolean;
  onOpenVillaPicker: () => void;
  selectedDestinations: SelectedWalkInDestination[];
  onRemoveDestination: (key: string) => void;
  maxDestinations?: number;
  formSuccess?: string | null;
  formError?: string | null;
  className?: string;
}

export const AdminWalkInRegistrationCard: React.FC<AdminWalkInRegistrationCardProps> = ({
  onSubmit,
  loading = false,
  onOpenVillaPicker,
  selectedDestinations,
  onRemoveDestination,
  maxDestinations = 10,
  formSuccess,
  formError,
  className = '',
}) => {
  const [visitorName, setVisitorName] = useState('');
  const [phone, setPhone] = useState('');
  const [idProofNumber, setIdProofNumber] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!visitorName.trim()) {
      setLocalError('Please enter visitor full name');
      return;
    }
    if (!phone.trim()) {
      setLocalError('Please enter visitor phone number');
      return;
    }
    if (!validatePhone(phone).isValid) {
      setLocalError('Enter a valid phone number for the selected country.');
      return;
    }
    if (selectedDestinations.length === 0) {
      setLocalError('Please select at least one target villa');
      return;
    }

    setLocalError(null);
    try {
      await onSubmit({
        visitorName: visitorName.trim(),
        phone: phone.trim(),
        idProofNumber: idProofNumber.trim(),
        vehicleNumber: vehicleNumber.trim(),
        destinations: selectedDestinations,
      });

      // Clear local fields upon successful submission
      setVisitorName('');
      setPhone('');
      setIdProofNumber('');
      setVehicleNumber('');
    } catch (err: any) {
      setLocalError(err?.message || 'Failed to dispatch walk-in registration');
    }
  };

  const activeError = localError || formError;

  return (
    <View className={`w-full max-w-[520px] native:tablet:max-w-full self-center gap-4 rounded-2xl border border-border bg-card p-4 shadow-xs ${className}`}>
      {/* Card Header */}
      <View className="flex-row items-center gap-3">
        <View className="h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10">
          <Icon as={UserPlus} size={20} className="text-primary" />
        </View>
        <Text className="flex-1 text-lg font-bold tracking-tight text-foreground" numberOfLines={2}>
          Register Unplanned Walk-In
        </Text>
      </View>

      {formSuccess && (
        <View className="flex-row items-center gap-3 rounded-xl border border-success/20 bg-success-soft p-3">
          <Icon as={CircleCheck} size={16} className="shrink-0 text-success" />
          <Text className="flex-1 text-xs font-semibold text-success">{formSuccess}</Text>
        </View>
      )}

      {activeError && (
        <View accessibilityRole="alert" className="flex-row items-center gap-3 rounded-xl border border-danger/20 bg-danger-soft p-3">
          <Icon as={ShieldAlert} size={16} className="shrink-0 text-danger" />
          <Text className="flex-1 text-xs font-semibold text-danger">{activeError}</Text>
        </View>
      )}

      {/* Target Villa / Resident Host Picker (Multi-Select) */}
      <View className="gap-2">
        <Text className="text-xs font-semibold text-foreground">
          Target Villas & Resident Hosts *
        </Text>
        <Button
          variant="outline"
          onPress={onOpenVillaPicker}
          className="h-auto min-h-[3.5rem] flex-row items-center justify-between px-4 py-3"
          accessibilityLabel="Select Target Villas and Residents"
        >
          <View className="me-2 flex-1 min-w-0 flex-row items-center gap-3">
            <Icon as={Building} size={18} className="shrink-0 text-primary" />
            <View className="flex-1 min-w-0">
              <Text
                numberOfLines={2}
                className={`text-sm font-semibold ${
                  selectedDestinations.length > 0 ? 'text-foreground' : 'text-muted-foreground'
                }`}
              >
                {selectedDestinations.length === 0
                  ? `Select up to ${maxDestinations} villas *`
                  : selectedDestinations.length === 1
                  ? selectedDestinations[0].residentName
                    ? `${selectedDestinations[0].residentName} (${selectedDestinations[0].villaName})`
                    : selectedDestinations[0].villaName
                  : `${selectedDestinations.length} villas selected`}
              </Text>
              <Text className="text-2xs font-medium text-primary-ink" numberOfLines={1}>
                Notifies primary resident per villa
              </Text>
            </View>
          </View>
          <Text className="shrink-0 text-xs font-bold text-primary-ink">
            {selectedDestinations.length > 0 ? 'Edit' : 'Select'}
          </Text>
        </Button>

        <WalkInDestinationChips
          destinations={selectedDestinations}
          maxDestinations={maxDestinations}
          disabled={loading}
          onRemove={onRemoveDestination}
        />
      </View>

      {/* Visitor Full Name */}
      <TextInput
        label="Visitor Full Name"
        required
        value={visitorName}
        onChangeText={setVisitorName}
        placeholder="e.g. Alexander Wright"
      />

      {/* Visitor Phone */}
      <PhoneInput
        label="Phone Number"
        required
        value={phone}
        onChangeText={setPhone}
        testID="admin-walkin-phone"
      />

      {/* Vehicle Number */}
      <TextInput
        label="Vehicle Plate Number (Optional)"
        value={vehicleNumber}
        onChangeText={setVehicleNumber}
        placeholder="e.g. DXB 49201"
        autoCapitalize="characters"
        inputClassName="font-mono text-sm"
      />

      {/* ID Proof Number */}
      <TextInput
        label="Govt ID / Passport Number (Optional)"
        value={idProofNumber}
        onChangeText={setIdProofNumber}
        placeholder="e.g. E12345678"
      />

      {/* Dispatch Action Button */}
      <Button
        variant="default"
        size="lg"
        onPress={handleSubmit}
        disabled={loading}
        loading={loading}
        className="mt-1"
        accessibilityLabel="Dispatch Resident Push Notification"
      >
        <Text className="text-center text-sm font-bold text-primary-foreground">
          Dispatch Resident Push Notification
        </Text>
      </Button>
    </View>
  );
};

export default AdminWalkInRegistrationCard;
