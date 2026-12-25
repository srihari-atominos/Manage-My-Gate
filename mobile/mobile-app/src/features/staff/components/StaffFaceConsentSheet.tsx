import { Icon } from '@/components/ui/icon';
import React, { useState, useEffect } from 'react';
import { View, Pressable } from 'react-native';
import { ShieldCheck, CheckSquare, Square, QrCode } from 'lucide-react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useTranslation } from '@/src/utils/i18n';
import { CURRENT_FACE_CONSENT_POLICY_VERSION } from '../services/staffFaceService';

interface StaffFaceConsentSheetProps {
  visible: boolean;
  staffName: string;
  onClose: () => void;
  onConfirmConsent: () => void;
}

export const StaffFaceConsentSheet: React.FC<StaffFaceConsentSheetProps> = ({
  visible,
  staffName,
  onClose,
  onConfirmConsent,
}) => {
  const { t } = useTranslation();
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    if (visible) {
      setAccepted(false);
    }
  }, [visible]);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('staff_face_consent_title', 'Biometric Face Enrollment Consent')}
    >
      <View className="px-4 py-2 pb-6">
        <View className="p-4 rounded-2xl bg-card border border-border mb-3">
          <View className="flex-row items-center justify-between mb-2">
            <View className="flex-row items-center">
              <Icon as={ShieldCheck} size={18} className="text-primary me-2" />
              <Text className="text-sm font-bold text-foreground">
                {t('staff_face_privacy_notice', 'Privacy & Data Protection')}
              </Text>
            </View>
            <StatusBadge label={CURRENT_FACE_CONSENT_POLICY_VERSION} variant="info" size="sm" />
          </View>

          <Text className="text-xs text-muted-foreground leading-5 text-start">
            {t(
              'staff_face_consent_body',
              'We convert the live camera capture into an encrypted mathematical face template for faster gate check-in/out. Raw camera images are discarded immediately after processing, and you can delete this template at any time.'
            )}
          </Text>

          <View className="flex-row items-center mt-3 pt-3 border-t border-border">
            <Icon as={QrCode} size={15} className="text-muted-foreground me-2" />
            <Text className="text-xs text-muted-foreground flex-1 text-start">
              {t(
                'staff_face_qr_alternative',
                'Enrollment is optional. Staff who decline can continue using their QR pass.'
              )}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={() => setAccepted((prev) => !prev)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: accepted }}
          accessibilityLabel={t('staff_face_consent_checkbox', 'Confirm staff biometric consent')}
          className="flex-row items-start p-3 rounded-xl bg-muted/50 border border-border mb-4"
        >
          {accepted ? (
            <Icon as={CheckSquare} size={20} className="text-primary me-2.5 mt-0.5" />
          ) : (
            <Icon as={Square} size={20} className="text-muted-foreground me-2.5 mt-0.5" />
          )}
          <Text className="text-xs text-foreground flex-1 leading-5 text-start">
            {t(
              'staff_face_consent_confirm_text',
              `${staffName} has been informed and explicitly consents to biometric face enrollment for gate attendance.`
            )}
          </Text>
        </Pressable>

        <View className="flex-row gap-3">
          <Button variant="outline" className="flex-1" onPress={onClose}>
            <Text className="text-sm font-semibold text-foreground">{t('cancel', 'Cancel')}</Text>
          </Button>
          <Button
            variant="default"
            className="flex-1"
            disabled={!accepted}
            onPress={() => {
              if (!accepted) return;
              onConfirmConsent();
            }}
          >
            <Text className="text-sm font-semibold text-primary-foreground">
              {t('continue_to_camera', 'Continue')}
            </Text>
          </Button>
        </View>
      </View>
    </BottomSheet>
  );
};

export default StaffFaceConsentSheet;
