import React, { useState } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { ChevronDown, ChevronUp, CheckCircle2, AlertCircle, Wrench, Ban } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { FacilityAvailabilityItem, AvailabilityState } from '../utils/amenityAvailabilityHelpers';
import { cn } from '@/lib/utils';

export interface AdminAvailabilitySummaryProps {
  items: FacilityAvailabilityItem[];
  className?: string;
}

const getStatusBadgeStyle = (state: AvailabilityState) => {
  switch (state) {
    case 'AVAILABLE':
      return {
        bg: 'bg-success-soft border-success/20',
        text: 'text-success',
        dot: 'bg-success',
      };
    case 'PARTIALLY_AVAILABLE':
      return {
        bg: 'bg-warning-soft border-warning/20',
        text: 'text-warning',
        dot: 'bg-warning',
      };
    case 'FULLY_BOOKED':
      return {
        bg: 'bg-danger-soft border-danger/20',
        text: 'text-danger',
        dot: 'bg-danger',
      };
    case 'MAINTENANCE':
      return {
        bg: 'bg-info-soft border-info/20',
        text: 'text-info',
        dot: 'bg-info',
      };
    case 'BLOCKED':
    default:
      return {
        bg: 'bg-muted border-border',
        text: 'text-muted-foreground',
        dot: 'bg-muted-foreground',
      };
  }
};

export function AdminAvailabilitySummary({ items, className }: AdminAvailabilitySummaryProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!items || items.length === 0) return null;

  return (
    <View className={cn('rounded-2xl border border-border/60 bg-card p-4 shadow-xs', className)}>
      {/* Top Header Line with Toggle */}
      <Pressable
        onPress={() => setIsExpanded(!isExpanded)}
        className="min-h-touch flex-row items-center justify-between active:opacity-80"
        accessibilityRole="button"
        accessibilityLabel="Toggle availability breakdown"
        accessibilityState={{ expanded: isExpanded }}
      >
        <View className="min-w-0 flex-1 flex-row items-center gap-1.5 pr-2">
          <Text className="text-sm font-bold text-foreground">Availability</Text>
          <Text className="min-w-0 flex-1 text-2xs font-medium text-muted-foreground" numberOfLines={1}>
            • {items.length} {items.length === 1 ? 'facility' : 'facilities'}
          </Text>
        </View>

        <View className="flex-row items-center gap-1">
          <Text className="text-2xs font-semibold text-primary-ink">
            {isExpanded ? 'Collapse' : 'Expand'}
          </Text>
          <Icon
            as={isExpanded ? ChevronUp : ChevronDown}
            size={14}
            className="text-primary-ink"
          />
        </View>
      </Pressable>

      {/* Compact horizontal cards keep facility names and availability readable. */}
      {!isExpanded && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mt-1"
          contentContainerClassName="gap-2 pr-1"
        >
          {items.map((item) => {
            const style = getStatusBadgeStyle(item.state);
            return (
              <View
                key={item.facilityId}
                className={cn(
                  'w-40 min-h-[56px] justify-center gap-1 rounded-xl border px-3 py-2',
                  style.bg
                )}
              >
                <View className="flex-row items-center gap-1.5 min-w-0">
                  <View className={cn('h-2 w-2 shrink-0 rounded-full', style.dot)} />
                  <Text className="min-w-0 flex-1 text-2xs font-semibold text-foreground" numberOfLines={1}>
                    {item.facilityName}
                  </Text>
                </View>
                <Text className={cn('text-2xs font-bold', style.text)} numberOfLines={1}>
                  {item.label}
                </Text>
              </View>
            );
          })}
        </ScrollView>
      )}

      {/* Expanded Grid View */}
      {isExpanded && (
        <View className="mt-2 gap-1 border-t border-border pt-2">
          {items.map((item) => {
            const style = getStatusBadgeStyle(item.state);
            return (
              <View
                key={item.facilityId}
                className="flex-row items-center justify-between py-1.5"
              >
                <Text className="min-w-0 flex-1 pr-2 text-xs font-medium text-foreground" numberOfLines={2}>
                  {item.facilityName}
                </Text>
                <View
                  className={cn(
                    'flex-row items-center gap-1.5 rounded-full border px-2.5 py-1',
                    style.bg
                  )}
                >
                  <View className={cn('h-1.5 w-1.5 rounded-full', style.dot)} />
                  <Text className={cn('text-2xs font-bold', style.text)}>
                    {item.label}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

export default AdminAvailabilitySummary;
