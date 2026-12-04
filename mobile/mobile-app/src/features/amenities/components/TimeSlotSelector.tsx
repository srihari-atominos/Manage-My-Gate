import React from 'react';
import { View, Pressable } from 'react-native';
import { Clock, Check } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { AmenitySlot } from '../store/amenitySlice';
import { formatTo12Hour } from '../utils/amenityStateHelpers';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

export interface TimeSlotSelectorProps {
  slots: AmenitySlot[];
  selectedSlot: AmenitySlot | null;
  onSlotSelect: (slot: AmenitySlot) => void;
  loading?: boolean;
  selectedDate?: string;
}

function getSlotDuration(start: string, end: string): string {
  try {
    const [startH, startM] = start.split(':').map(Number);
    const [endH, endM] = end.split(':').map(Number);
    const diff = (endH * 60 + (endM || 0)) - (startH * 60 + (startM || 0));
    return diff > 0 ? `${diff}m` : '60m';
  } catch {
    return '60m';
  }
}

export function TimeSlotSelector({
  slots,
  selectedSlot,
  onSlotSelect,
  loading = false,
  selectedDate,
}: TimeSlotSelectorProps) {
  const { colors } = useTheme();
  if (loading) {
    return (
      <View className="py-4 items-center justify-center">
        <Text variant="muted" className="text-xs">Loading available time slots...</Text>
      </View>
    );
  }

  // Calculate current date/time to filter out finished time slots
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const isToday = selectedDate ? selectedDate === todayStr : true;
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const visibleSlots = (slots || []).filter((slot) => {
    if (!slot) return false;
    // Omit closed slots
    if (slot.status?.toLowerCase() === 'closed') return false;

    // If viewing today, omit slots whose start time has already passed
    if (isToday && slot.startTime) {
      const [startH = 0, startM = 0] = slot.startTime.split(':').map(Number);
      const slotStartMinutes = startH * 60 + startM;
      if (slotStartMinutes <= currentMinutes) {
        return false;
      }
    }

    return true;
  });

  if (visibleSlots.length === 0) {
    return (
      <View className="my-3 items-center justify-center rounded-2xl bg-muted p-5">
        <Clock size={24} color={colors.subtle} />
        <Text variant="small" className="mt-2 text-center text-sm font-semibold text-foreground">
          No Remaining Time Slots
        </Text>
        <Text variant="muted" className="mt-1 text-center text-xs font-medium text-muted-foreground">
          All time slots for this date have finished or are unavailable. Please select a future date.
        </Text>
      </View>
    );
  }

  return (
    <View className="my-1">
      {/* Section Title */}
      <View className="mb-3 flex-row items-center justify-between">
        <Text variant="small" className="text-base font-semibold text-foreground">
          Select Time Slot
        </Text>

        {/* Top Legend Indicator */}
        <View className="flex-row items-center">
          <View className="me-1.5 h-2 w-2 rounded-full bg-success" />
          <Text className="text-2xs font-semibold text-muted-foreground">
            {visibleSlots.length} Available
          </Text>
        </View>
      </View>

      {/* 2-Column Grid Cards */}
      <View className="flex-row flex-wrap justify-between gap-y-2">
        {visibleSlots.map((slot, index) => {
          const slotStartTime = slot?.startTime || '00:00';
          const slotEndTime = slot?.endTime || '00:00';
          const slotId = slot?._id || `${slotStartTime}-${slotEndTime}-${index}`;
          const isSelected =
            selectedSlot &&
            ((selectedSlot._id && slot?._id && selectedSlot._id === slot._id) ||
              (selectedSlot?.startTime === slotStartTime && selectedSlot?.endTime === slotEndTime));

          const availableCount =
            slot?.availableCount !== undefined
              ? slot.availableCount
              : slot?.capacity
              ? Math.max(0, slot.capacity - (slot.bookedCount || 0))
              : 1;

          const isUnderMaintenance =
            slot?.status === 'Maintenance' ||
            slot?.status === 'maintenance' ||
            Boolean(slot?.isUnderMaintenance);

          const isAvailable =
            !isUnderMaintenance &&
            (slot?.isAvailable !== undefined
              ? slot.isAvailable
              : slot?.status
              ? slot.status === 'Available'
              : availableCount > 0);

          const duration = getSlotDuration(slotStartTime, slotEndTime);

          return (
            <Pressable
              key={slotId}
              disabled={!isAvailable}
              onPress={() => onSlotSelect(slot)}
              accessibilityRole="button"
              accessibilityState={{ selected: !!isSelected, disabled: !isAvailable }}
              className={cn(
                'w-[48.5%] min-h-[78px] flex-col justify-between rounded-xl border p-2.5 active:opacity-80',
                isSelected
                  ? 'border-primary bg-primary'
                  : isUnderMaintenance
                  ? 'border-dashed border-warning/40 bg-warning-soft'
                  : isAvailable
                  ? 'border-border bg-card'
                  : 'border-transparent bg-muted'
              )}
            >
              {/* Top Row: Start Time & Checkmark if selected */}
              <View className="flex-row items-center justify-between">
                <Text
                  className={cn(
                    'text-start text-base font-bold tracking-tight',
                    isSelected
                      ? 'text-primary-foreground'
                      : isUnderMaintenance
                      ? 'text-warning line-through'
                      : !isAvailable
                      ? 'text-muted-foreground line-through'
                      : 'text-foreground'
                  )}
                >
                  {formatTo12Hour(slotStartTime)}
                </Text>

                {isSelected && (
                  <View className="h-4 w-4 items-center justify-center rounded-full bg-primary-foreground">
                    <Check size={10} color={colors.primary} strokeWidth={3} />
                  </View>
                )}
              </View>

              {/* Middle Row: End Time & Duration */}
              <View className="my-0.5 flex-row items-center">
                <Text
                  className={cn(
                    'me-1.5 text-2xs font-semibold',
                    isSelected ? 'text-primary-foreground' : isUnderMaintenance ? 'text-warning' : 'text-muted-foreground'
                  )}
                >
                  {formatTo12Hour(slotEndTime)}
                </Text>
                <Text
                  className={cn(
                    'text-2xs font-medium',
                    isSelected ? 'text-primary-foreground' : isUnderMaintenance ? 'text-warning' : 'text-muted-foreground'
                  )}
                >
                  {duration}
                </Text>
              </View>

              {/* Bottom Row: Canonical StatusBadge */}
              <StatusBadge
                label={
                  isSelected
                    ? 'Selected'
                    : isUnderMaintenance
                    ? 'Maintenance'
                    : isAvailable
                    ? 'Available'
                    : 'Closed'
                }
                variant={
                  isSelected
                    ? 'success'
                    : isUnderMaintenance
                    ? 'warning'
                    : isAvailable
                    ? 'info'
                    : 'neutral'
                }
                size="sm"
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default TimeSlotSelector;
