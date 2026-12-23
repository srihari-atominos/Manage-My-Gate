import React, { useState, useEffect, useMemo } from 'react';
import { useTheme } from '@/lib/theme';
import { View, ActivityIndicator } from 'react-native';
import { Text } from '@/components/ui/text';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/common/Button';
import { noAutofillProps } from '../utils.noAutofill';
import { TextInput, DropdownSelect } from '@/components/forms';
import { IntegrationConnection, ProviderCatalogItem, UpdateConnectionPayload } from '../services/integrationHubApi';

interface EditConnectionModalProps {
  visible: boolean;
  onClose: () => void;
  connection: IntegrationConnection | null;
  catalog: ProviderCatalogItem[];
  onSubmit: (id: string, changes: UpdateConnectionPayload) => Promise<boolean>;
  isSubmitting: boolean;
  error?: string | null;
}

/** Plain-language "when would I change this?" hint per provider. */
const WHEN_TO_EDIT: Record<string, string> = {
  razorpay: 'Change these only if you created new keys in your Razorpay dashboard, or the old ones stopped working.',
  banking: 'Change these only if the community bank account has changed. Residents will see the new details, and everyone with access is notified.',
  smtp: 'Change these if your email password or mail server details have changed.',
  resend: 'Change this if you created a new API key in your Resend account.',
  twilio: 'Change these if you created a new token in your Twilio account.',
  msg91: 'Change these if your MSG91 key or template has changed.',
  messagecentral: 'Change these if your Message Central login details have changed.',
  firebase: 'Change this if you created a new Firebase service key.',
  openai: 'Change this if you created a new OpenAI API key.',
  gemini: 'Change this if you created a new Gemini API key.',
};

/**
 * Rename a connection and/or replace its keys. Saved secrets are never shown: leave a field empty to keep it,
 * type a new value to replace it. The server verifies the result with the provider before saving.
 */
export const EditConnectionModal: React.FC<EditConnectionModalProps> = ({
  visible,
  onClose,
  connection,
  catalog,
  onSubmit,
  isSubmitting,
  error,
}) => {
  const { colors } = useTheme();
  const [accountLabel, setAccountLabel] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [validationError, setValidationError] = useState<string | null>(null);

  const provider = useMemo(
    () => catalog.find((item) => item.id === connection?.provider) || null,
    [catalog, connection?.provider]
  );

  useEffect(() => {
    if (connection) {
      setAccountLabel(connection.accountLabel || '');
      setValues({});
      setValidationError(null);
    }
  }, [connection?.id, visible]);

  const handleSubmit = async () => {
    setValidationError(null);
    if (!connection) return;
    const label = accountLabel.trim();
    if (!label) {
      setValidationError('Please enter a name for this connection.');
      return;
    }

    const changes: UpdateConnectionPayload = {};
    if (label !== connection.accountLabel) changes.accountLabel = label;
    const filled = Object.fromEntries(
      Object.entries(values).filter(([, v]) => v && v.trim()).map(([k, v]) => [k, v.trim()])
    );
    if (Object.keys(filled).length > 0) changes.credentials = filled;

    if (!changes.accountLabel && !changes.credentials) {
      setValidationError('Nothing to save yet. Change the name, or type a new value in at least one box.');
      return;
    }

    const success = await onSubmit(connection.id, changes);
    if (success) onClose();
  };

  if (!visible || !connection) return null;

  const saved = new Set(connection.configuredKeys || []);

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Edit Connection">
      <View>
        <View className="gap-4 pb-6">
          {(error || validationError) && (
            <View className="bg-destructive/10 p-3 rounded-xl border border-destructive/20 mb-1">
              <Text className="text-xs text-destructive font-medium text-start">
{error || validationError}
              </Text>
            </View>
          )}

          <View className="bg-muted/40 p-3 rounded-xl border border-border">
            <Text className="text-xs font-bold text-foreground">
              {provider ? provider.name : connection.provider.toUpperCase()}
            </Text>
            {provider?.description ? (
              <Text className="text-2xs text-muted-foreground mt-0.5">{provider.description}</Text>
            ) : null}
            <Text className="text-2xs text-muted-foreground mt-1.5">
              Here you can rename this connection or update its saved details. For your safety, saved details are
              never shown on screen.
            </Text>
          </View>

          <TextInput
            label="Connection Name *"
            helperText="A name to help you recognise this connection, for example “Main Razorpay”."
            placeholder="e.g. Main Razorpay"
            value={accountLabel}
            onChangeText={setAccountLabel}
            {...noAutofillProps()}
          />

          {provider && provider.fields.length > 0 ? (
            <View className="gap-3 pt-2 border-t border-border/40">
              <Text className="text-xs font-bold text-foreground text-start uppercase tracking-wider">
                Update saved details (optional)
              </Text>
              <Text className="text-2xs text-muted-foreground text-start">
                {WHEN_TO_EDIT[connection.provider] || 'Change these only if the details at the provider have changed.'}
                {' '}Only fill in a box if you want to change it. Boxes left empty keep what is already saved.
              </Text>
              {provider.fields.map((field) =>
                field.type === 'select' && field.options?.length ? (
                  <DropdownSelect
                    key={field.name}
                    label={field.label}
                    options={field.options}
                    value={values[field.name] || null}
                    onValueChange={(val: string) => setValues((prev) => ({ ...prev, [field.name]: val }))}
                    placeholder={saved.has(field.name) ? 'Already saved. Choose to change' : field.placeholder || `Choose ${field.label}...`}
                  />
                ) : (
                  <TextInput
                    key={field.name}
                    label={field.label}
                    value={values[field.name] || ''}
                    onChangeText={(val: string) => setValues((prev) => ({ ...prev, [field.name]: val }))}
                    placeholder={saved.has(field.name) ? 'Already saved. Type here only to change it' : field.placeholder || `Enter ${field.label}`}
                    secureTextEntry={field.type === 'password'}
                    {...noAutofillProps(field.type === 'password')}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                )
              )}
            </View>
          ) : null}

          <Text className="text-2xs text-muted-foreground text-start">
            When you save, we check the new details with {provider ? provider.name : 'the provider'} first. If they
            don't work, nothing is changed.
          </Text>

          <View className="flex-row gap-3 pt-4 mt-2 border-t border-border/60">
            <Button variant="outline" onPress={onClose} className="flex-1 rounded-xl">
              <Text className="text-xs font-semibold text-foreground">Cancel</Text>
            </Button>
            <Button variant="default" onPress={handleSubmit} disabled={isSubmitting} className="flex-1 rounded-xl">
              {isSubmitting ? (
                <ActivityIndicator color={colors.onPrimary} size="small" />
              ) : (
                <Text className="text-xs font-semibold text-primary-foreground">Save Changes</Text>
              )}
            </Button>
          </View>
        </View>
      </View>
    </BottomSheet>
  );
};

export default EditConnectionModal;
