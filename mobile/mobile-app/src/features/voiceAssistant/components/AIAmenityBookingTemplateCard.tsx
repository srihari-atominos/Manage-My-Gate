import React, { useState } from 'react';
import { View, Text, Pressable, TextInput as RNTextInput } from 'react-native';
import {
  Calendar,
  Clock,
  Users,
  FileText,
  CheckCircle2,
  ChevronRight,
  AlertCircle,
  Pencil,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
} from 'lucide-react-native';
import { StatusBadge } from '@/components/ui';

export interface BookingTemplateSlot {
  id: string;
  startTime: string;
  endTime: string;
  label: string;
  remainingCapacity: number;
  badge?: string;
  price?: number;
}

export interface AmenityBookingTemplateData {
  amenityId?: string;
  amenityName: string;
  archetype?: string;
  ratePerHour?: number;
  pricingDisplay?: string;
  capacity?: number;
  maxUsersPerSlot?: number;
  operatingHours?: string;
  date?: string;
  datePresets?: string[];
  availableSlots?: BookingTemplateSlot[];
  headcountPresets?: number[];
  paymentOptions?: string[];
  allowCustomDate?: boolean;
  allowCustomTime?: boolean;
  allowCustomHeadcount?: boolean;
  allowCustomNotes?: boolean;
  allowCustomEdit?: boolean;
}

export interface AIAmenityBookingTemplateCardProps {
  template: AmenityBookingTemplateData;
  disabled?: boolean;
  onNavigate?: (route: string) => void;
  onSubmitBooking?: (utterance: string) => void;
}

export const AIAmenityBookingTemplateCard: React.FC<AIAmenityBookingTemplateCardProps> = ({
  template,
  disabled = false,
  onNavigate,
  onSubmitBooking,
}) => {
  const datePresets = template.datePresets || ['Today', 'Tomorrow', 'This Saturday', 'This Sunday'];
  const availableSlots = template.availableSlots || [];
  const maxCapacity = template.maxUsersPerSlot || template.capacity || 4;
  const headcountPresets = template.headcountPresets || [1, 2, Math.min(4, maxCapacity)];

  const initialDateStr = template.date || new Date(Date.now() + 86400000).toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState<string>(initialDateStr);
  const [customDate, setCustomDate] = useState<string>(initialDateStr);
  const [selectedSlot, setSelectedSlot] = useState<string>(
    availableSlots.length > 0 ? availableSlots[0].startTime : '07:00'
  );
  const [customTime, setCustomTime] = useState<string>(
    availableSlots.length > 0 ? availableSlots[0].startTime : '07:00'
  );
  const [headcount, setHeadcount] = useState<number>(1);
  const [customNotes, setCustomNotes] = useState<string>('');
  // Custom edit is open by default so residents can directly fill custom parameters
  const [isCustomEditExpanded, setIsCustomEditExpanded] = useState<boolean>(true);

  // Find remaining capacity for selected slot
  const currentSlotObj = availableSlots.find((s) => s.startTime === (customTime || selectedSlot));
  const remainingForSlot = currentSlotObj ? currentSlotObj.remainingCapacity : maxCapacity;
  const isOverSlotCapacity = headcount > remainingForSlot;

  const handleDatePresetPress = (preset: string) => {
    if (disabled) return;
    setSelectedDate(preset);
    let resolvedDate = preset;
    const now = new Date();
    if (preset.toLowerCase() === 'today') {
      resolvedDate = now.toISOString().split('T')[0];
    } else if (preset.toLowerCase() === 'tomorrow') {
      resolvedDate = new Date(now.getTime() + 86400000).toISOString().split('T')[0];
    } else if (preset.toLowerCase().includes('saturday')) {
      const daysUntilSat = (6 - now.getDay() + 7) % 7 || 7;
      resolvedDate = new Date(now.getTime() + daysUntilSat * 86400000).toISOString().split('T')[0];
    } else if (preset.toLowerCase().includes('sunday')) {
      const daysUntilSun = (7 - now.getDay() + 7) % 7 || 7;
      resolvedDate = new Date(now.getTime() + daysUntilSun * 86400000).toISOString().split('T')[0];
    }
    setCustomDate(resolvedDate);
  };

  const handleSlotPress = (slot: BookingTemplateSlot) => {
    if (disabled) return;
    setSelectedSlot(slot.startTime);
    setCustomTime(slot.startTime);
    if (headcount > slot.remainingCapacity) {
      setHeadcount(slot.remainingCapacity);
    }
  };

  const handleHeadcountPresetPress = (cnt: number) => {
    if (disabled) return;
    setHeadcount(Math.min(cnt, remainingForSlot));
  };

  const incrementHeadcount = () => {
    if (disabled) return;
    setHeadcount((prev) => Math.min(prev + 1, remainingForSlot, maxCapacity));
  };

  const decrementHeadcount = () => {
    if (disabled) return;
    setHeadcount((prev) => Math.max(1, prev - 1));
  };

  const handleSubmit = () => {
    if (disabled || isOverSlotCapacity || availableSlots.length === 0) return;
    const effectiveDate = customDate.trim() || selectedDate;
    const effectiveSlot = customTime.trim() || selectedSlot;
    const notesPhrase = customNotes.trim() ? `, note: "${customNotes.trim()}"` : '';
    const notesQuery = customNotes.trim() ? `&notes=${encodeURIComponent(customNotes.trim())}` : '';

    // Route to authoritative Final Booking Payment page with filled data
    if (onNavigate && template.amenityId) {
      const targetRoute = `/(resident)/amenities/booking/${template.amenityId}?date=${encodeURIComponent(
        effectiveDate
      )}&slot=${encodeURIComponent(effectiveSlot)}&headcount=${headcount}&payOnline=1&step=payment${notesQuery}`;
      onNavigate(targetRoute);
      return;
    }

    if (onNavigate) {
      onNavigate(
        `/(resident)/amenities?date=${encodeURIComponent(
          effectiveDate
        )}&slot=${encodeURIComponent(effectiveSlot)}&headcount=${headcount}&step=payment`
      );
      return;
    }

    // Fallback: If no onNavigate is wired, submit as conversational utterance
    const utterance = `Book ${template.amenityName} on ${effectiveDate} at ${effectiveSlot} for ${headcount} ${
      headcount === 1 ? 'person' : 'people'
    }${notesPhrase}`;
    onSubmitBooking?.(utterance);
  };

  const rate = template.ratePerHour !== undefined ? template.ratePerHour : 0;
  const priceDisplay = template.pricingDisplay || (rate === 0 ? 'Free' : `₹${rate}/hourly`);

  return (
    <View
      testID="ai-amenity-booking-template-card"
      className="mt-2 bg-card border border-primary/30 rounded-2xl p-3.5 sm:p-4 gap-3.5 shadow-sm w-full"
    >
      {/* 1. Header with Facility Info */}
      <View className="flex-row items-center justify-between border-b border-border/60 pb-3">
        <View className="flex-1 pe-2">
          <Text className="text-base font-bold text-foreground">
            {template.amenityName}
          </Text>
          <View className="flex-row items-center gap-1.5 mt-1 flex-wrap">
            {template.archetype && (
              <StatusBadge
                label={template.archetype.replace(/_/g, ' ')}
                variant="neutral"
                size="sm"
              />
            )}
            <Text className="text-[11px] text-muted-foreground">
              {template.operatingHours || '06:00 - 22:00'} • Max {maxCapacity} users
            </Text>
          </View>
        </View>
        <View className="items-end shrink-0">
          <Text className="text-[10px] text-muted-foreground uppercase font-semibold">Rate</Text>
          <Text className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
            {priceDisplay}
          </Text>
        </View>
      </View>

      {/* 2. Date Selection (Presets + Active Display) */}
      <View className="gap-2">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-1.5">
            <Calendar size={13} className="text-primary" />
            <Text className="text-xs font-semibold text-foreground uppercase tracking-wider">
              1. Date Selection
            </Text>
          </View>
          <Text className="text-xs font-medium text-primary">
            {customDate || selectedDate}
          </Text>
        </View>

        {/* Date Presets */}
        <View className="flex-row flex-wrap gap-1.5">
          {datePresets.map((preset) => {
            const isSelected = selectedDate === preset;
            return (
              <Pressable
                key={preset}
                disabled={disabled}
                onPress={() => handleDatePresetPress(preset)}
                className={`px-3 py-1.5 rounded-lg border min-h-[32px] justify-center ${
                  isSelected
                    ? 'bg-primary/15 border-primary text-primary'
                    : 'bg-secondary/70 border-border/60 text-foreground'
                }`}
              >
                <Text
                  className={`text-xs ${
                    isSelected ? 'font-bold text-primary' : 'font-medium text-foreground'
                  }`}
                >
                  {preset}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* 3. Bookable Time Slots (Only Open Slots Shown, Full Slots Hidden) */}
      <View className="gap-2 border-t border-border/40 pt-3">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-1.5">
            <Clock size={13} className="text-primary" />
            <Text className="text-xs font-semibold text-foreground uppercase tracking-wider">
              2. Open Time Slots
            </Text>
          </View>
          <Text className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
            ● Full Slots Hidden
          </Text>
        </View>

        {availableSlots.length === 0 ? (
          <View className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-2.5">
            <Text className="text-xs text-amber-600 dark:text-amber-400">
              All slots for this facility on {selectedDate} are currently booked out. Please pick another date.
            </Text>
          </View>
        ) : (
          <View className="gap-1.5 w-full">
            {availableSlots.map((slot) => {
              const isSelected = selectedSlot === slot.startTime;
              return (
                <Pressable
                  key={slot.id || slot.startTime}
                  disabled={disabled}
                  onPress={() => handleSlotPress(slot)}
                  className={`w-full px-3 py-2.5 rounded-xl border flex-row items-center justify-between ${
                    isSelected
                      ? 'bg-primary/15 border-primary shadow-2xs'
                      : 'bg-secondary/70 border-border/60'
                  }`}
                >
                  <Text
                    className={`text-xs ${
                      isSelected ? 'font-bold text-primary' : 'font-medium text-foreground'
                    }`}
                  >
                    {slot.label || `${slot.startTime} - ${slot.endTime}`}
                  </Text>
                  <View className="bg-emerald-500/15 border border-emerald-500/20 px-2 py-0.5 rounded-md">
                    <Text className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                      {slot.badge || `${slot.remainingCapacity} spots left`}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      {/* 4. Headcount & Maximum Users Per Slot */}
      <View className="gap-2 border-t border-border/40 pt-3">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-1.5">
            <Users size={13} className="text-primary" />
            <Text className="text-xs font-semibold text-foreground uppercase tracking-wider">
              3. Participants (Max {maxCapacity})
            </Text>
          </View>
          <Text className="text-xs font-medium text-primary">
            {headcount} {headcount === 1 ? 'Player' : 'Players'}
          </Text>
        </View>

        <View className="flex-row items-center gap-1.5 flex-wrap">
          {headcountPresets.map((cnt) => {
            const isSelected = headcount === cnt;
            const isExceeded = cnt > remainingForSlot;
            return (
              <Pressable
                key={cnt}
                disabled={disabled || isExceeded}
                onPress={() => handleHeadcountPresetPress(cnt)}
                className={`px-3 py-1.5 rounded-lg border min-h-[32px] justify-center ${
                  isSelected
                    ? 'bg-primary/15 border-primary'
                    : isExceeded
                    ? 'opacity-40 bg-secondary/30 border-border/40'
                    : 'bg-secondary/70 border-border/60'
                }`}
              >
                <Text
                  className={`text-xs ${
                    isSelected ? 'font-bold text-primary' : 'font-medium text-foreground'
                  }`}
                >
                  {cnt === 1 ? '1 Solo' : `${cnt} Players`}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {isOverSlotCapacity && (
          <View className="flex-row items-center gap-1 bg-amber-500/10 p-2 rounded-lg border border-amber-500/20">
            <AlertCircle size={13} className="text-amber-500" />
            <Text className="text-[11px] text-amber-600 dark:text-amber-400">
              Only {remainingForSlot} spot(s) remain for this slot. Please choose {remainingForSlot} or fewer.
            </Text>
          </View>
        )}
      </View>

      {/* 5. Custom Edit & Fill Details (Directly accessible on mobile) */}
      <View className="gap-2 border-t border-border/40 pt-3">
        <Pressable
          disabled={disabled}
          onPress={() => setIsCustomEditExpanded(!isCustomEditExpanded)}
          className="flex-row items-center justify-between py-1 active:opacity-75"
          accessibilityRole="button"
          accessibilityLabel="Toggle custom edit inputs"
        >
          <View className="flex-row items-center gap-1.5">
            <Pencil size={13} className="text-primary" />
            <Text className="text-xs font-semibold text-foreground uppercase tracking-wider">
              4. Custom Details & Notes
            </Text>
          </View>
          <View className="flex-row items-center gap-1">
            <Text className="text-[11px] font-semibold text-primary">
              {isCustomEditExpanded ? 'Collapse' : 'Fill Custom'}
            </Text>
            {isCustomEditExpanded ? (
              <ChevronUp size={13} className="text-primary" />
            ) : (
              <ChevronDown size={13} className="text-primary" />
            )}
          </View>
        </Pressable>

        {isCustomEditExpanded && (
          <View className="bg-secondary/30 p-3 rounded-xl border border-border/60 gap-3 mt-1">
            {/* Custom Date Input */}
            <View className="gap-1">
              <View className="flex-row items-center gap-1">
                <Calendar size={11} className="text-muted-foreground" />
                <Text className="text-[10px] font-semibold text-muted-foreground uppercase">
                  Custom Date (YYYY-MM-DD):
                </Text>
              </View>
              <RNTextInput
                editable={!disabled}
                value={customDate}
                onChangeText={(txt) => {
                  setCustomDate(txt);
                  if (txt.trim()) setSelectedDate(txt.trim());
                }}
                placeholder="YYYY-MM-DD (e.g. 2026-11-15)"
                placeholderTextColor="#94a3b8"
                className="bg-card border border-border/80 rounded-lg px-3 py-2 text-xs text-foreground min-h-[38px]"
              />
            </View>

            {/* Custom Start Time */}
            <View className="gap-1">
              <View className="flex-row items-center gap-1">
                <Clock size={11} className="text-muted-foreground" />
                <Text className="text-[10px] font-semibold text-muted-foreground uppercase">
                  Custom Start Time:
                </Text>
              </View>
              <RNTextInput
                editable={!disabled}
                value={customTime}
                onChangeText={(txt) => {
                  setCustomTime(txt);
                  if (txt.trim()) setSelectedSlot(txt.trim());
                }}
                placeholder="HH:mm (e.g. 18:30)"
                placeholderTextColor="#94a3b8"
                className="bg-card border border-border/80 rounded-lg px-3 py-2 text-xs text-foreground min-h-[38px]"
              />
            </View>

            {/* Custom Headcount with Touch Stepper */}
            <View className="gap-1">
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-1">
                  <Users size={11} className="text-muted-foreground" />
                  <Text className="text-[10px] font-semibold text-muted-foreground uppercase">
                    Custom Headcount:
                  </Text>
                </View>
                <Text className="text-[11px] font-bold text-primary">
                  {headcount} / {remainingForSlot} spots
                </Text>
              </View>
              <View className="flex-row items-center gap-2">
                <Pressable
                  disabled={disabled || headcount <= 1}
                  onPress={decrementHeadcount}
                  className={`w-10 h-10 rounded-lg border items-center justify-center ${
                    headcount <= 1 ? 'opacity-40 bg-secondary/40 border-border/40' : 'bg-card border-border active:bg-secondary'
                  }`}
                  accessibilityRole="button"
                  accessibilityLabel="Decrease headcount"
                >
                  <Minus size={14} className="text-foreground" />
                </Pressable>

                <View className="flex-1 bg-card border border-border/80 rounded-lg h-10 items-center justify-center">
                  <Text className="text-sm font-bold text-foreground">
                    {headcount} {headcount === 1 ? 'person' : 'people'}
                  </Text>
                </View>

                <Pressable
                  disabled={disabled || headcount >= remainingForSlot || headcount >= maxCapacity}
                  onPress={incrementHeadcount}
                  className={`w-10 h-10 rounded-lg border items-center justify-center ${
                    headcount >= remainingForSlot || headcount >= maxCapacity
                      ? 'opacity-40 bg-secondary/40 border-border/40'
                      : 'bg-card border-border active:bg-secondary'
                  }`}
                  accessibilityRole="button"
                  accessibilityLabel="Increase headcount"
                >
                  <Plus size={14} className="text-foreground" />
                </Pressable>
              </View>
            </View>

            {/* Custom Notes Input */}
            <View className="gap-1">
              <View className="flex-row items-center gap-1">
                <FileText size={11} className="text-muted-foreground" />
                <Text className="text-[10px] font-semibold text-muted-foreground uppercase">
                  Booking Purpose / Special Request:
                </Text>
              </View>
              <RNTextInput
                editable={!disabled}
                value={customNotes}
                onChangeText={setCustomNotes}
                placeholder="e.g. Practice match, please keep lights on"
                placeholderTextColor="#94a3b8"
                className="bg-card border border-border/80 rounded-lg px-3 py-2 text-xs text-foreground min-h-[38px]"
              />
            </View>
          </View>
        )}
      </View>

      {/* 6. Pricing & Final Pay Page Notice (NO In-Chat Payment Options) */}
      <View className="border-t border-border/40 pt-3 gap-1">
        <View className="flex-row items-center justify-between">
          <Text className="text-xs text-muted-foreground">Estimated Fee:</Text>
          <Text className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
            {priceDisplay}
          </Text>
        </View>
        <View className="bg-primary/10 border border-primary/20 rounded-lg p-2.5 mt-1">
          <Text className="text-[11px] text-foreground leading-relaxed">
            💳 Payment method (<Text className="font-semibold text-primary">Digital Wallet</Text> or <Text className="font-semibold text-primary">Pay Online</Text>) will be chosen on the final payment page.
          </Text>
        </View>
      </View>

      {/* 7. Action Button: Confirm & Proceed to Payment Page */}
      <View className="pt-1">
        <Pressable
          disabled={disabled || isOverSlotCapacity || availableSlots.length === 0}
          onPress={handleSubmit}
          className={`h-12 px-4 rounded-xl flex-row items-center justify-center gap-2 ${
            disabled || isOverSlotCapacity || availableSlots.length === 0
              ? 'bg-muted opacity-50'
              : 'bg-primary active:bg-primary/90'
          }`}
          accessibilityRole="button"
          accessibilityLabel="Confirm and proceed to payment page"
        >
          <CheckCircle2 size={16} color="white" />
          <Text className="text-sm font-bold text-primary-foreground">
            Confirm & Proceed to Payment
          </Text>
          <ChevronRight size={15} color="white" />
        </Pressable>
      </View>
    </View>
  );
};

export default AIAmenityBookingTemplateCard;
