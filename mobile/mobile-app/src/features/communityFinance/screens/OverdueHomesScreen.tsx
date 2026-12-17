import React, { useState } from 'react';
import { View, FlatList, RefreshControl, Alert, Share, Pressable, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { BellRing, Share2, CheckCircle2 } from 'lucide-react-native';
import { useOverdueHomes } from '../hooks/useFinanceInsights';
import { communityFinanceService } from '../services/communityFinanceService';
import { billingService } from '../../billing/services/billingService';
import { formatINR } from '../utils/financeFormatters';
import { type OverdueHome } from '../types';
import { useBottomNavScroll } from '@/components/navigation/BottomNavScrollContext';

const lastReminded = (home: OverdueHome) => {
  if (!home.lastReminderSentAt) return 'Not reminded yet';
  const hours = Math.floor((Date.now() - new Date(home.lastReminderSentAt).getTime()) / 3600000);
  if (hours < 1) return 'Reminded just now';
  if (hours < 24) return `Reminded ${hours}h ago`;
  return `Reminded ${Math.floor(hours / 24)}d ago`;
};

export const OverdueHomesScreen: React.FC = () => {
  const { scrollHandlerProps } = useBottomNavScroll();
  const insets = useSafeAreaInsets();
  const { data, loading, error, reload } = useOverdueHomes();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const homes = data || [];
  const total = homes.reduce((s, h) => s + h.amount, 0);

  const remindOne = async (home: OverdueHome) => {
    setBusyId(home.invoiceId);
    try {
      await billingService.sendInvoiceReminder(home.invoiceId);
      Alert.alert('Reminder sent', `Unit ${home.unit} has been reminded in the app and by email.`);
      void reload();
    } catch (e: any) {
      Alert.alert('Could not send', e?.message || 'Please try again.');
    } finally {
      setBusyId(null);
    }
  };

  const shareOne = async (home: OverdueHome) => {
    try {
      await Share.share({ message: home.message });
    } catch {
      /* user closed the share sheet */
    }
  };

  const remindAll = () => {
    Alert.alert(
      'Remind all overdue homes?',
      `This sends a reminder to ${homes.length} ${homes.length === 1 ? 'home' : 'homes'} (${formatINR(total)} overdue). Homes reminded in the last 24 hours are skipped.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send',
          onPress: async () => {
            setBulkBusy(true);
            try {
              const r = await communityFinanceService.remindAllOverdue();
              const parts = [`Sent to ${r.sent} ${r.sent === 1 ? 'home' : 'homes'}.`];
              if (r.skippedRecent) parts.push(`${r.skippedRecent} skipped (reminded in the last 24 hours).`);
              if (r.failed) parts.push(`${r.failed} could not be reached${r.failures[0] ? `, for example Unit ${r.failures[0].unit}: ${r.failures[0].reason}` : ''}.`);
              Alert.alert('Reminders sent', parts.join('\n'));
              void reload();
            } catch (e: any) {
              Alert.alert('Could not send', e?.message || 'Please try again.');
            } finally {
              setBulkBusy(false);
            }
          },
        },
      ]
    );
  };

  return (
    <ScreenShell title="Who hasn't paid" subtitle={`${homes.length} overdue · ${formatINR(total)}`} iconName="BellRing" domainName="Financial Operations" showBackButton loading={loading && !data}>
      <FlatList
          {...scrollHandlerProps}
        data={homes}
        keyExtractor={(h) => h.invoiceId}
        className="flex-1 bg-background"
        contentContainerClassName="px-4 pt-3"
        contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}
        refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} tintColor="#EA580C" />}
        ListHeaderComponent={
          <View className="mb-4">
            <Text className="mb-3 text-xs text-muted-foreground">
              These homes are past their due date. "Remind" notifies the resident in the app and by email. "Share" opens WhatsApp or SMS with a ready message that includes the amount and pay link.
            </Text>
            {homes.length > 0 ? (
              <Button onPress={remindAll} disabled={bulkBusy} accessibilityRole="button" accessibilityLabel="Remind all overdue homes">
                {bulkBusy ? 'Sending…' : `Remind all ${homes.length} overdue`}
              </Button>
            ) : null}
            {error ? <Text className="mt-3 text-sm text-destructive">{error}</Text> : null}
          </View>
        }
        ListEmptyComponent={
          loading ? undefined : (
            <View className="items-center py-16">
              <Icon as={CheckCircle2} size={40} className="text-emerald-600" />
              <Text className="mt-3 font-semibold text-base text-foreground">Everyone is up to date</Text>
              <Text className="mt-1 text-center text-sm text-muted-foreground">No home is past its due date.</Text>
            </View>
          )
        }
        renderItem={({ item }) => (
          <View className="mb-3 rounded-2xl border border-border/60 bg-card p-4">
            <View className="flex-row items-center justify-between">
              <Text className="font-bold text-base text-foreground">Unit {item.unit}</Text>
              <Text className="font-bold text-base text-red-700">{formatINR(item.amount)}</Text>
            </View>
            <Text className="mt-0.5 text-xs text-muted-foreground">
              {item.period} · {item.daysLate} {item.daysLate === 1 ? 'day' : 'days'} late · {lastReminded(item)}
            </Text>
            <View className="mt-3 flex-row gap-2">
              <Pressable
                onPress={() => remindOne(item)}
                disabled={busyId === item.invoiceId}
                className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2.5"
                accessibilityRole="button"
                accessibilityLabel={`Send reminder to Unit ${item.unit}`}>
                {busyId === item.invoiceId ? (
                  <ActivityIndicator size="small" />
                ) : (
                  <>
                    <Icon as={BellRing} size={15} className="text-primary-foreground" />
                    <Text className="font-semibold text-sm text-primary-foreground">Remind</Text>
                  </>
                )}
              </Pressable>
              <Pressable
                onPress={() => shareOne(item)}
                className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-border px-3 py-2.5"
                accessibilityRole="button"
                accessibilityLabel={`Share a reminder message for Unit ${item.unit}`}>
                <Icon as={Share2} size={15} className="text-foreground" />
                <Text className="font-semibold text-sm text-foreground">WhatsApp / SMS</Text>
              </Pressable>
            </View>
          </View>
        )}
      />
    </ScreenShell>
  );
};

export default OverdueHomesScreen;
