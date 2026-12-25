import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View } from 'react-native';
import type { KPICardProps } from '@/components/ui/KPICard';
import { KPIDashboardStrip } from '@/components/ui/KPIDashboardStrip';
import { Text } from '@/components/ui/text';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { VisitorAnalyticsData } from '../../store/adminVisitorThunks';
import { TrendingUp, Clock, AlertTriangle } from 'lucide-react-native';
import { cn } from '@/lib/utils';

export interface VisitorAnalyticsCardProps {
  analytics: VisitorAnalyticsData | null;
  loading?: boolean;
  className?: string;
}

export const VisitorAnalyticsCard: React.FC<VisitorAnalyticsCardProps> = ({
  analytics,
  loading = false,
  className,
}) => {
  const totalEntries = analytics?.totalEntriesToday ?? 0;
  const activeInside = analytics?.activeInsideCount ?? 0;
  const pending = analytics?.pendingApprovalsCount ?? 0;
  const blacklisted = analytics?.totalBlacklistedCount ?? 0;
  const peakHour = analytics?.peakHour || '—';

  const kpiCards: KPICardProps[] = [
    {
      title: 'Total Entries',
      value: totalEntries,
      variant: 'default',
      iconName: 'Users',
    },
    {
      title: 'Inside Now',
      value: activeInside,
      variant: 'success',
      iconName: 'DoorOpen',
    },
    {
      title: 'Pending Approvals',
      value: pending,
      variant: 'warning',
      iconName: 'Clock',
    },
    {
      title: 'Blacklisted Flags',
      value: blacklisted,
      variant: 'destructive',
      iconName: 'ShieldAlert',
    },
  ];

  return (
    <View className={cn('gap-3', className)}>
      {/* Header Row */}
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1 min-w-0 flex-row items-center gap-3">
          <View className="h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
            <Icon as={TrendingUp} size={18} className="text-primary" />
          </View>
          <Text className="flex-1 text-lg font-bold tracking-tight text-foreground" numberOfLines={2}>
            Gate Entry Traffic Summary
          </Text>
        </View>
        <StatusBadge label="Today" variant="success" size="sm" dot className="self-center" />
      </View>

      <KPIDashboardStrip cards={kpiCards} loading={loading} />

      {/* Footer Telemetry Information */}
      <View className="flex-row items-center justify-between gap-3 rounded-xl bg-muted px-4 py-3">
        <View className="flex-1 min-w-0 flex-row items-center gap-2">
          <Icon as={Clock} size={14} className="shrink-0 text-muted-foreground" />
          <Text className="flex-1 text-xs font-medium text-muted-foreground" numberOfLines={1}>
            Peak Window: <Text className="text-xs font-bold text-foreground">{peakHour}</Text>
          </Text>
        </View>

        {blacklisted > 0 && (
          <View className="shrink-0 flex-row items-center gap-1 rounded-full bg-danger-soft px-3 py-1">
            <Icon as={AlertTriangle} size={12} className="text-danger" />
            <Text className="text-2xs font-bold text-danger">
              {blacklisted} Blocked
            </Text>
          </View>
        )}
      </View>
    </View>
  );
};

export default VisitorAnalyticsCard;
