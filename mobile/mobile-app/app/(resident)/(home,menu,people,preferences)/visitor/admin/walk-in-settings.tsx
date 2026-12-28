import { Icon } from '@/components/ui/icon';
import React, { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/common/Chip';
import { RadioGroup } from '@/components/forms/RadioGroup';
import { TextInput } from '@/components/forms/TextInput';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { useAdminVisitor } from '@/src/features/visitor/hooks/useAdminVisitor';
import { saveWalkInSettings } from '@/src/features/visitor/store/adminVisitorThunks';
import { CheckCircle2, ShieldAlert } from 'lucide-react-native';
import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
import { useTranslation } from '@/src/utils/i18n';

const MAX_DEST_PRESETS = [3, 5, 10, 15, 20, 25];

export default function AdminWalkInSettingsScreen() {
  const { t } = useTranslation();
  const {
    walkInSettings,
    walkInSettingsStatus,
    walkInSettingsSaving,
    walkInSettingsError,
    loadWalkInSettings,
    updateWalkInSettings,
  } = useAdminVisitor();

  const [maxDestinationsText, setMaxDestinationsText] = useState(
    String(walkInSettings.maxDestinations)
  );
  const [multiVillaApprovalMode, setMultiVillaApprovalMode] = useState<
    'ANY_ONE_VILLA' | 'ALL_VILLAS'
  >(walkInSettings.multiVillaApprovalMode);
  const [localError, setLocalError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    loadWalkInSettings();
  }, [loadWalkInSettings]);

  useEffect(() => {
    setMaxDestinationsText(String(walkInSettings.maxDestinations));
    setMultiVillaApprovalMode(walkInSettings.multiVillaApprovalMode);
  }, [walkInSettings]);

  const parsedMax = Number.parseInt(maxDestinationsText, 10);

  const handleSave = async () => {
    setSuccessMessage(null);
    if (!Number.isInteger(parsedMax) || parsedMax < 1 || parsedMax > 25) {
      setLocalError(
        t('max_villas_range_error', 'Enter a whole number between 1 and 25.')
      );
      return;
    }
    setLocalError(null);
    const result: any = await updateWalkInSettings({
      maxDestinations: parsedMax,
      multiVillaApprovalMode,
    });
    if (saveWalkInSettings.fulfilled.match(result)) {
      setSuccessMessage(
        t('walk_in_settings_saved', 'Walk-in settings saved for this community.')
      );
    } else {
      setLocalError(
        String(result?.payload || t('walk_in_settings_save_failed', 'Failed to save settings.'))
      );
    }
  };

  const activeError = localError || walkInSettingsError;

  return (
    <ScreenShell
      title={t('walk_in_settings', 'Walk-In Settings')}
      subtitle={t(
        'walk_in_settings_subtitle',
        'Configure multi-villa limits and approval rules'
      )}
      iconName="Settings"
      showBackButton
      loading={walkInSettingsStatus === 'loading'}
    >
      <ScrollView
        {...screenScrollProps}
        className="flex-1 bg-background"
        contentContainerClassName="py-4 pb-28"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <ResponsiveContainer className="gap-4 px-4">
          {successMessage ? (
            <View className="flex-row items-center gap-3 rounded-xl border border-success/20 bg-success-soft p-3">
              <Icon as={CheckCircle2} size={18} className="shrink-0 text-success" />
              <Text className="flex-1 text-xs font-semibold text-success">
                {successMessage}
              </Text>
            </View>
          ) : null}

          {activeError ? (
            <View
              accessibilityRole="alert"
              className="flex-row items-center gap-3 rounded-xl border border-danger/20 bg-danger-soft p-3"
            >
              <Icon as={ShieldAlert} size={18} className="shrink-0 text-danger" />
              <Text className="flex-1 text-xs font-semibold text-danger">
                {activeError}
              </Text>
            </View>
          ) : null}

          {/* 1. Max Destinations Per Walk-In */}
          <View className="gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs">
            <View>
              <Text className="text-base font-bold text-foreground">
                {t('max_villas_per_walk_in', 'Max Villas Per Walk-In')}
              </Text>
              <Text className="mt-0.5 text-xs text-muted-foreground">
                {t(
                  'max_villas_helper',
                  'Prevents accidental spam notifications when guards select multiple villas (1–25).'
                )}
              </Text>
            </View>

            <View className="flex-row flex-wrap gap-2">
              {MAX_DEST_PRESETS.map((preset) => (
                <Chip
                  key={preset}
                  label={String(preset)}
                  selected={parsedMax === preset}
                  onPress={() => {
                    setMaxDestinationsText(String(preset));
                    setLocalError(null);
                  }}
                />
              ))}
            </View>

            <TextInput
              label={t('custom_limit', 'Custom Limit (1–25)')}
              value={maxDestinationsText}
              onChangeText={(text) => {
                setMaxDestinationsText(text.replace(/[^0-9]/g, ''));
                setLocalError(null);
              }}
              keyboardType="number-pad"
              placeholder="10"
            />
          </View>

          {/* 2. Multi-Villa Entry Approval Policy */}
          <View className="gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs">
            <View>
              <Text className="text-base font-bold text-foreground">
                {t('multi_villa_approval_rule', 'Multi-Villa Entry Approval Rule')}
              </Text>
              <Text className="mt-0.5 text-xs text-muted-foreground">
                {t(
                  'multi_villa_approval_helper',
                  'Controls when the guard console marks a multi-villa visitor cleared for entry.'
                )}
              </Text>
            </View>

            <RadioGroup
              value={multiVillaApprovalMode}
              onValueChange={(value) =>
                setMultiVillaApprovalMode(
                  value === 'ALL_VILLAS' ? 'ALL_VILLAS' : 'ANY_ONE_VILLA'
                )
              }
              options={[
                {
                  label: t('any_one_villa_approves', 'Any One Villa Approves'),
                  value: 'ANY_ONE_VILLA',
                  description: t(
                    'any_one_villa_approves_desc',
                    'Visitor is cleared once at least one selected villa approves.'
                  ),
                },
                {
                  label: t('all_villas_must_approve', 'All Selected Villas Must Approve'),
                  value: 'ALL_VILLAS',
                  description: t(
                    'all_villas_must_approve_desc',
                    'Guard waits until every selected villa approves entry.'
                  ),
                },
              ]}
            />
          </View>

          <Button
            variant="default"
            size="lg"
            onPress={handleSave}
            loading={walkInSettingsSaving}
            disabled={walkInSettingsSaving}
            accessibilityLabel={t('save_walk_in_settings', 'Save Walk-In Settings')}
          >
            <Text className="text-base font-bold text-primary-foreground">
              {t('save_settings', 'Save Settings')}
            </Text>
          </Button>
        </ResponsiveContainer>
      </ScrollView>
    </ScreenShell>
  );
}
