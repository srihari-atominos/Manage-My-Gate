import React, { useState, useEffect } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/button';
import { noAutofillProps } from '../utils.noAutofill';
import { TextInput } from '@/components/forms/TextInput';
import { DropdownSelect } from '@/components/forms/DropdownSelect';
import { Checkbox } from '@/components/forms/Checkbox';
import { Eye, EyeOff } from 'lucide-react-native';
import { ProviderCatalogItem } from '../services/integrationHubApi';

interface ConnectModalProps {
  visible: boolean;
  catalog: ProviderCatalogItem[];
  selectedCatalogItem: ProviderCatalogItem | null;
  onSelectCatalogItem: (item: ProviderCatalogItem) => void;
  onClose: () => void;
  onSubmit: (payload: {
    provider: string;
    accountLabel: string;
    credentials: Record<string, any>;
  }) => Promise<boolean>;
  isSubmitting: boolean;
  error?: string | null;
}

const SECURE_BANK_FIELDS = ['accountNumber', 'ifscCode'];
/** Inline validation: returns the message to show under a field, or '' when it is fine. */
const validateBankField = (name: string, value: string): string => {
  const v = String(value || '').trim();
  switch (name) {
    case 'accountName':
    case 'accountHolderName':
      if (!v) return 'Account holder name is required';
      if (!/^[A-Za-z][A-Za-z .'&-]*$/.test(v)) return 'Use letters only (no numbers or symbols)';
      return '';
    case 'accountNumber':
      if (!v) return 'Account number is required';
      if (!/^\d+$/.test(v)) return 'Only numbers are allowed';
      if (v.length < 9) return `Too short: ${v.length} of at least 9 digits`;
      if (v.length > 18) return 'Too long: maximum 18 digits';
      return '';
    case 'ifscCode':
      if (!v) return 'IFSC code is required';
      if (v.length < 11) return `IFSC must be 11 characters (${v.length}/11)`;
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(v.toUpperCase())) return 'Format: 4 letters, then 0, then 6 letters/digits (e.g. SBIN0001234)';
      return '';
    case 'upiId':
      if (v && !/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/.test(v)) return 'UPI ID must look like name@bank';
      return '';
    default:
      return '';
  }
};

const maskAccount = (v: string) => (v.length > 4 ? `${'X'.repeat(v.length - 4)}${v.slice(-4)}` : v);

export const ConnectModal: React.FC<ConnectModalProps> = ({
  visible,
  catalog,
  selectedCatalogItem,
  onSelectCatalogItem,
  onClose,
  onSubmit,
  isSubmitting,
  error,
}) => {
  const [accountLabel, setAccountLabel] = useState('');
  const [credentials, setCredentials] = useState<Record<string, any>>({});
  const [validationError, setValidationError] = useState<string | null>(null);
  // Banking Vault only: re-entered account number, "eye" toggles, review step and the IFSC bank/branch lookup.
  const [confirmAccount, setConfirmAccount] = useState('');
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [step, setStep] = useState<'form' | 'review'>('form');
  const [confirmed, setConfirmed] = useState(false);
  const [ifscInfo, setIfscInfo] = useState<string | null>(null);
  const isBanking = selectedCatalogItem?.id === 'banking';
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [typingHint, setTypingHint] = useState<Record<string, string>>({});
  const touch = (name: string) => setTouched((p) => ({ ...p, [name]: true }));

  useEffect(() => {
    setConfirmAccount('');
    setRevealed({});
    setStep('form');
    setConfirmed(false);
    setIfscInfo(null);
    setTouched({});
    setTypingHint({});
  }, [selectedCatalogItem, visible]);

  const ifsc = String(credentials.ifscCode || '').trim().toUpperCase();
  useEffect(() => {
    if (!isBanking || !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
      setIfscInfo(null);
      return;
    }
    let cancelled = false;
    fetch(`https://ifsc.razorpay.com/${ifsc}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled) return;
        setIfscInfo(d ? `${d.BANK} - ${d.BRANCH}${d.CITY ? `, ${d.CITY}` : ''}` : 'IFSC not found - check the code');
      })
      .catch(() => !cancelled && setIfscInfo(null));
    return () => {
      cancelled = true;
    };
  }, [ifsc, isBanking]);

  // Re-entry must be typed: a jump of several characters at once is a paste and is rejected.
  const handleConfirmAccountChange = (val: string) => {
    touch('confirmAccount');
    if (val.length - confirmAccount.length > 1) {
      setTypingHint((p) => ({ ...p, confirmAccount: 'Pasting is blocked: type the number again' }));
      return;
    }
    const digits = val.replace(/\D/g, '');
    setTypingHint((p) => ({ ...p, confirmAccount: digits.length !== val.length ? 'Only numbers are allowed' : '' }));
    setConfirmAccount(digits.slice(0, 18));
  };

  useEffect(() => {
    if (selectedCatalogItem) {
      setAccountLabel(`${selectedCatalogItem.name} Account`);
      const initialCreds: Record<string, any> = {};
      selectedCatalogItem.fields?.forEach((f) => {
        initialCreds[f.name] = f.default || '';
      });
      setCredentials(initialCreds);
    }
  }, [selectedCatalogItem]);

  const handleFieldChange = (fieldName: string, rawValue: string) => {
    let value = rawValue;
    if (isBanking) {
      touch(fieldName);
      let cleaned = rawValue;
      if (fieldName === 'accountNumber') cleaned = rawValue.replace(/\D/g, '').slice(0, 18);
      else if (fieldName === 'ifscCode') cleaned = rawValue.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 11);
      else if (fieldName === 'accountName' || fieldName === 'accountHolderName') cleaned = rawValue.replace(/[^A-Za-z .'&-]/g, '');
      setTypingHint((p) => ({ ...p, [fieldName]: cleaned.length !== rawValue.length ? (fieldName === 'accountNumber' ? 'Only numbers are allowed' : fieldName === 'ifscCode' ? 'Only letters and numbers are allowed' : 'Letters only') : '' }));
      value = cleaned;
    }
    setCredentials((prev) => ({
      ...prev,
      [fieldName]: value,
    }));
  };

  const handleSubmit = async () => {
    setValidationError(null);
    if (!selectedCatalogItem) {
      setValidationError('Please select a provider');
      return;
    }
    if (!accountLabel.trim()) {
      setValidationError('Account label is required');
      return;
    }

    // Check required fields
    for (const field of isBanking ? [] : selectedCatalogItem.fields || []) {
      if (field.required && !credentials[field.name]?.toString().trim()) {
        setValidationError(`${field.label} is required`);
        return;
      }
    }

    if (isBanking) {
      const allTouched: Record<string, boolean> = { confirmAccount: true };
      let firstError = '';
      for (const f of selectedCatalogItem.fields || []) {
        allTouched[f.name] = true;
        const msg = validateBankField(f.name, credentials[f.name]);
        if (msg && !firstError) firstError = msg;
      }
      setTouched((p) => ({ ...p, ...allTouched }));
      if (firstError) {
        setValidationError(null);
        return;
      }
      if (String(credentials.accountNumber).trim() !== confirmAccount.trim()) {
        return;
      }
      if (step === 'form') {
        setConfirmed(false);
        setStep('review');
        return;
      }
      if (!confirmed) return;
    }

    const success = await onSubmit({
      provider: selectedCatalogItem.id,
      accountLabel: accountLabel.trim(),
      credentials,
    });

    if (success) {
      setAccountLabel('');
      setCredentials({});
      setConfirmAccount('');
      setStep('form');
    }
  };

  if (!visible) return null;

  const providerOptions = catalog.map((item) => ({
    label: `${item.icon || ''} ${item.name}`,
    value: item.id,
  }));

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={selectedCatalogItem ? `Connect ${selectedCatalogItem.name}` : 'Connect Integration'}
    >
      <View>
        <View className="gap-4 pb-6">
          {(error || validationError) && (
            <View accessibilityRole="alert" className="mb-1 rounded-xl border border-danger/20 bg-danger-soft p-3">
              <Text className="text-xs font-medium text-danger text-start">
                {error || validationError}
              </Text>
            </View>
          )}

          {isBanking && step === 'review' && (
            <View className="gap-3">
              <Text className="text-sm font-bold text-foreground text-start">Review bank details</Text>
              <View className="gap-2 rounded-xl border border-border/60 p-3">
                <Text className="text-xs text-muted-foreground text-start">Account holder</Text>
                <Text className="text-sm font-semibold text-foreground text-start">{credentials.accountHolderName || credentials.accountName}</Text>
                <Text className="text-xs text-muted-foreground text-start">Account number</Text>
                <Text className="text-sm font-semibold text-foreground text-start">{maskAccount(String(credentials.accountNumber || ''))}</Text>
                <Text className="text-xs text-muted-foreground text-start">IFSC</Text>
                <Text className="text-sm font-semibold text-foreground text-start">
                  {ifsc}{ifscInfo ? `  ·  ${ifscInfo}` : ''}
                </Text>
              </View>
              <View className="rounded-xl border border-warning/30 bg-warning-soft p-3">
                <Text className="text-xs font-medium text-start">
                  Payments will be shown to residents with these details. Check carefully.
                </Text>
              </View>
              <Checkbox
                checked={confirmed}
                onCheckedChange={setConfirmed}
                label="I confirm these details are correct."
              />
              <View className="flex-row gap-3 pt-2 border-t border-border/60">
                <Button variant="outline" onPress={() => setStep('form')} className="flex-1 rounded-xl">
                  <Text className="text-xs font-semibold text-foreground">Back</Text>
                </Button>
                <Button onPress={handleSubmit} loading={isSubmitting} disabled={!confirmed} className="flex-1 rounded-xl">
                  <Text className="text-xs font-bold text-primary-foreground">Confirm and Save</Text>
                </Button>
              </View>
            </View>
          )}

          {!(isBanking && step === 'review') && (<>
          {/* Provider Choice */}
          <DropdownSelect
            label="Select Integration Provider *"
            options={providerOptions}
            value={selectedCatalogItem?.id || null}
            onValueChange={(val: string) => {
              const found = catalog.find((c) => c.id === val);
              if (found) onSelectCatalogItem(found);
            }}
            placeholder="Choose provider..."
          />

          {/* Account Label */}
          <TextInput
            label="Account Label / Identification Name *"
            value={accountLabel}
            onChangeText={setAccountLabel}
            placeholder="e.g. Production Twilio Account"
            {...noAutofillProps()}
          />

          {/* Dynamic Credential Schema Fields */}
          {selectedCatalogItem && selectedCatalogItem.fields?.length > 0 && (
            <View className="gap-3 pt-2 border-t border-border/40">
              <Text className="text-xs font-bold text-foreground text-start uppercase tracking-wider">
                Provider Credentials Schema
              </Text>
              {selectedCatalogItem.fields.map((field) => {
                if (field.type === 'select' && field.options?.length) {
                  return (
                    <DropdownSelect
                      key={field.name}
                      label={`${field.label}${field.required ? ' *' : ''}`}
                      options={field.options}
                      value={credentials[field.name] || null}
                      onValueChange={(val: string) => handleFieldChange(field.name, val)}
                      placeholder={field.placeholder || `Choose ${field.label}...`}
                    />
                  );
                }
                const secureBank = isBanking && SECURE_BANK_FIELDS.includes(field.name);
                const hidden = secureBank && !revealed[field.name];
                return (
                  <React.Fragment key={field.name}>
                    <TextInput
                      {...noAutofillProps(field.type === 'password' || secureBank)}
                      label={`${field.label}${field.required ? ' *' : ''}`}
                      value={credentials[field.name] || ''}
                      onChangeText={(val: string) => handleFieldChange(field.name, val)}
                      onBlur={() => isBanking && touch(field.name)}
                      maxLength={field.name === 'accountNumber' ? 18 : field.name === 'ifscCode' ? 11 : undefined}
                      error={
                        isBanking && (touched[field.name] || typingHint[field.name])
                          ? typingHint[field.name] || validateBankField(field.name, credentials[field.name]) || undefined
                          : undefined
                      }
                      placeholder={field.placeholder || `Enter ${field.label}...`}
                      secureTextEntry={field.type === 'password' || hidden}
                      keyboardType={field.name === 'accountNumber' ? 'number-pad' : undefined}
                      autoCapitalize={field.name === 'ifscCode' ? 'characters' : undefined}
                      rightIcon={secureBank ? (hidden ? EyeOff : Eye) : undefined}
                      onRightIconPress={
                        secureBank ? () => setRevealed((p) => ({ ...p, [field.name]: !p[field.name] })) : undefined
                      }
                      helperText={field.name === 'ifscCode' && ifscInfo ? ifscInfo : undefined}
                    />
                    {isBanking && field.name === 'accountNumber' && (
                      <TextInput
                        label="Re-enter Account Number *"
                        value={confirmAccount}
                        onChangeText={handleConfirmAccountChange}
                        placeholder="Type it again (pasting is blocked)"
                        keyboardType="number-pad"
                        secureTextEntry={!revealed.confirmAccount}
                        rightIcon={revealed.confirmAccount ? Eye : EyeOff}
                        onRightIconPress={() => setRevealed((p) => ({ ...p, confirmAccount: !p.confirmAccount }))}
                        maxLength={18}
                        onBlur={() => touch('confirmAccount')}
                        error={
                          typingHint.confirmAccount ||
                          (touched.confirmAccount && confirmAccount !== String(credentials.accountNumber || '')
                            ? confirmAccount
                              ? 'Account numbers do not match'
                              : 'Re-enter the account number'
                            : undefined)
                        }
                        {...({ onPaste: (e: any) => e?.preventDefault?.() } as any)}
                        {...noAutofillProps(true)}
                      />
                    )}
                  </React.Fragment>
                );
              })}
            </View>
          )}

          {/* Submit Action Row matching RoleFormSheetModal */}
          <View className="flex-row gap-3 pt-4 mt-2 border-t border-border/60">
            <Button variant="outline" onPress={onClose} className="flex-1 rounded-xl">
              <Text className="text-xs font-semibold text-foreground">Cancel</Text>
            </Button>
            <Button
              onPress={handleSubmit}
              loading={isSubmitting}
              className="flex-1 rounded-xl"
            >
              <Text className="text-xs font-bold text-primary-foreground">
                {isBanking ? 'Review & Continue' : 'Save & Connect'}
              </Text>
            </Button>
          </View>
          </>)}
        </View>
      </View>
    </BottomSheet>
  );
};

export default ConnectModal;
