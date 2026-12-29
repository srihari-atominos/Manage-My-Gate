import { Icon } from '@/components/ui/icon';
import React, { useState } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { TextInput } from '@/components/forms/TextInput';
import { Button } from '@/components/ui/button';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { AdminVillaFilterSheet } from '../admin/AdminVillaFilterSheet';
import {
  WalkInDestinationChips,
  type SelectedWalkInDestination,
} from './WalkInDestinationChips';
import { useTranslation } from '@/src/utils/i18n';
import { ShieldAlert, Building2 } from 'lucide-react-native';
import { PhoneInput } from '@/components/forms/PhoneInput';
import { validatePhone } from '@/src/utils/validation';
import { VisitorPhotoCapture, type VisitorPhotoFile } from './VisitorPhotoCapture';
import { AadhaarNumberInput } from '../shared/AadhaarNumberInput';
import { isValidAadhaar, normalizeAadhaar } from '@/src/utils/aadhaar';

export interface GuardInitiateWalkInModalProps {
  visible: boolean;
  loading?: boolean;
  maxDestinations?: number;
  onClose: () => void;
  onSubmit: (data: {
    visitorName: string;
    phone: string;
    destinations: SelectedWalkInDestination[];
    villaId?: string;
    villaName?: string;
    residentId?: string;
    residentName?: string;
    idProofNumber?: string;
    vehicleNumber?: string;
    photo?: VisitorPhotoFile | null;
  }) => Promise<void>;
}

export const GuardInitiateWalkInModal: React.FC<GuardInitiateWalkInModalProps> = ({
  visible,
  loading = false,
  maxDestinations = 10,
  onClose,
  onSubmit,
}) => {
  const { t } = useTranslation();
  const [visitorName, setVisitorName] = useState('');
  const [phone, setPhone] = useState('');
  const [photo, setPhoto] = useState<VisitorPhotoFile | null>(null);
  const [idProofNumber, setIdProofNumber] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [destinations, setDestinations] = useState<SelectedWalkInDestination[]>([]);
  const [villaSheetOpen, setVillaSheetOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!visitorName.trim()) {
      setError('Please enter visitor name');
      return;
    }
    if (!phone.trim()) {
      setError('Please enter visitor phone number');
      return;
    }
    if (!validatePhone(phone).isValid) {
      setError('Enter a valid phone number for the selected country.');
      return;
    }
    if (destinations.length === 0) {
      setError('Please select at least one target villa');
      return;
    }
    if (idProofNumber.trim() && !isValidAadhaar(idProofNumber)) {
      setError('Aadhaar number must contain exactly 12 digits.');
      return;
    }

    setError(null);
    const first = destinations[0];
    try {
      await onSubmit({
        visitorName,
        phone,
        destinations,
        villaId: first?.villaId,
        villaName: first?.villaName,
        residentId: first?.residentId,
        residentName: first?.residentName,
        idProofNumber: idProofNumber.trim() ? normalizeAadhaar(idProofNumber) : undefined,
        vehicleNumber,
        photo,
      });
      setVisitorName('');
      setPhone('');
      setPhoto(null);
      setIdProofNumber('');
      setVehicleNumber('');
      setDestinations([]);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to initiate walk-in request');
    }
  };

  return (
    <>
      <BottomSheet
        visible={visible}
        onClose={onClose}
        title="Walk in Invite"
      >
        <View className="gap-4 pb-4">
          {error && (
            <View accessibilityRole="alert" className="p-3 bg-danger-soft border border-danger/20 rounded-xl flex-row items-center gap-3">
              <Icon as={ShieldAlert} size={16} className="text-danger shrink-0" />
              <Text className="text-xs font-semibold text-danger flex-1">{error}</Text>
            </View>
          )}

          {/* Target Villas Selection (multi-select up to community limit) */}
          <View className="gap-2">
            <Text className="text-xs font-semibold text-foreground">
              Target Villas & Resident Hosts *
            </Text>
            <TouchableOpacity
              onPress={() => setVillaSheetOpen(true)}
              activeOpacity={0.8}
              accessibilityRole="button"
              className="min-h-[3.25rem] bg-card border border-input rounded-xl px-4 py-3 flex-row items-center justify-between"
            >
              <View className="flex-row items-center gap-3 flex-1 min-w-0 me-2">
                <Icon as={Building2} size={18} className="text-primary shrink-0" />
                <View className="flex-1 min-w-0">
                  <Text
                    numberOfLines={2}
                    className={`text-sm font-semibold ${destinations.length > 0 ? 'text-foreground' : 'text-muted-foreground'}`}
                  >
                    {destinations.length === 0
                      ? t('gate_select_up_to', 'Select up to {count} villas *', { count: maxDestinations })
                      : destinations.length === 1
                      ? destinations[0].residentName
                        ? `${destinations[0].residentName} (${destinations[0].villaName})`
                        : destinations[0].villaName
                      : t('gate_villas_selected', '{count} villas selected', { count: destinations.length })}
                  </Text>
                  <Text className="text-2xs text-muted-foreground font-medium">
                    Notifies primary resident per villa by default
                  </Text>
                </View>
              </View>
              <Text className="text-xs font-bold text-primary-ink shrink-0">
                {destinations.length > 0 ? 'Edit' : 'Choose'}
              </Text>
            </TouchableOpacity>

            <WalkInDestinationChips
              destinations={destinations}
              maxDestinations={maxDestinations}
              disabled={loading}
              onRemove={(key) =>
                setDestinations((prev) => prev.filter((item) => item.key !== key))
              }
            />
          </View>

          {/* Visitor Name */}
          <TextInput
            label="Visitor Full Name"
            required
            value={visitorName}
            onChangeText={setVisitorName}
            placeholder="e.g. Rahul Sharma"
          />

          {/* Visitor Phone */}
          <PhoneInput
            label="Phone Number"
            required
            value={phone}
            onChangeText={setPhone}
            testID="guard-walkin-phone"
          />

          {/* Visitor Photo (Real-Time Live Capture) */}
          <VisitorPhotoCapture
            photo={photo}
            onChange={setPhoto}
            disabled={loading}
          />

          {/* Vehicle Number */}
          <TextInput
            label="Vehicle Plate Number (Optional)"
            value={vehicleNumber}
            onChangeText={setVehicleNumber}
            placeholder="e.g. KA 01 AB 1234"
            autoCapitalize="characters"
            inputClassName="font-mono text-sm"
          />

          {/* ID Proof Number (Optional) */}
          <AadhaarNumberInput
            label="Aadhaar Number (Optional)"
            value={idProofNumber}
            onChangeText={setIdProofNumber}
            helperText="Optional 12-digit ID for gate verification & blacklist check"
          />

          {/* Action Buttons */}
          <View className="flex-row gap-3 pt-2">
            <Button variant="outline" className="flex-1" onPress={onClose} disabled={loading}>
              <Text className="text-base font-semibold text-foreground">Cancel</Text>
            </Button>
            <Button variant="default" className="flex-1" onPress={handleSubmit} disabled={loading} loading={loading}>
              <Text className="text-base font-bold text-primary-foreground">Continue</Text>
            </Button>
          </View>
        </View>

        {/* Inside the sheet on purpose: iOS will not show a second pop-up opened beside the first. */}
        <AdminVillaFilterSheet
          visible={villaSheetOpen}
          mode="multi"
          maxSelections={maxDestinations}
          selectedDestinations={destinations}
          onClose={() => setVillaSheetOpen(false)}
          onSelectVilla={() => {}}
          onConfirmMulti={(selected) => setDestinations(selected)}
        />
      </BottomSheet>
    </>
  );
};

export default GuardInitiateWalkInModal;
