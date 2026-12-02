import React, { useEffect } from 'react';
import { View } from 'react-native';
import { ScreenShell, PaginatedList } from '@/components/ui';
import { Button } from '@/components/common/Button';
import { EmptyState, ErrorBanner } from '@/components/feedback';
import { useTranslation } from '@/src/utils/i18n';
import { useSos } from '../hooks/useSos';
import { useSosSocket } from '../hooks/useSosSocket';
import { GuardSosAlertCard } from '../components/GuardSosAlertCard';
import { startGuardSosAlarm, isGuardSosAlarmActive } from '../services/sosAlarmService';
import type { SosAlertItem } from '../services/sosService';

export const GuardSosConsoleScreen: React.FC = () => {
  useSosSocket();
  const { t } = useTranslation();
  const {
    activeAlerts,
    alarmMuted,
    loading,
    submitting,
    error,
    loadActiveAlerts,
    acknowledgeAlert,
    resolveAlert,
    muteAlarm,
    clearError,
  } = useSos();

  useEffect(() => {
    loadActiveAlerts();
  }, [loadActiveAlerts]);

  useEffect(() => {
    const firstActive = activeAlerts.find((a: SosAlertItem) => a.status === 'ACTIVE');
    if (firstActive && !alarmMuted && !isGuardSosAlarmActive()) {
      startGuardSosAlarm(firstActive.villaNumber, firstActive.residentName);
    }
  }, [activeAlerts, alarmMuted]);

  const hasUnacknowledged = activeAlerts.some((a: SosAlertItem) => a.status === 'ACTIVE');

  return (
    <ScreenShell
      title={t('sos_guard_console_title', 'Guard SOS Console')}
      subtitle={t('sos_guard_console_subtitle', 'Live Emergency Alerts & Alarm')}
      showBackButton
      headerRight={
        hasUnacknowledged && !alarmMuted ? (
          <Button variant="outline" onPress={muteAlarm}>
            {t('sos_silence_alarm_btn', 'Silence')}
          </Button>
        ) : undefined
      }
    >
      <View className="flex-1 gap-3 px-4 pt-3">
        {error ? <ErrorBanner message={error} onDismiss={clearError} /> : null}

        <PaginatedList
          data={activeAlerts}
          keyExtractor={(item: SosAlertItem) => item._id}
          loading={loading}
          pagination={{ currentPage: 1, totalPages: 1, totalRecords: activeAlerts.length, limit: 50 }}
          onLoadMore={() => {}}
          onRefresh={() => {
            loadActiveAlerts();
          }}
          renderItem={(item: SosAlertItem) => (
            <GuardSosAlertCard
              alert={item}
              submitting={submitting}
              onAcknowledge={acknowledgeAlert}
              onResolve={(id) => resolveAlert(id, 'Resolved by security guard')}
              onMuteAlarm={muteAlarm}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              title={t('sos_guard_all_clear_title', 'All Clear')}
              description={t(
                'sos_guard_all_clear_desc',
                'No active SOS emergency alerts at this time.'
              )}
            />
          }
        />
      </View>
    </ScreenShell>
  );
};

export default GuardSosConsoleScreen;
