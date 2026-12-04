import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Clock, Users, Zap } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';

export interface StandbyQueueItem {
  id: string;
  amenityName: string;
  slotTime: string;
  queueCount: number;
  status: 'NOTIFIED' | 'WAITING';
  topResident: string;
  claimTimerSeconds?: number;
}

const sampleQueues: StandbyQueueItem[] = [
  {
    id: '1',
    amenityName: 'Tennis Court #1',
    slotTime: '06:00 PM - 07:00 PM',
    queueCount: 3,
    status: 'NOTIFIED',
    topResident: 'Amit V. (Villa 102)',
    claimTimerSeconds: 372,
  },
  {
    id: '2',
    amenityName: 'Community Swimming Pool',
    slotTime: '07:00 AM - 08:00 AM',
    queueCount: 2,
    status: 'WAITING',
    topResident: 'Priya Nair (Flat 404)',
  },
  {
    id: '3',
    amenityName: 'Fitness Gymnasium',
    slotTime: '07:00 PM - 08:00 PM',
    queueCount: 4,
    status: 'WAITING',
    topResident: 'Karan Patel (Villa 45)',
  },
];

export function MobileStandbyWaitlistWidget() {
  const formatTimer = (seconds?: number) => {
    if (!seconds) return '';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}m remaining`;
  };

  return (
    <View className="mb-4 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
      <View className="mb-3 flex-row items-center justify-between gap-3">
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          <View className="h-11 w-11 items-center justify-center rounded-xl bg-warning-soft">
            <Icon as={Zap} size={20} className="text-warning" />
          </View>
          <View className="min-w-0 flex-1">
            <Text className="text-base font-bold tracking-tight text-foreground" numberOfLines={1}>
              Standby Waitlist Queue
            </Text>
            <Text className="text-xs font-medium text-muted-foreground" numberOfLines={1}>
              Real-time priority claim monitoring
            </Text>
          </View>
        </View>
        <StatusBadge label="8 QUEUED" variant="warning" />
      </View>

      <View className="gap-2.5">
        {sampleQueues.map((item) => (
          <View
            key={item.id}
            className="flex-row items-center justify-between rounded-xl bg-muted p-3"
          >
            <View className="me-2 min-w-0 flex-1">
              <View className="mb-1 flex-row items-center gap-2">
                <Text className="shrink text-sm font-semibold text-foreground" numberOfLines={1}>
                  {item.amenityName}
                </Text>
                <StatusBadge
                  label={item.status}
                  variant={item.status === 'NOTIFIED' ? 'success' : 'neutral'}
                />
              </View>
              <Text className="mb-1 text-2xs font-medium text-muted-foreground">
                Slot: {item.slotTime} • {item.queueCount} residents queued
              </Text>
              <Text className="text-2xs font-semibold text-foreground" numberOfLines={1}>
                Next: {item.topResident}
              </Text>
            </View>

            {item.status === 'NOTIFIED' && item.claimTimerSeconds ? (
              <View className="items-end rounded-lg bg-success-soft px-2.5 py-1.5">
                <View className="flex-row items-center gap-1">
                  <Icon as={Clock} size={12} className="text-success" />
                  <Text className="text-2xs font-bold text-success">
                    CLAIM ACTIVE
                  </Text>
                </View>
                <Text className="text-2xs font-bold text-foreground">
                  {formatTimer(item.claimTimerSeconds)}
                </Text>
              </View>
            ) : (
              <View className="items-center rounded-lg bg-card px-2.5 py-1.5">
                <Icon as={Users} size={14} className="mb-0.5 text-muted-foreground" />
                <Text className="text-2xs font-bold text-muted-foreground">
                  Queue #{item.queueCount}
                </Text>
              </View>
            )}
          </View>
        ))}
      </View>
    </View>
  );
}
