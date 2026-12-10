import React from 'react';
import { View, Linking } from 'react-native';
import { Phone, ShieldAlert, VolumeX } from 'lucide-react-native';
import { Text, StatusBadge, Icon } from '@/components/ui';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { useTranslation } from '@/src/utils/i18n';
import type { SosAlertItem } from '../services/sosService';

interface GuardSosAlertCardProps {
  alert: SosAlertItem;
  submitting?: boolean;
  onAcknowledge: (id: string) => void;
  onResolve: (id: string) => void;
  onMuteAlarm?: () => void;
}

export const GuardSosAlertCard: React.FC<GuardSosAlertCardProps> = ({
  alert,
  submitting = false,
  onAcknowledge,
  onResolve,
  onMuteAlarm,
}) => {
  const { t } = useTranslation();
  const isActive = alert.status === 'ACTIVE';

  const handleCallResident = () => {
    if (alert.residentPhone) {
      Linking.openURL(`tel:${alert.residentPhone}`);
    }
  };

  return (
    <Card className="border-destructive/50 bg-card p-4 gap-3">
      <View className="flex-row items-start justify-between gap-2">
        <View className="flex-row items-center gap-2 flex-1">
          <Icon as={ShieldAlert} size={22} className="text-destructive" />
          <View className="flex-1">
            <Text className="text-base font-bold text-foreground text-start">
              {alert.villaNumber
                ? `${t('sos_villa_prefix', 'Villa')} ${alert.villaNumber}${
                    alert.blockOrBuilding ? ` (${alert.blockOrBuilding})` : ''
                  }`
                : t('sos_residence_label', 'Residence')}
            </Text>
            <Text className="text-sm font-medium text-muted-foreground text-start">
              {alert.residentName} • {alert.emergencyType}
            </Text>
          </View>
        </View>
        <StatusBadge
          variant={isActive ? 'danger' : 'warning'}
          label={
            isActive
              ? t('sos_status_active', 'ACTIVE')
              : t('sos_status_acknowledged', 'ACKNOWLEDGED')
          }
          dot
        />
      </View>

      {alert.description ? (
        <View className="rounded-xl bg-muted p-3">
          <Text className="text-sm text-foreground text-start">{alert.description}</Text>
        </View>
      ) : null}

      <View className="flex-row flex-wrap gap-2">
        {isActive ? (
          <Button
            variant="destructive"
            className="w-full"
            onPress={() => onAcknowledge(alert._id)}
            loading={submitting}
          >
            {t('sos_acknowledge_btn', 'Acknowledge')}
          </Button>
        ) : (
          <Button
            variant="default"
            className="w-full"
            onPress={() => onResolve(alert._id)}
            loading={submitting}
          >
            {t('sos_resolve_btn', 'Mark Resolved')}
          </Button>
        )}

        {alert.residentPhone ? (
          <Button variant="outline" className="grow" onPress={handleCallResident}>
            <Icon as={Phone} size={16} className="text-foreground me-1" />
            {t('sos_call_resident_btn', 'Call')}
          </Button>
        ) : null}

        {isActive && onMuteAlarm ? (
          <Button variant="ghost" className="grow" onPress={onMuteAlarm}>
            <Icon as={VolumeX} size={16} className="text-muted-foreground me-1" />
            {t('sos_silence_alarm_btn', 'Silence')}
          </Button>
        ) : null}
      </View>
    </Card>
  );
};
