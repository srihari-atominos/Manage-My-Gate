import React from 'react';
import { Alert, View } from 'react-native';
import { useSos } from '@/src/features/sos/hooks/useSos';
import { useTranslation } from '@/src/utils/i18n';
import { SosHoldButton } from './SosHoldButton';

/** A guard's only button for raising an SOS: the resident SOS page is closed to them. */
export function GuardSosSetting() {
  const { t } = useTranslation();
  const { triggerSos, loadActiveAlerts, submitting } = useSos();

  const raiseSos = async () => {
    try {
      await triggerSos({ emergencyType: 'SECURITY' });
    } catch {
      Alert.alert(t('gate_sos_failed', 'SOS was not sent'), t('gate_sos_failed_desc', 'Call for help by phone.'));
      return;
    }
    // Home's red SOS bar reads this list.
    void loadActiveAlerts();
    Alert.alert(t('gate_sos_sent', 'SOS sent to all guards.'));
  };

  return (
    <View className="mx-4 mt-4">
      <SosHoldButton sending={submitting} onConfirm={raiseSos} />
    </View>
  );
}
