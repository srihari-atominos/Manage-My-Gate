import React from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { TextInput } from '@/components/forms/TextInput';
import { useTranslation } from '@/src/utils/i18n';
import { StaffPhotoPicker } from './StaffPhotoPicker';
import type { StaffPhotoFile } from '../services/staffService';
import { formatAadhaarInput } from '@/src/utils/aadhaar';

export const STAFF_DEPARTMENTS = ['Electrical', 'Plumbing', 'Housekeeping', 'Security', 'Carpentry', 'Others'] as const;
export const STAFF_TYPES = ['In-House Staff', 'External Vendor', 'Community Staff'] as const;

interface StaffInviteDetailsSectionProps {
  photo: StaffPhotoFile | null;
  onPhotoChange: (photo: StaffPhotoFile | null) => void;
  department: string;
  onDepartmentChange: (value: string) => void;
  departmentOther: string;
  onDepartmentOtherChange: (value: string) => void;
  departmentOtherError?: string;
  designation: string;
  onDesignationChange: (value: string) => void;
  aadhaarNumber?: string;
  onAadhaarChange?: (value: string) => void;
  aadhaarError?: string;
  disabled?: boolean;
}

const FieldLabel: React.FC<{ children: React.ReactNode; hint?: string }> = ({ children, hint }) => (
  <View className="mb-2 flex-row items-baseline gap-2">
    <Text className="text-xs font-semibold text-foreground">{children}</Text>
    {hint ? <Text className="text-2xs font-medium text-muted-foreground">{hint}</Text> : null}
  </View>
);

/**
 * Everything specific to a staff invitation, grouped in one clean card:
 * photo, trade (tap a chip), and an optional title.
 */
export const StaffInviteDetailsSection: React.FC<StaffInviteDetailsSectionProps> = ({
  photo,
  onPhotoChange,
  department,
  onDepartmentChange,
  departmentOther,
  onDepartmentOtherChange,
  departmentOtherError,
  designation,
  onDesignationChange,
  aadhaarNumber = '',
  onAadhaarChange,
  aadhaarError,
  disabled = false,
}) => {
  const { t } = useTranslation();

  return (
    <View className="gap-5 rounded-2xl bg-card border border-border/60 p-4 shadow-xs">
      {/* Photo */}
      <StaffPhotoPicker photo={photo} onChange={onPhotoChange} disabled={disabled} centered />

      <View className="h-px bg-border" />

      {/* Trade */}
      <View>
        <FieldLabel>{t('department_trade', 'Trade')}</FieldLabel>
        <View className="flex-row flex-wrap gap-2">
          {STAFF_DEPARTMENTS.map((d) => {
            const selected = department === d;
            return (
              <Pressable
                key={d}
                onPress={() => onDepartmentChange(d)}
                disabled={disabled}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                hitSlop={4}
                className={`min-h-[2.25rem] justify-center rounded-full border px-4 active:opacity-80 ${
                  selected ? 'border-foreground bg-foreground' : 'border-border bg-card'
                }`}
              >
                <Text className={`text-xs font-semibold ${selected ? 'text-background' : 'text-foreground'}`}>
                  {t(`dept_${d.toLowerCase()}`, d)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {department === 'Others' ? (
          <View className="mt-3">
            <TextInput
              accessibilityLabel={"Other department"}
              placeholder={t('department_other_placeholder', 'Type the trade, e.g. Gardener, Driver')}
              value={departmentOther}
              onChangeText={(val) => onDepartmentOtherChange(val.slice(0, 60))}
              maxLength={60}
              error={departmentOtherError}
              editable={!disabled}
            />
          </View>
        ) : null}
      </View>

      {/* Title */}
      <View>
        <FieldLabel hint={t('optional', '(optional)')}>{t('designation_title', 'Job title')}</FieldLabel>
        <TextInput
          accessibilityLabel={t('designation_placeholder', 'e.g. Senior Electrician, Private Maid')}
          placeholder={t('designation_placeholder', 'e.g. Senior Electrician, Private Maid')}
          value={designation}
          onChangeText={onDesignationChange}
          editable={!disabled}
        />
      </View>

      {/* Aadhaar Number (Required for Global & Unit Staff invitations) */}
      {onAadhaarChange ? (
        <View>
          <TextInput
            label={t('aadhaar_number', 'Aadhaar Number')}
            placeholder="1234 5678 9012"
            value={formatAadhaarInput(aadhaarNumber)}
            onChangeText={(text) => onAadhaarChange(formatAadhaarInput(text))}
            keyboardType="number-pad"
            maxLength={14}
            required
            error={aadhaarError}
            helperText={t('aadhaar_staff_helper', '12-digit government ID stored for staff verification')}
            inputClassName="font-mono text-sm"
            editable={!disabled}
          />
        </View>
      ) : null}
    </View>
  );
};

export default StaffInviteDetailsSection;
