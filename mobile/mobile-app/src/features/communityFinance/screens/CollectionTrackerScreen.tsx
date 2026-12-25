import React from 'react';
import { View, ScrollView, RefreshControl, Alert, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { Text } from '@/components/ui/text';
import { useCollectionGrid } from '../hooks/useFinanceInsights';
import { billingService } from '../../billing/services/billingService';
import { formatINR } from '../utils/financeFormatters';
import { type GridCell, type GridCellStatus } from '../types';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
const CELL: Record<Exclude<GridCellStatus, null>, { bg: string; fg: string; mark: string; label: string }> = {
  PAID: { bg: 'bg-success-soft', fg: 'text-success', mark: '✓', label: 'Paid' },
  PARTIAL: { bg: 'bg-warning-soft', fg: 'text-warning', mark: '◐', label: 'Part paid' },
  PARTIAL_OVERDUE: { bg: 'bg-danger-soft', fg: 'text-danger', mark: '◐', label: 'Part paid, overdue' },
  OVERDUE: { bg: 'bg-danger-soft', fg: 'text-danger', mark: '!', label: 'Overdue' },
  UNPAID: { bg: 'bg-slate-100', fg: 'text-slate-700', mark: '·', label: 'Not due yet' },
  VERIFYING: { bg: 'bg-info-soft', fg: 'text-info', mark: '…', label: 'Payment being checked' },
};

const monthLabel = (key: string) => {
  const [y, m] = key.split('-');
  return new Date(Number(y), Number(m) - 1, 1).toLocaleString('en-IN', { month: 'short' });
};

const LEGEND: { status: Exclude<GridCellStatus, null>; text: string }[] = [
  { status: 'PAID', text: 'Paid' },
  { status: 'PARTIAL', text: 'Part paid' },
  { status: 'OVERDUE', text: 'Overdue' },
  { status: 'UNPAID', text: 'Not due yet' },
];

export const CollectionTrackerScreen: React.FC = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data, loading, error, reload } = useCollectionGrid(6);

  const openCell = (unit: string, cell: GridCell) => {
    if (!cell.status || !cell.invoiceId) return;
    const meta = CELL[cell.status];
    const invoiceId = cell.invoiceId;
    const canRemind = cell.status !== 'PAID';
    const buttons: any[] = [
      { text: 'View invoice', onPress: () => router.push(`/(resident)/billing/invoice/${invoiceId}` as any) },
    ];
    if (canRemind) {
      buttons.push({
        text: 'Send reminder',
        onPress: async () => {
          try {
            await billingService.sendInvoiceReminder(invoiceId);
            Alert.alert('Reminder sent', `Unit ${unit} has been reminded.`);
          } catch (e: any) {
            Alert.alert('Could not send', e?.message || 'Please try again.');
          }
        },
      });
    }
    buttons.push({ text: 'Close', style: 'cancel' });
    Alert.alert(
      `Unit ${unit} · ${monthLabel(cell.month)} ${cell.month.slice(0, 4)}`,
      `${meta.label}\nBill ${formatINR(cell.total)} · Paid ${formatINR(cell.paid)} · Still due ${formatINR(cell.outstanding)}`,
      buttons
    );
  };

  const months = data?.months || [];
  const rows = data?.rows || [];

  return (
    <ScreenShell title="Collection tracker" subtitle="Last 6 months" iconName="Grid3x3" domainName="Financial Operations" showBackButton loading={loading && !data}>
      <ScrollView {...screenScrollProps}
        className="flex-1 bg-background"
        contentContainerClassName="px-4 pt-2"
        contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}
        refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} tintColor="#EA580C" />}>
        <Text className="mb-3 text-xs text-muted-foreground">
          Each row is a home and each column a month. Tap a square to see the invoice or send a reminder.
        </Text>

        <View className="mb-4 flex-row flex-wrap gap-x-4 gap-y-2">
          {LEGEND.map((l) => (
            <View key={l.status} className="flex-row items-center gap-1.5">
              <View className={`h-5 w-5 items-center justify-center rounded ${CELL[l.status].bg}`}>
                <Text className={`text-xs font-bold ${CELL[l.status].fg}`}>{CELL[l.status].mark}</Text>
              </View>
              <Text className="text-xs text-muted-foreground">{l.text}</Text>
            </View>
          ))}
        </View>

        {error ? <Text className="mb-3 text-sm text-destructive">{error}</Text> : null}
        {data && rows.length === 0 ? (
          <Text className="py-12 text-center text-sm text-muted-foreground">No invoices in the last 6 months.</Text>
        ) : null}

        {rows.length > 0 ? (
          <View className="flex-row">
            <View className="w-20">
              <View className="h-9 justify-center">
                <Text className="text-xs font-semibold text-muted-foreground">Home</Text>
              </View>
              {rows.map((r) => (
                <View key={r.unitId} className="h-11 justify-center">
                  <Text className="font-semibold text-sm text-foreground" numberOfLines={1}>{r.unit}</Text>
                </View>
              ))}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View>
                <View className="h-9 flex-row items-center">
                  {months.map((m) => (
                    <View key={m} className="w-14 items-center">
                      <Text className="text-xs font-semibold text-muted-foreground">{monthLabel(m)}</Text>
                    </View>
                  ))}
                </View>
                {rows.map((r) => (
                  <View key={r.unitId} className="h-11 flex-row items-center">
                    {r.cells.map((c) => {
                      const meta = c.status ? CELL[c.status] : null;
                      return (
                        <View key={c.month} className="w-14 items-center">
                          {meta ? (
                            <Pressable
                              onPress={() => openCell(r.unit, c)}
                              className={`h-9 w-11 items-center justify-center rounded-lg ${meta.bg}`}
                              accessibilityRole="button"
                              accessibilityLabel={`Unit ${r.unit}, ${monthLabel(c.month)}: ${meta.label}`}>
                              <Text className={`text-sm font-bold ${meta.fg}`}>{meta.mark}</Text>
                            </Pressable>
                          ) : (
                            <Text className="text-muted-foreground">–</Text>
                          )}
                        </View>
                      );
                    })}
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        ) : null}
      </ScrollView>
    </ScreenShell>
  );
};

export default CollectionTrackerScreen;
