import { Icon } from '@/components/ui/icon';
import React, { useState } from 'react';
import { View, Platform, TouchableOpacity } from 'react-native';
import { useFormContentStyle } from '../shared/useFormContentStyle';
import { PressableScale } from '@/lib/theme';
import { Text } from '@/components/ui/text';
import { TextInput } from '@/components/forms/TextInput';
import { PhoneInput } from '@/components/forms/PhoneInput';
import { ContactPickerButton } from '@/components/forms/ContactPickerButton';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';
import { StaffDetailsData } from './StaffDetailsStep';
import { MOCK_SERVICE_TYPES } from '../../mocks/visitorMocks';
import {
  Sparkles,
  Car,
  Zap,
  Wrench,
  Utensils,
  Flower2,
  Hammer,
  Shirt,
  Briefcase,
  Check,
  UserCheck,
  Footprints,
  Building2,
} from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { AadhaarNumberInput } from '../shared/AadhaarNumberInput';
import { VisitorPhotoCapture } from '../guard/VisitorPhotoCapture';
import { AdminVillaFilterSheet } from '../admin/AdminVillaFilterSheet';
import { WalkInDestinationChips } from '../guard/WalkInDestinationChips';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export interface ServiceStaffCategoryStepProps {
  staffData: StaffDetailsData;
  onStaffChange: (data: StaffDetailsData) => void;
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  allowMultiVilla?: boolean;
  activeVillaLabel?: string;
  error?: string;
}

const SERVICE_ICONS: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  Sparkles,
  Car,
  Zap,
  Wrench,
  Utensils,
  Flower2,
  Hammer,
  Shirt,
  Briefcase,
};

export const ServiceStaffCategoryStep: React.FC<ServiceStaffCategoryStepProps> = ({
  staffData,
  onStaffChange,
  selectedCategory,
  onSelectCategory,
  allowMultiVilla = false,
  activeVillaLabel,
  error,
}) => {
  const formContentStyle = useFormContentStyle();
  const { t } = useTranslation();
  const [villaSheetOpen, setVillaSheetOpen] = useState(false);
  const arrivalMode: 'BY_WALK' | 'VEHICLE' = staffData.arrivalMode === 'VEHICLE' ? 'VEHICLE' : 'BY_WALK';
  const destinations = staffData.villaDestinations || [];

  return (
    <KeyboardAwareScrollView {...screenScrollProps}
      extraScrollHeight={Platform.OS === 'ios' ? 70 : 80}
      className="flex-1 bg-background"
      contentContainerClassName="p-4 pb-48 gap-4" contentContainerStyle={formContentStyle}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
    >
      {/* Banner */}
      <View className="bg-primary/5 border border-primary/20 rounded-2xl p-4 flex-row items-center gap-3">
        <View className="h-11 w-11 rounded-xl bg-primary/10 items-center justify-center shrink-0">
          <Icon as={UserCheck} size={20} className="text-primary" />
        </View>
        <View className="flex-1 min-w-0">
          <Text className="text-sm font-bold text-foreground">
            {t('staff_service_pass', 'Daily Staff & Contractor Pass')}
          </Text>
          <Text variant="muted" className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
            {t('staff_service_sub', 'Long-term recurring entry clearance for household staff and service providers.')}
          </Text>
        </View>
      </View>

      {/* Card 1: Staff Details */}
      <View className="bg-card border border-border rounded-2xl p-4 gap-3. shadow-xs5 shadow-xs">
        <View className="flex-row items-center justify-between">
          <Text className="text-sm font-bold text-foreground">
            {t('staff_info', '1. Staff Details')}
          </Text>
          <Text variant="muted" className="text-xs">
            {t('required', 'Required')}
          </Text>
        </View>

        {/* Staff Name */}
        <TextInput
          label={t('staff_name', 'Full Name / Contractor Name')}
          required
          value={staffData.staffName}
          onChangeText={(text) => onStaffChange({ ...staffData, staffName: text })}
          placeholder="e.g. Sunita Devi, Ramesh Plumber"
          autoCapitalize="words"
          leftIcon={<Icon as={UserCheck} size={18} className="text-muted-foreground" />}
        />

        {/* Phone */}
        <PhoneInput
          label={t('phone_number', 'Phone Number')}
          value={staffData.phone}
          onChangeText={(phone: string) => onStaffChange({ ...staffData, phone })}
          testID="staff-phone"
          helperText={t('staff_phone_sub', 'For gate biometric matching and SMS security notifications')}
          rightElement={
            <ContactPickerButton
              onPick={(contact) => {
                onStaffChange({
                  ...staffData,
                  staffName: staffData.staffName || contact.name,
                  phone: contact.phone || staffData.phone,
                });
              }}
            />
          }
        />

        {/* Notes / Agency */}
        <TextInput
          label={t('staff_agency_notes', 'Agency Name or Notes (Optional)')}
          value={staffData.notes}
          onChangeText={(text) => onStaffChange({ ...staffData, notes: text })}
          placeholder="e.g. Urban Company, Daily Morning Cook"
          leftIcon={<Icon as={Briefcase} size={16} className="text-muted-foreground" />}
        />

        {/* Aadhaar Number (Optional) */}
        <AadhaarNumberInput
          label={t('aadhaar_number_optional', 'Aadhaar Number (Optional)')}
          value={staffData.aadhaarNumber || ''}
          onChangeText={(aadhaarNumber) => onStaffChange({ ...staffData, aadhaarNumber })}
          helperText={t('aadhaar_optional_helper', 'Optional 12-digit ID for gate verification & blacklist check')}
        />
      </View>

      {/* Card 2: Service Category */}
      <View className="bg-card border border-border rounded-2xl p-4 gap-3 shadow-xs">
        <Text className="text-sm font-bold text-foreground">
          {t('service_category', '2. Service Category')}
        </Text>

        <View className="flex-row flex-wrap gap-2">
          {MOCK_SERVICE_TYPES.map((type) => {
            const isSelected = selectedCategory === type.id;
            const IconComp = SERVICE_ICONS[type.icon] || Briefcase;

            return (
              <PressableScale
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                key={type.id}
                onPress={() => onSelectCategory(type.id)}
                className={`min-h-[2.75rem] px-4 py-2 rounded-xl border flex-row items-center gap-2 ${
                  isSelected
                    ? 'bg-primary/10 border-primary'
                    : 'bg-muted/30 border-border'
                }`}
              >
                <IconComp
                  size={16}
                  className={isSelected ? 'text-primary' : 'text-muted-foreground'}
                />
                <Text
                  className={`text-xs font-semibold ${
                    isSelected ? 'text-primary-ink font-bold' : 'text-foreground'
                  }`}
                >
                  {type.label}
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
      </View>

      {/* Card 3: Villa No. */}
      <View className="bg-card border border-border/60 rounded-2xl p-4 gap-3 shadow-xs">
        <View className="flex-row items-center justify-between">
          <Text className="text-sm font-bold text-foreground">
            {t('villa_no', '3. Villa / Unit No.')}
          </Text>
          {allowMultiVilla ? (
            <Text variant="muted" className="text-xs">
              {t('select_villas_hint', 'Notifies selected residents')}
            </Text>
          ) : null}
        </View>

        {allowMultiVilla ? (
          <>
            <TouchableOpacity
              onPress={() => setVillaSheetOpen(true)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Select villa numbers and resident hosts"
              className="min-h-[3.25rem] bg-background border border-input rounded-xl px-4 py-3 flex-row items-center justify-between"
            >
              <View className="flex-row items-center gap-3 flex-1 min-w-0 me-2">
                <Icon as={Building2} size={18} className="text-primary shrink-0" />
                <Text
                  numberOfLines={1}
                  className={`text-sm font-semibold flex-1 ${destinations.length > 0 ? 'text-foreground' : 'text-muted-foreground'}`}
                >
                  {destinations.length === 0
                    ? t('select_villa_no_placeholder', 'Select villa(s) & resident host(s)')
                    : destinations.length === 1
                    ? destinations[0].residentName
                      ? `${destinations[0].villaName} • ${destinations[0].residentName}`
                      : destinations[0].villaName
                    : `${destinations.length} villas / residents selected`}
                </Text>
              </View>
              <Text className="text-xs font-bold text-primary-ink shrink-0">
                {destinations.length > 0 ? t('edit', 'Edit') : t('choose', 'Choose')}
              </Text>
            </TouchableOpacity>

            <WalkInDestinationChips
              destinations={destinations}
              maxDestinations={50}
              onRemove={(key) =>
                onStaffChange({
                  ...staffData,
                  villaDestinations: destinations.filter((item) => item.key !== key),
                })
              }
            />
          </>
        ) : (
          <View className="min-h-[3rem] flex-row items-center gap-3 rounded-xl border border-border bg-muted/40 px-4 py-2.5">
            <Icon as={Building2} size={18} className="text-primary shrink-0" />
            <Text className="text-sm font-semibold text-foreground flex-1" numberOfLines={1}>
              {activeVillaLabel || destinations[0]?.villaName || t('active_unit', 'Your Active Villa / Unit')}
            </Text>
          </View>
        )}
      </View>

      {/* Card 4: Arrival Mode (By Walk vs Vehicle Plate) */}
      <View className="bg-card border border-border/60 rounded-2xl p-4 gap-3 shadow-xs">
        <Text className="text-sm font-bold text-foreground">
          {t('arrival_mode', '4. Arrival Mode & Vehicle')}
        </Text>

        <View className="flex-row gap-3">
          {[
            { id: 'BY_WALK' as const, label: t('by_walk', 'By Walk'), desc: 'No vehicle', icon: Footprints },
            { id: 'VEHICLE' as const, label: t('vehicle_mode', 'Vehicle'), desc: 'Number plate', icon: Car },
          ].map((option) => {
            const isSelected = arrivalMode === option.id;
            const IconComp = option.icon;
            return (
              <PressableScale
                key={option.id}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                onPress={() =>
                  onStaffChange({
                    ...staffData,
                    arrivalMode: option.id,
                    vehicleNo: option.id === 'BY_WALK' ? '' : staffData.vehicleNo || '',
                  })
                }
                className={`flex-1 min-h-[3.25rem] px-3 py-2 rounded-xl border flex-row items-center justify-center gap-2 ${
                  isSelected ? 'bg-primary/10 border-primary' : 'bg-muted/30 border-border'
                }`}
              >
                <Icon as={IconComp} size={16} className={`shrink-0 ${isSelected ? 'text-primary' : 'text-muted-foreground'}`} />
                <View className="min-w-0">
                  <Text
                    numberOfLines={1}
                    className={`text-xs font-bold ${isSelected ? 'text-primary-ink' : 'text-foreground'}`}
                  >
                    {option.label}
                  </Text>
                  <Text numberOfLines={1} variant="muted" className="text-2xs">
                    {option.desc}
                  </Text>
                </View>
              </PressableScale>
            );
          })}
        </View>

        {arrivalMode === 'VEHICLE' && (
          <TextInput
            label={t('vehicle_plate_number', 'Vehicle Number / License Plate')}
            value={staffData.vehicleNo || ''}
            onChangeText={(text) =>
              onStaffChange({ ...staffData, vehicleNo: text.toUpperCase() })
            }
            placeholder="e.g. KA-01-AB-1234"
            autoCapitalize="characters"
            autoCorrect={false}
            inputClassName="font-mono text-sm"
            helperText={t('plate_sub', 'Helps boom barrier ANPR cameras match and auto-open gate')}
            leftIcon={<Icon as={Car} size={16} className="text-muted-foreground" />}
          />
        )}
      </View>

      {/* Card 5: Staff Photo (Upload or Capture) - Placed at bottom per Details First, Media at Bottom */}
      <View className="bg-card border border-border/60 rounded-2xl p-4 gap-3 shadow-xs">
        <View className="gap-0.5">
          <Text className="text-sm font-bold text-foreground">
            {t('staff_photo_optional', '5. Staff Photo (Optional)')}
          </Text>
          <Text variant="muted" className="text-xs leading-relaxed">
            {t(
              'staff_photo_helper',
              'Upload or capture a photo. Shown to residents and included on the pass QR card & PDF document.'
            )}
          </Text>
        </View>

        <VisitorPhotoCapture
          photo={staffData.photo || null}
          onChange={(picked) =>
            onStaffChange({
              ...staffData,
              photo: picked,
              photoUrl: picked ? staffData.photoUrl : undefined,
            })
          }
        />
      </View>

      {allowMultiVilla && (
        <AdminVillaFilterSheet
          visible={villaSheetOpen}
          mode="multi"
          maxSelections={50}
          title={t('select_multiple_residents', 'Select Villas & Residents')}
          selectedDestinations={destinations}
          onClose={() => setVillaSheetOpen(false)}
          onSelectVilla={() => {}}
          onConfirmMulti={(selected) =>
            onStaffChange({
              ...staffData,
              villaDestinations: selected,
            })
          }
        />
      )}
    </KeyboardAwareScrollView>
  );
};

export default ServiceStaffCategoryStep;
