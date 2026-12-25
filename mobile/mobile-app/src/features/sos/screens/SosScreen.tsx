import React, { useEffect, useState } from 'react';
import { View, Linking } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Siren, Users } from 'lucide-react-native';
import { ScreenShell, Text, ListCard, PaginatedList, Icon } from '@/components/ui';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState, ErrorBanner } from '@/components/feedback';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { useTranslation } from '@/src/utils/i18n';
import { useSos } from '../hooks/useSos';
import { useSosSocket } from '../hooks/useSosSocket';
import { SosTriggerSheet } from '../components/SosTriggerSheet';
import { SosActiveBanner } from '../components/SosActiveBanner';
import type { SosAlertItem, SosEmergencyType } from '../services/sosService';

export const SosScreen: React.FC = () => {
  useSosSocket();
  const router = useRouter();
  const { t } = useTranslation();
  const { user } = useAuth();
  const userId = String(user?.id || (user as any)?._id || '');

  const {
    activeAlerts,
    history,
    historyPagination,
    neighborEntries,
    loading,
    submitting,
    error,
    triggerSos,
    loadActiveAlerts,
    loadHistory,
    loadNeighborContacts,
    cancelAlert,
    clearError,
  } = useSos();

  const { autoStart } = useLocalSearchParams<{ autoStart?: string }>();
  const openedByShake = autoStart === 'shake';
  const [triggerVisible, setTriggerVisible] = useState(openedByShake);

  useEffect(() => {
    loadActiveAlerts();
    loadHistory(1, 20);
    loadNeighborContacts();
  }, [loadActiveAlerts, loadHistory, loadNeighborContacts]);

  const handleConfirmTrigger = async (payload: {
    emergencyType: SosEmergencyType;
    description?: string;
  }) => {
    try {
      const res: any = await triggerSos(payload);
      setTriggerVisible(false);
      const dialPhone = res?.data?.primaryCallPhone || res?.data?.guardContactPhone;
      if (dialPhone) {
        Linking.openURL(`tel:${dialPhone}`).catch(() => {});
      }
    } catch {
      // Error surfaced via Redux state
    }
  };

  const renderHistoryItem = (item: SosAlertItem) => (
    <ListCard
      title={item.villaNumber ? `Villa ${item.villaNumber}` : item.residentName}
      subtitle={`${item.emergencyType}${item.description ? ` • ${item.description}` : ''}`}
      leftIcon="ShieldAlert"
      timestamp={item.createdAt}
      showChevron
      onPress={() => router.push(`/(resident)/sos/${item._id}` as any)}
      status={{
        label: item.status,
        variant:
          item.status === 'RESOLVED'
            ? 'success'
            : item.status === 'CANCELLED'
              ? 'neutral'
              : 'danger',
      }}
    />
  );

  return (
    <ScreenShell
      title={t('sos_screen_title', 'SOS Emergency')}
      subtitle={t('sos_screen_subtitle', 'Instant Security & Neighbor Alert')}
      showBackButton
    >
      <View className="flex-1 gap-4 px-4 pt-2">
        {error ? <ErrorBanner message={error} onDismiss={clearError} /> : null}

        {activeAlerts.map((alert: SosAlertItem) => (
          <SosActiveBanner
            key={alert._id}
            alert={alert}
            isOwner={String(alert.triggeredBy) === userId}
            submitting={submitting}
            onCancel={cancelAlert}
          />
        ))}

        <Card className="p-5 items-center gap-3 border-destructive/30 bg-card">
          <View className="h-16 w-16 rounded-full bg-destructive/15 items-center justify-center">
            <Icon as={Siren} size={32} className="text-destructive" />
          </View>
          <Text className="text-lg font-bold text-foreground text-center">
            {t('sos_need_help_title', 'Need Immediate Help?')}
          </Text>
          <Text className="text-sm text-muted-foreground text-center">
            {t(
              'sos_need_help_subtitle',
              'Alerts security guards & your configured neighbors with your villa and name.'
            )}
          </Text>
          <Button
            variant="destructive"
            className="w-full"
            onPress={() => setTriggerVisible(true)}
            loading={submitting}
          >
            {t('sos_trigger_btn', 'TRIGGER SOS ALERT')}
          </Button>
        </Card>

        <ListCard
          title={t('sos_configure_neighbors_title', 'Neighbors')}
          subtitle={`${neighborEntries.length} villa(s) configured`}
          leftIcon={Users}
          showChevron
          onPress={() => router.push('/(resident)/sos/neighbors' as any)}
        />

        <Text className="text-sm font-semibold text-foreground text-start mt-1">
          {t('sos_recent_history_title', 'Recent SOS History')}
        </Text>

        <View className="flex-1">
          <PaginatedList
            data={history}
            renderItem={renderHistoryItem}
            keyExtractor={(item: SosAlertItem) => item._id}
            loading={loading}
            pagination={{ ...historyPagination, limit: 20 }}
            onRefresh={() => {
              loadActiveAlerts();
              loadHistory(1, 20);
            }}
            onLoadMore={() => {
              if (historyPagination.currentPage < historyPagination.totalPages) {
                loadHistory(historyPagination.currentPage + 1, 20);
              }
            }}
            ListEmptyComponent={
              <EmptyState
                title={t('sos_no_history_title', 'No SOS History')}
                description={t(
                  'sos_no_history_desc',
                  'Triggered and neighbor SOS alerts will appear here.'
                )}
              />
            }
          />
        </View>
      </View>

      <SosTriggerSheet
        visible={triggerVisible}
        autoStart={openedByShake}
        submitting={submitting}
        onClose={() => setTriggerVisible(false)}
        onConfirmTrigger={handleConfirmTrigger}
      />
    </ScreenShell>
  );
};

export default SosScreen;
