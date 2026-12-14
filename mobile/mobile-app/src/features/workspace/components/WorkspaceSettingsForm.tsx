import React, { useEffect, useState } from 'react';
import { View, Alert } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { SubmitStatusButton, type SubmitStatus } from '@/components/ui/SubmitStatusButton';
import { SuccessToast } from '@/components/feedback/SuccessToast';
import { brand } from '@/lib/theme';
import { TextInput } from '@/components/forms/TextInput';
import { DropdownSelect } from '@/components/forms/DropdownSelect';
import { Text } from '@/components/ui/text';
import { useWorkspace } from '../hooks/useWorkspace';
import { Mail, Building2 } from 'lucide-react-native';
import { PhoneInput } from '@/components/forms/PhoneInput';
import { getPhoneCountries, setDefaultPhoneCountry } from '@/src/utils/phone';
import { validatePhone } from '@/src/utils/validation';

const COUNTRY_OPTIONS = getPhoneCountries().map((c) => ({
  label: `${c.name} (${c.dialCode})`,
  value: c.code,
}));

import { TIMEZONE_OPTIONS, LANGUAGE_OPTIONS } from '@/src/utils/dropdownConstants';

const workspaceSchema = yup.object({
  workspaceName: yup.string().required('Workspace name is required').min(2, 'Workspace name must be at least 2 characters'),
  contactEmail: yup.string().email('Invalid email address').optional().default(''),
  contactPhone: yup.string()
    .test('valid-phone', 'Enter a valid phone number', (v) => !v || validatePhone(v).isValid)
    .optional()
    .default(''),
  countryCode: yup.string().optional().default(''),
  timeZone: yup.string().optional().default(''),
  language: yup.string().optional().default(''),
});

type WorkspaceFormValues = yup.InferType<typeof workspaceSchema>;

export const WorkspaceSettingsForm = () => {
  const { loadWorkspaceDetails, saveWorkspaceDetails, settings, loading, saving } = useWorkspace();

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<WorkspaceFormValues>({
    resolver: yupResolver(workspaceSchema),
    defaultValues: {
      workspaceName: '',
      contactEmail: '',
      contactPhone: '',
      countryCode: '',
      timeZone: '',
      language: '',
    },
  });

  useEffect(() => {
    loadWorkspaceDetails('current');
  }, [loadWorkspaceDetails]);

  useEffect(() => {
    if (settings) {
      reset({
        workspaceName: settings.workspaceName || settings.name || '',
        contactEmail: settings.contactEmail || '',
        contactPhone: settings.contactPhone || '',
        countryCode: settings.countryCode || '',
        timeZone: settings.timeZone || '',
        language: settings.language || '',
      });
    }
  }, [settings, reset]);

  const [saveStatus, setSaveStatus] = useState<SubmitStatus>('idle');
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const onSubmit = async (data: WorkspaceFormValues) => {
    setSaveStatus('loading');
    setSavedToast(null);
    try {
      await saveWorkspaceDetails('current', data).unwrap();
      if (data.countryCode) setDefaultPhoneCountry(data.countryCode);
      // Button morphs into a green tick, then settles back; the toast confirms the save.
      setSaveStatus('success');
      setSavedToast('Saved successfully');
      setTimeout(() => setSaveStatus('idle'), 1600);
    } catch (err: any) {
      setSaveStatus('idle');
      Alert.alert('Error', typeof err === 'string' ? err : 'Failed to save settings');
    }
  };

  if (loading && !settings) {
    return (
      <View className="min-h-[12.5rem] items-center justify-center p-4">
        <Text className="text-sm font-medium text-muted-foreground">Loading workspace settings...</Text>
      </View>
    );
  }

  return (
    <View className="gap-5 rounded-3xl bg-card border border-border/60 p-4 shadow-sm">
      <View>
        <Text className="text-lg font-bold tracking-tight text-foreground" accessibilityRole="header">General Information</Text>
        <Text className="mt-1 text-xs font-medium text-muted-foreground">Update your community's primary details and branding.</Text>
      </View>

      <Controller
        control={control}
        name="workspaceName"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextInput
            label="Workspace Name"
            placeholder="e.g. Green Valley Estates"
            onBlur={onBlur}
            onChangeText={onChange}
            value={value}
            error={errors.workspaceName?.message}
            leftIcon={Building2}
            required
          />
        )}
      />

      <Controller
        control={control}
        name="contactEmail"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextInput
            label="Contact Email"
            placeholder="admin@community.com"
            onBlur={onBlur}
            onChangeText={onChange}
            value={value}
            error={errors.contactEmail?.message}
            leftIcon={Mail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
        )}
      />

      <Controller
        control={control}
        name="contactPhone"
        render={({ field: { onChange, onBlur, value } }) => (
          <PhoneInput
            label="Contact Phone"
            onChangeText={onChange}
            value={value}
            error={errors.contactPhone?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="countryCode"
        render={({ field: { onChange, value } }) => (
          <DropdownSelect
            label="Country"
            placeholder="Select the community country"
            options={COUNTRY_OPTIONS}
            value={value || ''}
            onValueChange={onChange}
            error={errors.countryCode?.message}
          />
        )}
      />
      <Text className="-mt-3 ms-1 text-2xs font-medium text-muted-foreground">
        Phone numbers entered without a country code are treated as this country.
      </Text>

      <Controller
        control={control}
        name="timeZone"
        render={({ field: { onChange, value } }) => (
          <DropdownSelect
            label="Timezone"
            placeholder="Select a timezone"
            options={TIMEZONE_OPTIONS}
            value={value || ''}
            onValueChange={onChange}
            error={errors.timeZone?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="language"
        render={({ field: { onChange, value } }) => (
          <DropdownSelect
            label="Primary Language"
            placeholder="Select a language"
            options={LANGUAGE_OPTIONS}
            value={value || ''}
            onValueChange={onChange}
            error={errors.language?.message}
          />
        )}
      />

      <View className="mt-4 gap-3">
        {savedToast ? <SuccessToast message={savedToast} onDismiss={() => setSavedToast(null)} /> : null}
        <SubmitStatusButton
          status={saveStatus}
          label="Save Changes"
          loadingLabel="Saving…"
          successLabel="Saved"
          onPress={() => handleSubmit(onSubmit)()}
          disabled={loading || saving}
          color={brand.orange}
          textColor={brand.navy}
        />
      </View>
    </View>
  );
};
