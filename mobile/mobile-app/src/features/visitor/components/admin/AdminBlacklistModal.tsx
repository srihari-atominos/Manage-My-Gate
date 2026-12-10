import React, { useRef, useState } from 'react';
import { View, Modal, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, Pressable, useWindowDimensions } from 'react-native';
import { Text } from '@/components/ui/text';
import { TextInput } from '@/components/forms/TextInput';
import { Button } from '@/components/ui/button';
import { ShieldAlert, X } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { PhoneInput } from '@/components/forms/PhoneInput';
import { ContactPickerButton } from '@/components/forms/ContactPickerButton';
import { validatePhone } from '@/src/utils/validation';
import { useTheme } from '@/lib/theme';
import { type VisitorPhotoFile, VisitorPhotoCapture } from '../guard/VisitorPhotoCapture';

interface AdminBlacklistModalProps {
  visible: boolean;
  loading?: boolean;
  onClose: () => void;
  onSubmit: (data: {
    visitorName: string;
    phone?: string;
    idProofNumber?: string;
    reason: string;
    photo?: VisitorPhotoFile | null;
  }) => Promise<void>;
}

export const AdminBlacklistModal: React.FC<AdminBlacklistModalProps> = ({
  visible,
  loading = false,
  onClose,
  onSubmit,
}) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const [visitorName, setVisitorName] = useState('');
  const [phone, setPhone] = useState('');
  const [idProofNumber, setIdProofNumber] = useState('');
  const [reason, setReason] = useState('');
  const [photo, setPhoto] = useState<VisitorPhotoFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const formScrollRef = useRef<any>(null);

  // Keep the active field above the keyboard while the action bar remains
  // reachable. This is especially important for the lower ID and reason fields.
  const revealFocusedField = () => {
    requestAnimationFrame(() => {
      setTimeout(() => formScrollRef.current?.scrollToEnd({ animated: true }), 100);
    });
  };

  const handleSubmit = async () => {
    if (!visitorName.trim()) {
      setError(t('please_enter_visitor_full_name', 'Please enter visitor full name'));
      return;
    }
    if (!reason.trim()) {
      setError(t('please_specify_reason_for_blacklisting', 'Please specify reason for blacklisting'));
      return;
    }
    
    if (!phone || !phone.trim()) {
      setError(t('phone_required_for_blacklist', 'Phone number is required to blacklist a visitor.'));
      return;
    }
    if (!validatePhone(phone).isValid) {
      setError(t('enter_valid_phone_number', 'Enter a valid phone number for the selected country.'));
      return;
    }

    setError(null);
    try {
      await onSubmit({ visitorName, phone, idProofNumber, reason, photo });
      setVisitorName('');
      setPhone('');
      setIdProofNumber('');
      setReason('');
      setPhoto(null);
      onClose();
    } catch (err: any) {
      setError(err?.message || t('failed_to_blacklist_visitor', 'Failed to blacklist visitor'));
    }
  };

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={visible} animationType="fade" transparent statusBarTranslucent={true} onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
        style={{ flex: 1 }}
      >
        <View className="flex-1 items-center justify-center p-4" style={{ backgroundColor: colors.overlay }}>
          <Pressable accessibilityRole="button" accessibilityLabel={'Close'} className="absolute inset-0" onPress={onClose} />
          <View
            style={{ maxHeight: '90%' }}
            className="w-full max-w-[480px] flex-shrink gap-4 rounded-3xl bg-popover p-5 shadow-2xl"
          >
            {/* Header */}
            <View className="flex-row items-center justify-between gap-3">
              <View className="flex-1 min-w-0 flex-row items-center gap-3">
                <View className="h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-danger-soft">
                  <ShieldAlert size={20} className="text-danger" />
                </View>
                <Text accessibilityRole="header" className="flex-1 text-lg font-bold tracking-tight text-foreground" numberOfLines={2}>
                  {t('blacklist_visitor', 'Blacklist Visitor')}
                </Text>
              </View>
              <TouchableOpacity
                onPress={onClose}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={t('close', 'Close')}
                className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted"
              >
                <X size={18} className="text-muted-foreground" />
              </TouchableOpacity>
            </View>

            <ScrollView
              ref={formScrollRef}
              style={{ maxHeight: Math.max(300, Math.min(480, windowHeight * 0.56)) }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
              contentContainerStyle={{ paddingBottom: 12 }}
            >
              {error && (
                <View accessibilityRole="alert" className="mb-3 rounded-xl border border-danger/20 bg-danger-soft p-3">
                  <Text className="text-xs font-medium text-danger">{error}</Text>
                </View>
              )}

              {/* Form */}
              <View className="gap-3">
                <TextInput
                  label={t('visitor_name', 'Visitor Name')}
                  required
                  value={visitorName}
                  onChangeText={setVisitorName}
                  onFocus={revealFocusedField}
                  placeholder={t('eg_alexander_wright', 'e.g. John Doe')}
                />

                <PhoneInput
                  label={`${t('phone_number', 'Phone Number')} *`}
                  value={phone}
                  onChangeText={setPhone}
                  onFocus={revealFocusedField}
                  testID="blacklist-phone"
                  rightElement={
                    <ContactPickerButton
                      onPick={(c) => {
                        if (c.name) setVisitorName(c.name);
                        if (c.phone) setPhone(c.phone);
                      }}
                    />
                  }
                />

                <TextInput
                  label={t('national_id_govt_id', 'National ID / Govt ID')}
                  value={idProofNumber}
                  onChangeText={setIdProofNumber}
                  onFocus={revealFocusedField}
                  placeholder={t('eg_aadhaar_dl_number', 'e.g. AADHAAR / DL Number')}
                />

                <VisitorPhotoCapture photo={photo} onChange={setPhoto} disabled={loading} />

                <TextInput
                  label={t('blacklist_reason', 'Blacklist Reason')}
                  required
                  value={reason}
                  onChangeText={setReason}
                  onFocus={revealFocusedField}
                  placeholder={t('describe_reason_for_restricting_entry', 'Describe reason for restricting entry...')}
                  multiline
                  numberOfLines={3}
                  inputClassName="min-h-[70px]"
                />
              </View>
            </ScrollView>

            {/* Actions */}
            <View className="flex-row gap-3">
              <Button variant="outline" className="flex-1" onPress={onClose} disabled={loading}>
                <Text className="text-sm font-semibold text-foreground">{t('cancel', 'Cancel')}</Text>
              </Button>
              <Button
                variant="destructive"
                className="flex-1"
                onPress={handleSubmit}
                disabled={loading}
                loading={loading}
              >
                <Text className="text-sm font-bold text-destructive-foreground" numberOfLines={1}>{t('add_to_blacklist', 'Add to Blacklist')}</Text>
              </Button>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

export default AdminBlacklistModal;
