import { CallButton } from '@/components/ui/CallButton';
import React from 'react';
import { View } from 'react-native';
import { ShieldAlert, CheckCircle2 } from 'lucide-react-native';
import { Text, StatusBadge, Icon } from '@/components/ui';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { useTranslation } from '@/src/utils/i18n';
import type { SosAlertItem } from '../services/sosService';

interface SosActiveBannerProps {
  alert: SosAlertItem;
  isOwner: boolean;
  submitting?: boolean;
  onCancel?: (id: string) => void;
}

export const SosActiveBanner: React.FC<SosActiveBannerProps> = ({
  alert,
  isOwner,
  submitting = false,
  onCancel,
}) => {
  const { t } = useTranslation();
  const isAcknowledged = alert.status === 'ACKNOWLEDGED';
  const callName = (alert.primaryCallTarget === 'NEIGHBOR' && alert.primaryCallName) || t('tag_security_gate', 'Security Gate');

  return (
    <Card className="border-destructive/40 bg-destructive/10 p-4 gap-3">
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row items-center gap-2 flex-1">
          <Icon
            as={isAcknowledged ? CheckCircle2 : ShieldAlert}
            size={20}
            className={isAcknowledged ? 'text-warning' : 'text-destructive'}
          />
          <Text className="text-base font-bold text-foreground text-start">
            {alert.villaNumber
              ? `SOS • Villa ${alert.villaNumber}`
              : t('sos_active_alert_title', 'Active SOS Emergency')}
          </Text>
        </View>
        <StatusBadge
          variant={isAcknowledged ? 'warning' : 'danger'}
          label={
            isAcknowledged
              ? t('sos_status_acknowledged', 'Guard Responding')
              : t('sos_status_active', 'Active')
          }
          dot
        />
      </View>

      <Text className="text-sm text-foreground text-start">
        {`Triggered by ${alert.residentName}`}
        {alert.description ? ` — ${alert.description}` : ''}
      </Text>

      {isAcknowledged && alert.acknowledgedByName ? (
        <Text className="text-xs font-medium text-muted-foreground text-start">
          {`Acknowledged by ${alert.acknowledgedByName}`}
        </Text>
      ) : null}

      <View className="gap-2">
        {(alert.primaryCallPhone || alert.guardContactPhone) ? (
          <View className="flex-row items-center justify-between gap-3 rounded-2xl bg-success-soft py-3 pe-3 ps-4">
            <Text className="min-w-0 flex-1 text-base font-bold text-foreground text-start" numberOfLines={2}>
              {callName}
            </Text>
            <CallButton phone={alert.primaryCallPhone || alert.guardContactPhone} size="lg" label={`${t('sos_call_prefix', 'Call')} ${callName}`} />
          </View>
        ) : null}

        {isOwner && onCancel ? (
          <Button
            variant="outline"
            className="w-full"
            numberOfLines={2}
            onPress={() => onCancel(alert._id)}
            loading={submitting}
            accessibilityLabel={t('sos_im_safe_cancel', "I'm Safe / Cancel SOS")}
          >
            {t('sos_im_safe_cancel', "I'm Safe / Cancel SOS")}
          </Button>
        ) : null}
      </View>
    </Card>
  );
};
