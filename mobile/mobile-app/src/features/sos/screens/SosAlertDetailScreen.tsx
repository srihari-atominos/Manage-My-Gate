import { Text } from '@/components/ui/text';
import { CallButton } from '@/components/ui/CallButton';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { ScreenShell, DetailSection, DetailRow, StatusBadge } from '@/components/ui';
import { Button } from '@/components/common/Button';
import { EmptyState, ErrorBanner } from '@/components/feedback';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { useTranslation } from '@/src/utils/i18n';
import { useSos } from '../hooks/useSos';
import { useSosSocket } from '../hooks/useSosSocket';
import type { SosAlertItem } from '../services/sosService';

const RESPONDER_PERMISSIONS = new Set(['*', 'sos:respond', 'sos:manage', 'visitor:guard', 'visitor:admin']);

const getStatusVariant = (status?: string) => {
  switch (status) {
    case 'ACTIVE':
      return 'danger' as const;
    case 'ACKNOWLEDGED':
      return 'warning' as const;
    case 'RESOLVED':
      return 'success' as const;
    default:
      return 'neutral' as const;
  }
};

export const SosAlertDetailScreen: React.FC = () => {
  useSosSocket();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { t } = useTranslation();
  const { user } = useAuth();
  const userId = String(user?.id || (user as any)?._id || '');
  const permissions: string[] = Array.isArray((user as any)?.permissions) ? (user as any).permissions : [];
  const canRespond = permissions.some((p) => RESPONDER_PERMISSIONS.has(p));

  const {
    activeAlerts,
    history,
    selectedAlert,
    loading,
    submitting,
    error,
    loadAlertById,
    acknowledgeAlert,
    resolveAlert,
    cancelAlert,
    muteAlarm,
    clearError,
  } = useSos();

  useEffect(() => {
    muteAlarm();
    if (id) {
      loadAlertById(String(id));
    }
  }, [id, loadAlertById, muteAlarm]);

  const alert: SosAlertItem | undefined =
    (selectedAlert && String(selectedAlert._id) === String(id) ? selectedAlert : undefined) ||
    activeAlerts.find((a: SosAlertItem) => String(a._id) === String(id)) ||
    history.find((a: SosAlertItem) => String(a._id) === String(id));

  const isOwner = Boolean(alert && String(alert.triggeredBy) === userId);
  const isOpen = Boolean(alert && ['ACTIVE', 'ACKNOWLEDGED'].includes(alert.status));

  const formatDate = (iso?: string) => {
    if (!iso) return '-';
    try {
      return new Date(iso).toLocaleString();
    } catch {
      return iso;
    }
  };

  const dialTargetPhone = isOwner
    ? alert?.primaryCallPhone || alert?.guardContactPhone
    : alert?.residentPhone;
  const callName = isOwner
    ? (alert?.primaryCallTarget === 'NEIGHBOR' && alert.primaryCallName) || t('tag_security_gate', 'Security Gate')
    : alert?.residentName;

  return (
    <ScreenShell
      title={t('sos_detail_title', 'SOS Alert Details')}
      subtitle={
        alert?.villaNumber
          ? `${t('sos_villa_prefix', 'Villa')} ${alert.villaNumber}`
          : t('sos_screen_subtitle', 'Instant Security & Neighbor Alert')
      }
      showBackButton
      scrollable
      loading={loading && !alert}
    >
      <View className="gap-3 px-4 pt-2 pb-10">
        {error ? <ErrorBanner message={error} onDismiss={clearError} /> : null}

        {!alert ? (
          <EmptyState
            title={t('sos_detail_not_found', 'Alert Not Found')}
            description={t('sos_detail_not_found_desc', 'This SOS alert could not be loaded.')}
          />
        ) : (
          <>
            <DetailSection
              title={t('sos_detail_summary', 'Emergency Summary')}
              iconName="ShieldAlert"
            >
              <DetailRow
                label={t('sos_detail_status', 'Status')}
                value={
                  <StatusBadge
                    variant={getStatusVariant(alert.status)}
                    label={alert.status}
                    dot={isOpen}
                  />
                }
              />
              <DetailRow
                label={t('sos_detail_villa', 'Villa / Unit')}
                value={
                  alert.villaNumber
                    ? `${alert.villaNumber}${alert.blockOrBuilding ? ` (${alert.blockOrBuilding})` : ''}`
                    : '-'
                }
              />
              <DetailRow
                label={t('sos_detail_resident', 'Resident')}
                value={alert.residentName || '-'}
              />
              <DetailRow
                label={t('sos_detail_phone', 'Phone')}
                value={alert.residentPhone || '-'}
                copyable={Boolean(alert.residentPhone)}
              />
              <DetailRow
                label={t('sos_detail_type', 'Emergency Type')}
                value={alert.emergencyType || 'GENERAL'}
              />
              <DetailRow
                valueLines={0}
                label={t('sos_detail_description', 'Description')}
                value={alert.description || t('sos_no_description', 'No description provided')}
                isLast
              />
            </DetailSection>

            <DetailSection
              title={t('sos_detail_timeline', 'Response Timeline')}
              iconName="Clock"
            >
              <DetailRow
                label={t('sos_detail_triggered_at', 'Triggered At')}
                value={formatDate(alert.createdAt)}
              />
              {alert.acknowledgedAt ? (
                <DetailRow
                  valueLines={0}
                label={t('sos_detail_acknowledged_by', 'Acknowledged')}
                  value={`${alert.acknowledgedByName || 'Security'} • ${formatDate(alert.acknowledgedAt)}`}
                />
              ) : null}
              {alert.resolvedAt ? (
                <DetailRow
                  valueLines={0}
                label={t('sos_detail_resolved_by', 'Resolved')}
                  value={`${alert.resolvedByName || 'Security'} • ${formatDate(alert.resolvedAt)}`}
                />
              ) : null}
              <DetailRow
                valueLines={0}
                label={t('sos_detail_resolution_notes', 'Resolution Notes')}
                value={alert.resolutionNotes || '-'}
                isLast
              />
            </DetailSection>

            <View className="gap-2.5 pt-1">
              {dialTargetPhone ? (
                <View className="flex-row items-center justify-between gap-3 rounded-2xl bg-success-soft py-3 pe-3 ps-4">
                  <Text className="min-w-0 flex-1 text-base font-bold text-foreground text-start" numberOfLines={2}>
                    {callName}
                  </Text>
                  <CallButton phone={dialTargetPhone} size="lg" label={`${t('sos_call_prefix', 'Call')} ${callName}`} />
                </View>
              ) : null}

              {canRespond && alert.status === 'ACTIVE' ? (
                <Button
                  variant="default"
                  onPress={() => acknowledgeAlert(alert._id)}
                  loading={submitting}
                >
                  {t('sos_acknowledge_btn', 'Acknowledge')}
                </Button>
              ) : null}

              {canRespond && isOpen ? (
                <Button
                  variant="outline"
                  onPress={() => resolveAlert(alert._id, 'Resolved by security')}
                  loading={submitting}
                >
                  {t('sos_resolve_btn', 'Mark Resolved')}
                </Button>
              ) : null}

              {isOwner && isOpen ? (
                <Button
                  variant="outline"
                  onPress={() => cancelAlert(alert._id)}
                  loading={submitting}
                >
                  {t('sos_im_safe_cancel', "I'm Safe / Cancel SOS")}
                </Button>
              ) : null}
            </View>
          </>
        )}
      </View>
    </ScreenShell>
  );
};

export default SosAlertDetailScreen;
