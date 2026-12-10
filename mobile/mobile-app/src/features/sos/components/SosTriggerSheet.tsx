import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Siren } from 'lucide-react-native';
import { BottomSheet, Text, Icon } from '@/components/ui';
import { Button } from '@/components/common/Button';
import { Chip } from '@/components/common/Chip';
import { TextInput } from '@/components/forms';
import { useTranslation } from '@/src/utils/i18n';
import type { SosEmergencyType } from '../services/sosService';

interface SosTriggerSheetProps {
  visible: boolean;
  submitting: boolean;
  onClose: () => void;
  onConfirmTrigger: (payload: { emergencyType: SosEmergencyType; description?: string }) => void;
  /** Start the cancellable countdown as soon as the sheet opens (shake-to-SOS). */
  autoStart?: boolean;
}

const EMERGENCY_TYPES: Array<{ value: SosEmergencyType; labelKey: string; fallback: string }> = [
  { value: 'GENERAL', labelKey: 'sos_type_general', fallback: 'General' },
  { value: 'MEDICAL', labelKey: 'sos_type_medical', fallback: 'Medical' },
  { value: 'FIRE', labelKey: 'sos_type_fire', fallback: 'Fire' },
  { value: 'SECURITY', labelKey: 'sos_type_security', fallback: 'Security' },
];

export const SosTriggerSheet: React.FC<SosTriggerSheetProps> = ({
  visible,
  submitting,
  onClose,
  onConfirmTrigger,
  autoStart = false,
}) => {
  const { t } = useTranslation();
  const [emergencyType, setEmergencyType] = useState<SosEmergencyType>('GENERAL');
  const [description, setDescription] = useState('');
  const [countdown, setCountdown] = useState<number | null>(null);
  const confirmRef = React.useRef(onConfirmTrigger);
  confirmRef.current = onConfirmTrigger;

  // Opened by the shake gesture: begin the cancellable countdown straight away (5s, a little longer than a
  // button press, so an accidental shake can be dismissed)
  useEffect(() => {
    if (visible && autoStart) setCountdown(5);
  }, [visible, autoStart]);

  useEffect(() => {
    if (!visible) {
      setCountdown(null);
      setDescription('');
      setEmergencyType('GENERAL');
    }
  }, [visible]);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      setCountdown(null);
      confirmRef.current({ emergencyType, description: description.trim() });
      return;
    }
    const timer = setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => clearTimeout(timer);
  }, [countdown, emergencyType, description]);

  const handleSendNow = () => {
    setCountdown(null);
    onConfirmTrigger({ emergencyType, description: description.trim() });
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('sos_trigger_sheet_title', 'Trigger Emergency SOS')}
      footer={
        <View className="flex-col-reverse gap-3">
          <Button variant="outline" className="w-full" onPress={onClose} disabled={submitting}>
            {t('cancel', 'Cancel')}
          </Button>
          {countdown !== null ? (
            <Button
              variant="destructive"
              className="w-full"
              onPress={handleSendNow}
              loading={submitting}
            >
              {`Sending (${countdown}s) - Send Now`}
            </Button>
          ) : (
            <Button
              variant="destructive"
              className="w-full"
              onPress={() => setCountdown(3)}
              loading={submitting}
            >
              {t('sos_send_alert_btn', 'Send SOS Alert')}
            </Button>
          )}
        </View>
      }
    >
      <View className="gap-4 pb-4">
        <View className="flex-row items-center gap-3 rounded-2xl bg-destructive/10 p-3 border border-destructive/20">
          <Icon as={Siren} size={22} className="text-destructive" />
          <Text className="flex-1 text-sm text-foreground text-start">
            {t(
              'sos_trigger_notice',
              'Security guards and your configured neighbor members will receive an instant alert and automated phone call.'
            )}
          </Text>
        </View>

        <View className="gap-2">
          <Text className="text-sm font-semibold text-foreground text-start">
            {t('sos_emergency_type_label', 'Emergency Type')}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {EMERGENCY_TYPES.map((item) => (
              <Chip
                key={item.value}
                label={t(item.labelKey, item.fallback)}
                selected={emergencyType === item.value}
                onPress={() => setEmergencyType(item.value)}
              />
            ))}
          </View>
        </View>

        <TextInput
          label={t('sos_description_optional_label', 'Description (Optional)')}
          placeholder={t(
            'sos_description_placeholder',
            'Add brief details if you can (e.g. medical help needed)...'
          )}
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={3}
          maxLength={500}
        />
      </View>
    </BottomSheet>
  );
};
