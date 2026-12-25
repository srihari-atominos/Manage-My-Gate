/**
 * Amenity Calendar — Resident Slot Discovery Screen
 *
 * Allows residents to:
 *  1. Pick a reservation date from the catalog Calendar component.
 *  2. Choose a facility from a dropdown.
 *  3. View time slots generated for that date + facility.
 *  4. Tap an available slot to launch the booking wizard.
 *
 * Architecture:
 *  - Thin route wrapper — all state and logic lives in useResidentCalendar hook.
 *  - Every component pulled from @/components catalog — no raw primitives.
 */

import { Icon } from '@/components/ui/icon';
import { EnterView } from '@/lib/theme';
import React, { useMemo } from 'react';
import { View, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from '@/src/utils/safeRouter';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { SkeletonCalendar } from '@/components/ui/Skeleton';
import { useBottomNavScroll } from '@/components/navigation/BottomNavScrollContext';
import { Text } from '@/components/ui/text';
import { Calendar } from '@/components/common/Calendar';
import { DropdownSelect } from '@/components/forms/DropdownSelect';
import { EmptyState } from '@/components/feedback/EmptyState';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SkeletonLoader } from '@/components/feedback/SkeletonLoader';
import { ScheduleDateNavigator } from '@/src/features/amenities/components/ScheduleDateNavigator';
import { useResidentCalendar } from '@/src/features/amenities/hooks/useResidentCalendar';
import { AmenitySlot } from '@/src/features/amenities/store/amenitySlice';
import { Clock, CalendarDays, ChevronRight } from 'lucide-react-native';

export default function ResidentAmenityCalendarScreen() {
  const { scrollHandlerProps } = useBottomNavScroll();
  const router = useRouter();

  const {
    slots,
    slotsLoading,
    loading,
    error,
    selectedDate,
    selectedAmenityId,
    selectedSlot,
    amenityOptions,
    currentAmenity,
    setSelectedAmenityId,
    handleRefresh,
    navigateDate,
    setToday,
    handleDateChange,
    handleSlotSelect,
  } = useResidentCalendar();

  // Convert "YYYY-MM-DD" string → Date for the Calendar component
  const selectedDateObj = useMemo(() => {
    if (!selectedDate) return new Date();
    const [y, m, d] = selectedDate.split('-').map(Number);
    return new Date(y, m - 1, d);
  }, [selectedDate]);

  // Partition slots into available vs unavailable for visual grouping
  const { availableSlots, unavailableSlots } = useMemo(() => {
    const avail: AmenitySlot[] = [];
    const unavail: AmenitySlot[] = [];
    for (const slot of slots) {
      const isAvail =
        slot.isAvailable !== undefined
          ? slot.isAvailable
          : !slot.status || slot.status === 'Available' || slot.status === 'AVAILABLE';
      if (isAvail) avail.push(slot);
      else unavail.push(slot);
    }
    return { availableSlots: avail, unavailableSlots: unavail };
  }, [slots]);

  const handleCalendarDateSelect = (date: Date) => {
    const pad = (n: number) => String(n).padStart(2, '0');
    handleDateChange(`${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`);
  };

  const handleSlotBook = (slot: AmenitySlot) => {
    handleSlotSelect(slot);
    if (selectedAmenityId) {
      router.push({
        pathname: '/(resident)/amenities/booking/[id]' as any,
        params: { id: selectedAmenityId },
      });
    }
  };

  const renderSlotChip = (slot: AmenitySlot, isAvailable: boolean) => {
    const isSelected =
      selectedSlot?.startTime === slot.startTime && selectedSlot?.endTime === slot.endTime;

    return (
      <TouchableOpacity
        accessibilityState={{ selected: !!isSelected }}
        key={`${slot.startTime}-${slot.endTime}`}
        onPress={() => isAvailable && handleSlotBook(slot)}
        disabled={!isAvailable}
        activeOpacity={isAvailable ? 0.7 : 1}
        accessibilityRole="button"
        accessibilityLabel={`Slot ${slot.startTime} to ${slot.endTime}${isAvailable ? ', available, tap to book' : ', unavailable'}`}
        className={`mb-2 min-h-touch flex-row items-center justify-between rounded-2xl p-3 ${
          isSelected ? 'bg-primary' : isAvailable ? 'bg-muted active:opacity-80' : 'bg-muted opacity-60'
        }`}
      >
        {/* Time Window + Fee */}
        <View className="flex-row items-center gap-3">
          <View
            className={`h-10 w-10 items-center justify-center rounded-full ${
              isSelected ? 'bg-primary-foreground/20' : 'bg-card'
            }`}
          >
            <Icon as={Clock}
              size={16}
              className={
                isSelected
                  ? 'text-primary-foreground'
                  : isAvailable
                  ? 'text-primary'
                  : 'text-muted-foreground'
              }
            />
          </View>
          <View>
            <Text
              className={`font-bold text-sm ${
                isSelected ? 'text-primary-foreground' : 'text-foreground'
              }`}
            >
              {slot.startTime} – {slot.endTime}
            </Text>
            <Text
              className={`text-xs ${
                isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground'
              }`}
            >
              {slot.fee != null && slot.fee > 0 ? `₹${slot.fee} / slot` : 'Free Access'}
            </Text>
          </View>
        </View>

        {/* Availability Indicator */}
        <View className="flex-row items-center gap-2">
          {isAvailable ? (
            <>
              {slot.availableCount != null && (
                <StatusBadge
                  label={`${slot.availableCount} left`}
                  variant={slot.availableCount <= 2 ? 'warning' : 'success'}
                  dot
                />
              )}
              {!isSelected && (
                <Icon as={ChevronRight} size={16} className="text-muted-foreground" />
              )}
            </>
          ) : (
            <StatusBadge label="FULL" variant="danger" />
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <ScreenShell
      title="Slot Calendar"
      subtitle="Browse & reserve facility time slots"
      iconName="CalendarDays"
      loading={loading && (!slots || slots.length === 0) && !selectedAmenityId}
      skeleton={<SkeletonCalendar count={4} />}
      error={error}
      onRetry={handleRefresh}
    >
      <ScrollView
        {...scrollHandlerProps}
        className="flex-1"
        contentContainerClassName="p-4 pt-2 pb-28 gap-4"
        showsVerticalScrollIndicator={false}
      >
        {/* Facility Selector */}
        <EnterView index={0} className="rounded-3xl bg-card border border-border p-4 shadow-sm">
          <DropdownSelect
            label="Select Facility"
            options={
              amenityOptions.length > 0
                ? amenityOptions
                : [{ label: 'Loading facilities...', value: '' }]
            }
            value={selectedAmenityId}
            onValueChange={setSelectedAmenityId}
          />
          {currentAmenity?.description ? (
            <Text variant="muted" className="text-xs mt-2">
              {currentAmenity.description}
            </Text>
          ) : null}
        </EnterView>

        {/* Month Calendar Grid (from catalog) */}
        <EnterView index={1}>
          <Calendar
            selectedDate={selectedDateObj}
            onSelectDate={handleCalendarDateSelect}
            minDate={new Date()}
          />
        </EnterView>

        {/* Date Navigation Bar */}
        <EnterView index={2}>
          <ScheduleDateNavigator
            selectedDate={selectedDate}
            onDateChange={handleDateChange}
            onPrevDate={() => navigateDate(-1)}
            onNextDate={() => navigateDate(1)}
            onToday={setToday}
            title="Jump to Date"
          />
        </EnterView>

        {/* Slot Grid Section */}
        <EnterView index={3} className="gap-3 rounded-3xl bg-card border border-border p-4 shadow-sm">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-3">
              <View className="h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                <Icon as={CalendarDays} size={18} className="text-primary" />
              </View>
              <Text className="text-lg font-bold tracking-tight text-foreground">Time Slots</Text>
            </View>
            {slots.length > 0 && (
              <Text variant="muted" className="text-xs">
                {availableSlots.length} open · {unavailableSlots.length} full
              </Text>
            )}
          </View>

          {/* Skeleton while loading */}
          {slotsLoading ? (
            <View className="gap-2">
              {[1, 2, 3, 4].map((i) => (
                <SkeletonLoader key={i} className="h-16 rounded-2xl" />
              ))}
            </View>
          ) : slots.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No Slots Available"
              description={
                selectedAmenityId
                  ? 'No scheduled time slots found for the selected date. Try another day or facility.'
                  : 'Select a facility above to view available booking slots.'
              }
            />
          ) : (
            <View>
              {/* Available slots — bookable */}
              {availableSlots.map((slot) => renderSlotChip(slot, true))}

              {/* Divider before full slots */}
              {unavailableSlots.length > 0 && availableSlots.length > 0 && (
                <View className="flex-row items-center gap-2 my-2">
                  <View className="flex-1 h-px bg-border/60" />
                  <Text variant="muted" className="text-2xs">
                    Fully booked
                  </Text>
                  <View className="flex-1 h-px bg-border/60" />
                </View>
              )}

              {/* Unavailable slots — greyed out, non-interactive */}
              {unavailableSlots.map((slot) => renderSlotChip(slot, false))}
            </View>
          )}
        </EnterView>

        {/* Facility Operating Hours Info Footer */}
        {currentAmenity && (
          <EnterView index={4} className="gap-2 rounded-3xl bg-card border border-border p-4 shadow-sm">
            <Text className="text-lg font-bold tracking-tight text-foreground">Operating Hours</Text>
            <Text variant="muted" className="text-xs">
              {currentAmenity.openTime || '06:00'} – {currentAmenity.closeTime || '22:00'}
            </Text>
            {(currentAmenity.bookingRules?.cancelNoticeHours ?? 0) > 0 && (
              <Text variant="muted" className="text-xs">
                Cancellation requires {currentAmenity.bookingRules.cancelNoticeHours}h advance notice.
              </Text>
            )}
          </EnterView>
        )}
      </ScrollView>
    </ScreenShell>
  );
}
