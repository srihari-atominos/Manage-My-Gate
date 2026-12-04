import React from 'react';
import { View, ScrollView, TouchableOpacity } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import * as yup from 'yup';
import { yupResolver } from '@hookform/resolvers/yup';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { TextInput } from '@/components/forms/TextInput';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { User, Phone, Tag } from 'lucide-react-native';
import { validatePhone } from '@/src/utils/validation';

const passSchema = yup.object({
  visitorName: yup.string().required('Visitor Name is required').min(2, 'Name is too short'),
  phone: yup.string().test('is-10-digits', 'Contact number must be exactly 10 digits', (val) => {
    if (!val || !val.trim()) return true;
    const digits = val.replace(/\D/g, '');
    return digits.length === 10;
  }).defined().default(''),
  passType: yup.string().required('Pass type is required').default('GUEST'),
  purpose: yup.string().defined().default(''),
});

export type CreatePassFormData = yup.InferType<typeof passSchema>;

interface CreateVisitorPassSheetProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (data: CreatePassFormData) => Promise<void>;
  loading?: boolean;
}

const PASS_TYPES = [
  { id: 'GUEST', label: 'Guest' },
  { id: 'DELIVERY', label: 'Delivery' },
  { id: 'CAB', label: 'Cab / Taxi' },
  { id: 'SERVICE', label: 'Service' },
];

export const CreateVisitorPassSheet: React.FC<CreateVisitorPassSheetProps> = ({
  visible,
  onClose,
  onSubmit,
  loading = false,
}) => {
  const { control, handleSubmit, reset, formState: { errors } } = useForm<CreatePassFormData>({
    resolver: yupResolver(passSchema),
    mode: 'onTouched',
    defaultValues: {
      visitorName: '',
      phone: '',
      passType: 'GUEST',
      purpose: '',
    },
  });

  const handleFormSubmit = async (data: CreatePassFormData) => {
    await onSubmit(data);
    reset();
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Create Visitor Pass">
      <View className="gap-4 pb-2">
        {/* Pass Type Selector Chips */}
        <View className="gap-2">
          <Text className="text-xs font-semibold text-foreground">Pass Type</Text>
          <Controller
            control={control}
            name="passType"
            render={({ field: { onChange, value } }) => (
              <View className="flex-row gap-2 flex-wrap">
                {PASS_TYPES.map((type) => {
                  const isSelected = value === type.id;
                  return (
                    <TouchableOpacity
                      key={type.id}
                      onPress={() => onChange(type.id)}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      className={`min-h-touch justify-center px-3.5 rounded-full border ${
                        isSelected
                          ? 'bg-foreground border-foreground'
                          : 'bg-card border-border'
                      }`}
                    >
                      <Text
                        className={`text-xs font-semibold ${
                          isSelected ? 'text-background' : 'text-foreground'
                        }`}
                      >
                        {type.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          />
        </View>

        {/* Visitor Name Field */}
        <Controller
          control={control}
          name="visitorName"
          render={({ field: { onChange, onBlur, value } }) => {
            const trimmed = (value || '').trim();
            let status: 'idle' | 'incomplete' | 'valid' | 'invalid' = 'idle';
            let helperText: string | undefined = undefined;

            if (errors.visitorName?.message) {
              status = 'invalid';
            } else if (trimmed.length > 0 && trimmed.length < 2) {
              status = 'incomplete';
              helperText = 'Name is too short (min 2 characters)';
            } else if (trimmed.length >= 2) {
              status = 'valid';
            }

            return (
              <TextInput
                label="Visitor Full Name"
                required
                placeholder="e.g. Rahul Sharma"
                leftIcon={User}
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
                status={status}
                helperText={helperText}
                error={errors.visitorName?.message}
                clearable
                onClear={() => onChange('')}
              />
            );
          }}
        />

        {/* Phone Field */}
        <Controller
          control={control}
          name="phone"
          render={({ field: { onChange, onBlur, value } }) => {
            const phoneRes = validatePhone(value || '', 'IN');
            let status: 'idle' | 'incomplete' | 'valid' | 'invalid' = 'idle';
            let helperText: string | undefined = undefined;

            if (errors.phone?.message) {
              status = 'invalid';
            } else if (phoneRes.status === 'incomplete') {
              status = 'incomplete';
              helperText = phoneRes.message;
            } else if (phoneRes.status === 'valid') {
              status = 'valid';
              helperText = 'Valid 10-digit mobile number';
            }

            return (
              <TextInput
                label="Visitor Phone Number (Optional)"
                placeholder="e.g. 9876543210"
                keyboardType="phone-pad"
                maxLength={10}
                leftIcon={Phone}
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
                status={status}
                helperText={helperText}
                error={errors.phone?.message}
                clearable
                onClear={() => onChange('')}
              />
            );
          }}
        />

        {/* Purpose / Vehicle Note */}
        <Controller
          control={control}
          name="purpose"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Note / Vehicle Info (Optional)"
              placeholder="e.g. Amazon Delivery / KA-01-AB-1234"
              leftIcon={Tag}
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
              error={errors.purpose?.message}
              clearable
              onClear={() => onChange('')}
            />
          )}
        />

        {/* Submit Action */}
        <Button
          onPress={() => void handleSubmit(handleFormSubmit)()}
          loading={loading}
          className="mt-2"
        >
          <Text className="font-bold text-primary-foreground text-base">
            Generate Visitor Pass
          </Text>
        </Button>
      </View>
    </BottomSheet>
  );
};

export default CreateVisitorPassSheet;
