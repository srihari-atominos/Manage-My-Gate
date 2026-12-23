import React, { useState } from 'react';
import { View, Pressable, TextInput as RNTextInput } from 'react-native';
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
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';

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
  requestedTime?: string;
  requestedHeadcount?: number;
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
  const { colors } = useTheme();
  const datePresets = template.datePresets || ['Today', 'Tomorrow', 'This Saturday', 'This Sunday'];
  const availableSlots = template.availableSlots || [];
  const maxCapacity = template.maxUsersPerSlot || template.capacity || 4;
  const headcountPresets = template.headcountPresets || [1, 2, Math.min(4, maxCapacity)];

  const initialDateStr = template.date || new Date(Date.now() + 86400000).toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState<string>(initialDateStr);
  const [customDate, setCustomDate] = useState<string>(initialDateStr);
  // Start from the time and people the resident asked for, when that slot is open.
  const askedSlot = availableSlots.find((s) => s.startTime === template.requestedTime);
  const initialSlot = askedSlot?.startTime ?? (availableSlots.length > 0 ? availableSlots[0].startTime : '07:00');
  const [selectedSlot, setSelectedSlot] = useState<string>(initialSlot);
  const [customTime, setCustomTime] = useState<string>(initialSlot);
  const [headcount, setHeadcount] = useState<number>(
    Math.max(1, Math.min(template.requestedHeadcount || 1, askedSlot?.remainingCapacity ?? maxCapacity, maxCapacity))
  );
  const [customNotes, setCustomNotes] = useState<string>('');
  // The presets cover most bookings; the typed fields open only when asked for.
  const [isCustomEditExpanded, setIsCustomEditExpanded] = useState<boolean>(false);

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

  const chipBase = 'min-h-[2.25rem] justify-center rounded-full border px-4';
  const chipIdle = 'bg-card border-border active:bg-muted';
  const chipSelected = 'bg-primary border-primary';
  const sectionLabel = 'text-2xs font-bold uppercase tracking-wider text-foreground';
  const fieldCaption = 'text-2xs font-semibold uppercase text-muted-foreground';
  const inputClass = 'min-h-touch rounded-xl border border-input bg-card px-3 py-2 text-sm text-foreground';

  return (
    <View
      testID="ai-amenity-booking-template-card"
      className="mt-2 w-full gap-4 rounded-2xl border border-border/60 bg-card p-4 shadow-xs"
    >
      {/* 1. Header with Facility Info */}
      <View className="flex-row items-start gap-3">
        <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
          <Icon as={Calendar} size={20} className="text-primary" />
        </View>
        <View className="min-w-0 flex-1">
          <Text skipTranslate className="text-base font-bold tracking-tight text-foreground" numberOfLines={2}>
            {template.amenityName}
          </Text>
          <View className="mt-1 flex-row flex-wrap items-center gap-2">
            {template.archetype && (
              <StatusBadge
                label={template.archetype.replace(/_/g, ' ')}
                variant="neutral"
                size="sm"
              />
            )}
            <Text skipTranslate className="text-2xs font-medium text-muted-foreground">
              {template.operatingHours || '06:00 - 22:00'} • Max {maxCapacity} users
            </Text>
          </View>
        </View>
        <View className="shrink-0 items-end">
          <Text skipTranslate className="text-micro font-bold uppercase tracking-widest text-muted-foreground">Rate</Text>
          <Text skipTranslate className="text-sm font-bold text-success">
            {priceDisplay}
          </Text>
        </View>
      </View>

      <View className="h-px bg-border" />

      {/* 2. Date Selection (Presets + Active Display) */}
      <View className="gap-3">
        <View className="flex-row items-center justify-between gap-2">
          <View className="min-w-0 flex-1 flex-row items-center gap-2">
            <Icon as={Calendar} size={16} className="text-primary" />
            <Text skipTranslate className={sectionLabel} numberOfLines={1}>
              1. Date Selection
            </Text>
          </View>
          <Text skipTranslate className="text-xs font-semibold text-primary-ink">
            {customDate || selectedDate}
          </Text>
        </View>

        {/* Date Presets */}
        <View className="flex-row flex-wrap gap-2">
          {datePresets.map((preset) => {
            const isSelected = selectedDate === preset;
            return (
              <Pressable
                key={preset}
                disabled={disabled}
                onPress={() => handleDatePresetPress(preset)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected, disabled }}
                className={`${chipBase} ${isSelected ? chipSelected : chipIdle} min-h-[2.75rem] justify-center active:opacity-70`}
              >
                <Text skipTranslate
                  className={`text-xs font-semibold ${isSelected ? 'text-primary-foreground' : 'text-foreground'}`}
                >
                  {preset}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View className="h-px bg-border" />

      {/* 3. Bookable Time Slots (Only Open Slots Shown, Full Slots Hidden) */}
      <View className="gap-3">
        <View className="flex-row items-center justify-between gap-2">
          <View className="min-w-0 flex-1 flex-row items-center gap-2">
            <Icon as={Clock} size={16} className="text-primary" />
            <Text skipTranslate className={sectionLabel} numberOfLines={1}>
              2. Open Time Slots
            </Text>
          </View>
          <Text skipTranslate className="text-2xs font-medium text-success">
            ● Full Slots Hidden
          </Text>
        </View>

        {availableSlots.length === 0 ? (
          <View className="rounded-xl border border-warning/20 bg-warning-soft p-3">
            <Text skipTranslate className="text-xs font-medium text-foreground">
              All slots for this facility on {selectedDate} are currently booked out. Please pick another date.
            </Text>
          </View>
        ) : (
          <View className="w-full gap-2">
            {availableSlots.map((slot) => {
              const isSelected = selectedSlot === slot.startTime;
              return (
                <Pressable
                  key={slot.id || slot.startTime}
                  disabled={disabled}
                  onPress={() => handleSlotPress(slot)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected, disabled }}
                  className={`min-h-touch w-full flex-row items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                    isSelected ? chipSelected : chipIdle
                  } active:opacity-70`}
                >
                  <Text skipTranslate
                    className={`min-w-0 flex-1 text-xs font-semibold ${
                      isSelected ? 'text-primary-foreground' : 'text-foreground'
                    }`}
                    numberOfLines={1}
                  >
                    {slot.label || `${slot.startTime} - ${slot.endTime}`}
                  </Text>
                  <View className="shrink-0 rounded-md bg-success-soft px-2 py-0.5">
                    <Text skipTranslate className="text-2xs font-semibold text-success">
                      {slot.badge || `${slot.remainingCapacity} spots left`}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      <View className="h-px bg-border" />

      {/* 4. Headcount & Maximum Users Per Slot */}
      <View className="gap-3">
        <View className="flex-row items-center justify-between gap-2">
          <View className="min-w-0 flex-1 flex-row items-center gap-2">
            <Icon as={Users} size={16} className="text-primary" />
            <Text skipTranslate className={sectionLabel} numberOfLines={1}>
              3. Participants (Max {maxCapacity})
            </Text>
          </View>
          <Text skipTranslate className="text-xs font-semibold text-primary-ink">
            {headcount} {headcount === 1 ? 'Player' : 'Players'}
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2">
          {headcountPresets.map((cnt) => {
            const isSelected = headcount === cnt;
            const isExceeded = cnt > remainingForSlot;
            return (
              <Pressable
                key={cnt}
                disabled={disabled || isExceeded}
                onPress={() => handleHeadcountPresetPress(cnt)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected, disabled: disabled || isExceeded }}
                className={`${chipBase} ${
                  isSelected ? chipSelected : isExceeded ? 'opacity-40 bg-muted border-border' : chipIdle
                } min-h-[2.75rem] justify-center active:opacity-70`}
              >
                <Text skipTranslate
                  className={`text-xs font-semibold ${isSelected ? 'text-primary-foreground' : 'text-foreground'}`}
                >
                  {cnt === 1 ? '1 Solo' : `${cnt} Players`}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {isOverSlotCapacity && (
          <View className="flex-row items-center gap-2 rounded-xl border border-warning/20 bg-warning-soft p-3">
            <Icon as={AlertCircle} size={16} className="text-warning" />
            <Text skipTranslate className="flex-1 text-2xs font-medium text-foreground">
              Only {remainingForSlot} spot(s) remain for this slot. Please choose {remainingForSlot} or fewer.
            </Text>
          </View>
        )}
      </View>

      <View className="h-px bg-border" />

      {/* 5. Custom Edit & Fill Details (Directly accessible on mobile) */}
      <View className="gap-2">
        <Pressable
          disabled={disabled}
          onPress={() => setIsCustomEditExpanded(!isCustomEditExpanded)}
          className="min-h-touch flex-row items-center justify-between gap-2 active:opacity-75"
          accessibilityRole="button"
          accessibilityLabel="Toggle custom edit inputs"
        >
          <View className="min-w-0 flex-1 flex-row items-center gap-2">
            <Icon as={Pencil} size={16} className="text-primary" />
            <Text skipTranslate className={sectionLabel} numberOfLines={1}>
              4. Custom Details & Notes
            </Text>
          </View>
          <View className="shrink-0 flex-row items-center gap-1">
            <Text skipTranslate className="text-2xs font-semibold text-primary-ink">
              {isCustomEditExpanded ? 'Collapse' : 'Fill Custom'}
            </Text>
            <Icon as={isCustomEditExpanded ? ChevronUp : ChevronDown} size={16} className="text-primary" />
          </View>
        </Pressable>

        {isCustomEditExpanded && (
          <View className="gap-3 rounded-xl bg-muted p-3">
            {/* Custom Date Input */}
            <View className="gap-2">
              <View className="flex-row items-center gap-2">
                <Icon as={Calendar} size={14} className="text-muted-foreground" />
                <Text skipTranslate className={fieldCaption}>
                  Custom Date (YYYY-MM-DD):
                </Text>
              </View>
              <RNTextInput
                accessibilityLabel={"Custom Date (YYYY-MM-DD)"}
                editable={!disabled}
                value={customDate}
                onChangeText={(txt) => {
                  setCustomDate(txt);
                  if (txt.trim()) setSelectedDate(txt.trim());
                }}
                placeholder="YYYY-MM-DD (e.g. 2026-11-15)"
                placeholderTextColor={colors.subtle}
                className={inputClass}
              />
            </View>

            {/* Custom Start Time */}
            <View className="gap-2">
              <View className="flex-row items-center gap-2">
                <Icon as={Clock} size={14} className="text-muted-foreground" />
                <Text skipTranslate className={fieldCaption}>
                  Custom Start Time:
                </Text>
              </View>
              <RNTextInput
                accessibilityLabel={"Custom Start Time"}
                editable={!disabled}
                value={customTime}
                onChangeText={(txt) => {
                  setCustomTime(txt);
                  if (txt.trim()) setSelectedSlot(txt.trim());
                }}
                placeholder="HH:mm (e.g. 18:30)"
                placeholderTextColor={colors.subtle}
                className={inputClass}
              />
            </View>

            {/* Custom Headcount with Touch Stepper */}
            <View className="gap-2">
              <View className="flex-row items-center justify-between gap-2">
                <View className="min-w-0 flex-1 flex-row items-center gap-2">
                  <Icon as={Users} size={14} className="text-muted-foreground" />
                  <Text skipTranslate className={fieldCaption} numberOfLines={1}>
                    Custom Headcount:
                  </Text>
                </View>
                <Text skipTranslate className="text-2xs font-bold text-primary-ink">
                  {headcount} / {remainingForSlot} spots
                </Text>
              </View>
              <View className="flex-row items-center gap-2">
                <Pressable
                  disabled={disabled || headcount <= 1}
                  onPress={decrementHeadcount}
                  className={`h-touch w-touch items-center justify-center rounded-xl border ${
                    headcount <= 1 ? 'opacity-40 bg-muted border-border' : 'bg-card border-input active:bg-muted'
                  }`}
                  accessibilityRole="button"
                  accessibilityLabel="Decrease headcount"
                >
                  <Icon as={Minus} size={16} className="text-foreground" />
                </Pressable>

                <View className="h-touch flex-1 items-center justify-center rounded-xl border border-input bg-card">
                  <Text skipTranslate className="text-sm font-bold text-foreground">
                    {headcount} {headcount === 1 ? 'person' : 'people'}
                  </Text>
                </View>

                <Pressable
                  disabled={disabled || headcount >= remainingForSlot || headcount >= maxCapacity}
                  onPress={incrementHeadcount}
                  className={`h-touch w-touch items-center justify-center rounded-xl border ${
                    headcount >= remainingForSlot || headcount >= maxCapacity
                      ? 'opacity-40 bg-muted border-border'
                      : 'bg-card border-input active:bg-muted'
                  }`}
                  accessibilityRole="button"
                  accessibilityLabel="Increase headcount"
                >
                  <Icon as={Plus} size={16} className="text-foreground" />
                </Pressable>
              </View>
            </View>

            {/* Custom Notes Input */}
            <View className="gap-2">
              <View className="flex-row items-center gap-2">
                <Icon as={FileText} size={14} className="text-muted-foreground" />
                <Text skipTranslate className={`${fieldCaption} flex-1`}>
                  Booking Purpose / Special Request:
                </Text>
              </View>
              <RNTextInput
                accessibilityLabel={"Booking Purpose / Special Request"}
                editable={!disabled}
                value={customNotes}
                onChangeText={setCustomNotes}
                placeholder="e.g. Practice match, please keep lights on"
                placeholderTextColor={colors.subtle}
                className={inputClass}
              />
            </View>
          </View>
        )}
      </View>

      <View className="h-px bg-border" />

      {template.requestedTime && !askedSlot ? (
        <Text className="mb-2 text-xs font-semibold text-warning">
          {template.requestedTime} is not open. Please check the time selected above.
        </Text>
      ) : null}

      {/* 6. Pricing & Final Pay Page Notice (NO In-Chat Payment Options) */}
      <View className="gap-3">
        <View className="flex-row items-center justify-between">
          <Text skipTranslate className="text-xs font-medium text-muted-foreground">Estimated Fee:</Text>
          <Text skipTranslate className="text-sm font-bold text-success">
            {priceDisplay}
          </Text>
        </View>
        <View className="rounded-xl bg-secondary p-3">
          <Text skipTranslate className="text-2xs font-medium leading-relaxed text-secondary-foreground">
            💳 Payment method (<Text skipTranslate className="text-2xs font-semibold text-primary-ink">Digital Wallet</Text> or <Text skipTranslate className="text-2xs font-semibold text-primary-ink">Pay Online</Text>) will be chosen on the final payment page.
          </Text>
        </View>
      </View>

      {/* 7. Action Button: Confirm & Proceed to Payment Page */}
      <Button
        disabled={disabled || isOverSlotCapacity || availableSlots.length === 0}
        onPress={handleSubmit}
        leftIcon={CheckCircle2}
        rightIcon={ChevronRight}
        adjustsFontSizeToFit
        className="w-full"
        accessibilityLabel="Confirm and proceed to payment page"
      >
        Confirm & Proceed to Payment
      </Button>
    </View>
  );
};

export default AIAmenityBookingTemplateCard;
