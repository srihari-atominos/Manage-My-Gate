import React, { useState } from 'react';
import { View, TextInput as RNTextInput, Pressable } from 'react-native';
import {
  Users,
  Clock,
  Check,
  CheckCircle2,
  MapPin,
  ArrowUpRight,
  AlertCircle,
  PartyPopper,
  DoorOpen,
  Wrench,
  Image as ImageIcon,
  X,
} from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { useTheme } from '@/lib/theme';
import { AttachmentPicker, Attachment } from '@/components/ui/AttachmentPicker';
import { amenityManagementService, generateFacilityCode } from '@/src/features/amenities/services/amenityManagementService';
import { mapAmenityCreationPayloadStrategy } from '@/src/features/amenities/utils/mapAmenityCreationPayloadStrategy';

export interface AIAmenityCreationTemplateData {
  archetype: string;
  archetypeLabel: string;
  name: string;
  category: string;
  location: string;
  capacity: number;
  openTime: string;
  closeTime: string;
  slotDurationMinutes?: number;
  bufferTimeMinutes?: number;
  isPaid?: boolean;
  ratePerHour?: number;
  securityDeposit?: number;
  advanceBookingDays?: number;
  maxParticipantsPerBooking?: number;
  description?: string;
  route?: string;
  availableCategories?: string[];
  capacityPresets?: number[];
  slotPresets?: number[];
  bufferPresets?: number[];
  allowCustomCategory?: boolean;
  allowCustomCapacity?: boolean;
  allowCustomSlots?: boolean;
  allowCustomBuffer?: boolean;
  maxPhotos?: number;
}

export interface AIAmenityCreationTemplateCardProps {
  template: AIAmenityCreationTemplateData;
  disabled?: boolean;
  onNavigate?: (route: string) => void;
  onCreatedSuccess?: (result: any) => void;
  onCancel?: () => void;
}

export const AIAmenityCreationTemplateCard: React.FC<AIAmenityCreationTemplateCardProps> = ({
  template,
  disabled = false,
  onNavigate,
  onCreatedSuccess,
  onCancel,
}) => {
  const { colors } = useTheme();
  const categories = template.availableCategories || ['Pool & Spa', 'Gym & Fitness', 'Sports & Fitness', 'Club Lounge', 'General'];
  const capacityPresets = template.capacityPresets || [15, 25, 30, 50];
  const slotPresets = template.slotPresets || [30, 60, 90];
  const bufferPresets = template.bufferPresets || [0, 10, 15, 30];

  // Custom Category State
  const initialIsCustomCategory = Boolean(template.category && !categories.includes(template.category));
  const [isCustomCategory, setIsCustomCategory] = useState<boolean>(initialIsCustomCategory);
  const [customCategoryText, setCustomCategoryText] = useState<string>(initialIsCustomCategory ? template.category : '');
  const [category, setCategory] = useState<string>(initialIsCustomCategory ? 'Custom' : template.category || categories[0] || 'General');

  // Custom Capacity State
  const initialIsCustomCapacity = Boolean(template.capacity && !capacityPresets.includes(template.capacity));
  const [isCustomCapacity, setIsCustomCapacity] = useState<boolean>(initialIsCustomCapacity);
  const [customCapacityText, setCustomCapacityText] = useState<string>(String(template.capacity || 30));
  const [capacity, setCapacity] = useState<number>(template.capacity || 30);

  // Custom Slot State
  const initialIsCustomSlot = Boolean(template.slotDurationMinutes && !slotPresets.includes(template.slotDurationMinutes));
  const [isCustomSlot, setIsCustomSlot] = useState<boolean>(initialIsCustomSlot);
  const [customSlotText, setCustomSlotText] = useState<string>(String(template.slotDurationMinutes || 60));
  const [slotDuration, setSlotDuration] = useState<number>(template.slotDurationMinutes || 60);

  // Custom Buffer State
  const initialIsCustomBuffer = Boolean(template.bufferTimeMinutes && !bufferPresets.includes(template.bufferTimeMinutes));
  const [isCustomBuffer, setIsCustomBuffer] = useState<boolean>(initialIsCustomBuffer);
  const [customBufferText, setCustomBufferText] = useState<string>(String(template.bufferTimeMinutes || 15));
  const [bufferTime, setBufferTime] = useState<number>(template.bufferTimeMinutes || 15);

  // Form State
  const [name, setName] = useState<string>(template.name || 'Community Facility');
  const [location, setLocation] = useState<string>(template.location || 'Community Campus');
  const [openTime, setOpenTime] = useState<string>(template.openTime || '06:00');
  const [closeTime, setCloseTime] = useState<string>(template.closeTime || '21:00');
  const [isPaid, setIsPaid] = useState<boolean>(Boolean(template.isPaid));
  const [rate, setRate] = useState<string>(String(template.ratePerHour || (template.isPaid ? 200 : 0)));
  const [description, setDescription] = useState<string>(template.description || '');

  // Media / Photo Attachments (Max 5)
  const [attachments, setAttachments] = useState<Attachment[]>([]);

  // UI State
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<any | null>(null);

  const getArchetypeIcon = () => {
    switch (template.archetype) {
      case 'EXCLUSIVE_HOURLY':
        return <Icon as={Clock} size={20} className="text-primary" />;
      case 'EVENT_SPACE':
        return <Icon as={PartyPopper} size={20} className="text-primary" />;
      case 'ROOM_RESOURCE':
        return <Icon as={DoorOpen} size={20} className="text-primary" />;
      case 'INVENTORY_TOOLS':
        return <Icon as={Wrench} size={20} className="text-primary" />;
      case 'SHARED_CAPACITY':
      default:
        return <Icon as={Users} size={20} className="text-primary" />;
    }
  };

  const handleCreateFacility = async () => {
    if (disabled || isSubmitting) return;
    if (!name.trim()) {
      setErrorMessage('Please enter a facility name.');
      return;
    }

    const finalCategory = isCustomCategory ? customCategoryText.trim() || 'General' : category;
    const finalCapacity = isCustomCapacity ? Math.max(1, parseInt(customCapacityText, 10) || capacity) : capacity;
    const finalSlotDuration = isCustomSlot ? Math.max(15, parseInt(customSlotText, 10) || slotDuration) : slotDuration;
    const finalBufferTime = isCustomBuffer ? Math.max(0, parseInt(customBufferText, 10) || bufferTime) : bufferTime;
    const numRate = isPaid ? Math.max(0, parseFloat(rate) || 0) : 0;

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const generatedCode = generateFacilityCode(name.trim());
      const photoUrls = attachments.map((a) => a.uri || a.url).filter(Boolean);

      // Construct standard form state conforming to mapAmenityCreationPayloadStrategy
      const formState: any = {
        name: name.trim(),
        code: generatedCode,
        archetype: template.archetype as any,
        category: finalCategory,
        location: location.trim() || 'Community Campus',
        status: 'active',
        description: description.trim() || template.description || `${template.archetypeLabel} community facility`,
        openTime,
        closeTime,
        openDays: [0, 1, 2, 3, 4, 5, 6],
        maxCapacity: finalCapacity,
        maxHeadcountPerReservation: Math.min(4, finalCapacity),
        slotDurationMinutes: finalSlotDuration,
        bufferTimeMinutes: finalBufferTime,
        advanceBookingDays: template.advanceBookingDays || 7,
        advanceNoticeHours: 1,
        requiresApproval: template.archetype === 'EVENT_SPACE',
        isMultiResourceFacility: false,
        pricingType: isPaid ? 'HOURLY' : 'FREE',
        baseRate: numRate,
        securityDeposit: template.securityDeposit || 0,
        isCancellationAllowed: true,
        refundCutoffHours: 24,
        refundPercentage: 100,
        images: photoUrls,
      };

      const payload = mapAmenityCreationPayloadStrategy(formState);
      const res = await amenityManagementService.createFacility(payload);

      const createdFacility = res?.data || {
        name: formState.name,
        code: generatedCode,
        category: formState.category,
        capacity: formState.maxCapacity,
      };

      setCreatedResult(createdFacility);
      onCreatedSuccess?.(createdFacility);
    } catch (err: any) {
      console.error('Failed to create amenity via template card:', err);
      const msg = err?.response?.data?.message || err?.message || 'Failed to create amenity facility. Please check fields and try again.';
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // If successfully created, render the instant confirmation celebration card
  if (createdResult) {
    return (
      <View className="mt-3 gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
        <View className="flex-row items-center gap-3">
          <View className="h-11 w-11 items-center justify-center rounded-full bg-success-soft">
            <Icon as={CheckCircle2} size={22} className="text-success" />
          </View>
          <View className="min-w-0 flex-1">
            <Text className="text-sm font-bold text-foreground">
              Facility Created Successfully!
            </Text>
            <Text className="text-2xs font-medium text-muted-foreground">
              Active in Community Amenity Catalog
            </Text>
          </View>
          <View className="shrink-0 rounded-full bg-success-soft px-3 py-1">
            <Text className="text-2xs font-mono font-bold text-success">
              {createdResult.code || 'FACILITY-ACTIVE'}
            </Text>
          </View>
        </View>

        <View className="gap-2 rounded-xl bg-muted p-3">
          <Text className="text-sm font-bold text-foreground">{createdResult.name || name}</Text>
          <Text className="text-xs text-muted-foreground">
            {isCustomCategory ? customCategoryText || 'Custom' : category} • Capacity: {isCustomCapacity ? customCapacityText : capacity} members • {isPaid ? `₹${rate}/slot` : 'Free'}
          </Text>
          <Text className="text-2xs text-muted-foreground">
            Hours: {openTime} to {closeTime} • Slot: {isCustomSlot ? customSlotText : slotDuration}m (+{isCustomBuffer ? customBufferText : bufferTime}m buffer)
          </Text>
          {attachments.length > 0 && (
            <Text className="text-2xs font-semibold text-primary-ink">
              {attachments.length} photo{attachments.length > 1 ? 's' : ''} attached
            </Text>
          )}
        </View>

        {onNavigate && (
          <Button
            onPress={() => onNavigate('/(resident)/amenities/admin-master')}
            size="sm"
            rightIcon={ArrowUpRight}
            className="w-full"
            accessibilityLabel="View in Amenity Master"
          >
            View in Amenity Master
          </Button>
        )}
      </View>
    );
  }

  return (
    <View className="mt-3 gap-4 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
      {/* Card Header with Archetype Badge and Close Button */}
      <View className="flex-row items-start gap-3 border-b border-border pb-4">
        <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
          {getArchetypeIcon()}
        </View>
        <View className="min-w-0 flex-1 gap-0.5">
          <Text className="text-base font-bold tracking-tight text-foreground" numberOfLines={1}>
            Facility Creation Template
          </Text>
          <Text className="text-2xs font-medium text-muted-foreground">
            Modify specifications, enter custom details & attach photos
          </Text>
          <View className="mt-2 self-start rounded-full bg-secondary px-3 py-1">
            <Text className="text-2xs font-bold text-primary-ink" numberOfLines={1}>
              {template.archetypeLabel || 'Facility'}
            </Text>
          </View>
        </View>
        {Boolean(onCancel) && (
          <Pressable
            onPress={onCancel}
            hitSlop={8}
            className="h-8 w-8 items-center justify-center rounded-full bg-muted active:opacity-80"
            accessibilityRole="button"
            accessibilityLabel="Close template"
          >
            <Icon as={X} size={16} className="text-muted-foreground" />
          </Pressable>
        )}
      </View>

      {/* Field 1: Facility Name */}
      <View className="gap-2">
        <Text className="text-xs font-semibold text-foreground">Facility Name *</Text>
        <View className="flex-row items-center min-h-touch bg-card border border-input rounded-xl px-3">
          <RNTextInput
            accessibilityLabel={"Facility Name"}
            value={name}
            onChangeText={setName}
            editable={!disabled && !isSubmitting}
            placeholder="e.g. Community Swimming Pool"
            placeholderTextColor={colors.subtle}
            className="flex-1 text-sm text-foreground py-2"
            testID="amenity-name-input"
          />
        </View>
      </View>

      {/* Field 2: Category Chips with Custom Part */}
      <View className="gap-2">
        <View className="flex-row justify-between items-center">
          <Text className="text-xs font-semibold text-foreground">Category</Text>
          {isCustomCategory && (
            <Text className="text-2xs font-bold text-primary-ink">Custom Enabled</Text>
          )}
        </View>
        <View className="flex-row flex-wrap gap-2">
          {categories.map((cat) => {
            const isSelected = !isCustomCategory && category === cat;
            return (
              <Pressable
                accessibilityState={{ selected: !!isSelected }}
                key={cat}
                disabled={disabled || isSubmitting}
                onPress={() => {
                  setIsCustomCategory(false);
                  setCategory(cat);
                }}
                className={`min-h-[2.75rem] justify-center rounded-full border px-4 ${
                  isSelected
                    ? 'bg-primary border-primary'
                    : 'bg-card border-border active:bg-muted'
                }`}
                accessibilityRole="button"
                accessibilityLabel={`Category ${cat}`}
              >
                <Text
                  className={`text-xs font-semibold ${
                    isSelected ? 'text-primary-foreground' : 'text-foreground'
                  }`}
                >
                  {cat}
                </Text>
              </Pressable>
            );
          })}

          {/* Custom Category Chip */}
          <Pressable
            accessibilityState={{ selected: !!(isCustomCategory) }}
            disabled={disabled || isSubmitting}
            onPress={() => {
              setIsCustomCategory(true);
              setCategory('Custom');
            }}
            className={`min-h-[2.75rem] justify-center rounded-full border px-4 ${
              isCustomCategory
                ? 'bg-primary border-primary'
                : 'bg-card border-border active:bg-muted'
            }`}
            accessibilityRole="button"
            accessibilityLabel="Custom Category"
          >
            <Text
              className={`text-xs font-semibold ${
                isCustomCategory ? 'text-primary-foreground' : 'text-foreground'
              }`}
            >
              + Custom
            </Text>
          </Pressable>
        </View>

        {/* Custom Category Free-Text Input */}
        {isCustomCategory && (
          <View className="mt-1 flex-row items-center min-h-touch bg-card border border-primary rounded-xl px-3">
            <RNTextInput
              accessibilityLabel={"Custom category"}
              value={customCategoryText}
              onChangeText={setCustomCategoryText}
              editable={!disabled && !isSubmitting}
              placeholder="Enter custom category name (e.g. Squash Arena)..."
              placeholderTextColor={colors.subtle}
              className="flex-1 text-sm text-foreground py-2"
              testID="amenity-custom-category-input"
            />
          </View>
        )}
      </View>

      {/* Field 3: Location */}
      <View className="gap-2">
        <Text className="text-xs font-semibold text-foreground">Location</Text>
        <View className="flex-row items-center min-h-touch bg-card border border-input rounded-xl px-3 gap-2">
          <Icon as={MapPin} size={16} className="text-muted-foreground" />
          <RNTextInput
            accessibilityLabel={"Location"}
            value={location}
            onChangeText={setLocation}
            editable={!disabled && !isSubmitting}
            placeholder="e.g. Community Campus, Clubhouse Area"
            placeholderTextColor={colors.subtle}
            className="flex-1 text-sm text-foreground py-2"
            testID="amenity-location-input"
          />
        </View>
      </View>

      {/* Field 4: Capacity & Headcount with Presets and Custom Input */}
      <View className="gap-2">
        <View className="flex-row justify-between items-center">
          <Text className="text-xs font-semibold text-foreground">Headcount Capacity (Max)</Text>
          <Text className="text-2xs font-bold text-primary-ink">
            {isCustomCapacity ? customCapacityText || '0' : capacity} members
          </Text>
        </View>
        <View className="flex-row gap-2">
          {capacityPresets.map((cnt) => {
            const isSelected = !isCustomCapacity && capacity === cnt;
            return (
              <Pressable
                accessibilityState={{ selected: !!isSelected }}
                key={cnt}
                disabled={disabled || isSubmitting}
                onPress={() => {
                  setIsCustomCapacity(false);
                  setCapacity(cnt);
                }}
                className={`min-h-[2.75rem] flex-1 items-center justify-center rounded-full border px-1 ${
                  isSelected
                    ? 'bg-primary border-primary'
                    : 'bg-card border-border active:bg-muted'
                }`}
                accessibilityRole="button"
                accessibilityLabel={`Capacity ${cnt}`}
              >
                <Text
                  className={`text-xs font-semibold ${
                    isSelected ? 'text-primary-foreground' : 'text-foreground'
                  }`}
                >
                  {cnt}
                </Text>
              </Pressable>
            );
          })}

          {/* Custom Capacity Chip */}
          <Pressable
            accessibilityState={{ selected: !!(isCustomCapacity) }}
            disabled={disabled || isSubmitting}
            onPress={() => setIsCustomCapacity(true)}
            className={`min-h-[2.75rem] flex-1 items-center justify-center rounded-full border px-1 ${
              isCustomCapacity
                ? 'bg-primary border-primary'
                : 'bg-card border-border active:bg-muted'
            }`}
            accessibilityRole="button"
            accessibilityLabel="Custom Capacity"
          >
            <Text
              className={`text-xs font-semibold ${
                isCustomCapacity ? 'text-primary-foreground' : 'text-foreground'
              }`}
            >
              Custom
            </Text>
          </Pressable>
        </View>

        {isCustomCapacity && (
          <View className="mt-1 flex-row items-center min-h-touch bg-card border border-primary rounded-xl px-3">
            <RNTextInput
              accessibilityLabel={"Custom capacity"}
              value={customCapacityText}
              onChangeText={(val) => {
                setCustomCapacityText(val);
                const num = parseInt(val, 10);
                if (!isNaN(num)) setCapacity(num);
              }}
              keyboardType="numeric"
              editable={!disabled && !isSubmitting}
              placeholder="Enter custom max headcount capacity..."
              placeholderTextColor={colors.subtle}
              className="flex-1 text-sm text-foreground py-2"
              testID="amenity-custom-capacity-input"
            />
          </View>
        )}
      </View>

      {/* Field 5: Operating Hours & Slot Duration */}
      <View className="gap-4">
        <View className="gap-2">
          <Text className="text-xs font-semibold text-foreground">Operating Hours</Text>
          <View className="flex-row items-center min-h-touch bg-card border border-input rounded-xl px-3 gap-2">
            <Icon as={Clock} size={16} className="text-muted-foreground" />
            <RNTextInput
              accessibilityLabel={"Opening time"}
              value={openTime}
              onChangeText={setOpenTime}
              placeholder="06:00"
              placeholderTextColor={colors.subtle}
              className="w-14 text-sm text-foreground text-center py-2"
            />
            <Text className="text-sm font-medium text-muted-foreground">-</Text>
            <RNTextInput
              accessibilityLabel={"Close time"}
              value={closeTime}
              onChangeText={setCloseTime}
              placeholder="21:00"
              placeholderTextColor={colors.subtle}
              className="w-14 text-sm text-foreground text-center py-2"
            />
          </View>
        </View>

        <View className="gap-2">
          <View className="flex-row justify-between items-center">
            <Text className="text-xs font-semibold text-foreground">Slot Duration</Text>
            <Text className="text-2xs font-bold text-primary-ink">
              {isCustomSlot ? `${customSlotText}m` : `${slotDuration}m`}
            </Text>
          </View>
          <View className="flex-row gap-2">
            {slotPresets.map((dur) => (
              <Pressable
                accessibilityState={{ selected: !isCustomSlot && slotDuration === dur }}
                accessibilityRole="button"
                key={dur}
                onPress={() => {
                  setIsCustomSlot(false);
                  setSlotDuration(dur);
                }}
                className={`min-h-[2.75rem] flex-1 items-center justify-center rounded-full border px-1 ${
                  !isCustomSlot && slotDuration === dur ? 'bg-primary border-primary' : 'bg-card border-border active:bg-muted'
                }`}
              >
                <Text
                  className={`text-xs font-semibold ${
                    !isCustomSlot && slotDuration === dur ? 'text-primary-foreground' : 'text-foreground'
                  }`}
                >
                  {dur}m
                </Text>
              </Pressable>
            ))}

            <Pressable
              accessibilityState={{ selected: !!(isCustomSlot) }}
              accessibilityRole="button"
              onPress={() => setIsCustomSlot(true)}
              className={`min-h-[2.75rem] flex-1 items-center justify-center rounded-full border px-1 ${
                isCustomSlot ? 'bg-primary border-primary' : 'bg-card border-border active:bg-muted'
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  isCustomSlot ? 'text-primary-foreground' : 'text-foreground'
                }`}
              >
                Custom
              </Text>
            </Pressable>
          </View>
          {isCustomSlot && (
            <View className="mt-1 flex-row items-center min-h-touch bg-card border border-primary rounded-xl px-3">
              <RNTextInput
                accessibilityLabel={"Custom slot length in minutes"}
                value={customSlotText}
                onChangeText={(v) => {
                  setCustomSlotText(v);
                  const n = parseInt(v, 10);
                  if (!isNaN(n)) setSlotDuration(n);
                }}
                keyboardType="numeric"
                placeholder="Minutes (e.g. 45)"
                placeholderTextColor={colors.subtle}
                className="flex-1 text-sm text-foreground py-2"
              />
            </View>
          )}
        </View>
      </View>

      {/* Field 6: Turnaround Buffer Presets & Custom */}
      <View className="gap-2">
        <View className="flex-row justify-between items-center">
          <Text className="text-xs font-semibold text-foreground">Turnaround Buffer</Text>
          <Text className="text-2xs font-bold text-primary-ink">
            +{isCustomBuffer ? `${customBufferText}m` : `${bufferTime}m`} buffer
          </Text>
        </View>
        <View className="flex-row gap-2">
          {bufferPresets.map((buf) => {
            const isSelected = !isCustomBuffer && bufferTime === buf;
            return (
              <Pressable
                accessibilityState={{ selected: !!isSelected }}
                accessibilityRole="button"
                key={buf}
                disabled={disabled || isSubmitting}
                onPress={() => {
                  setIsCustomBuffer(false);
                  setBufferTime(buf);
                }}
                className={`min-h-[2.75rem] flex-1 items-center justify-center rounded-full border px-1 ${
                  isSelected
                    ? 'bg-primary border-primary'
                    : 'bg-card border-border active:bg-muted'
                }`}
              >
                <Text
                  className={`text-xs font-semibold ${
                    isSelected ? 'text-primary-foreground' : 'text-foreground'
                  }`}
                >
                  {buf === 0 ? 'None' : `${buf}m`}
                </Text>
              </Pressable>
            );
          })}
          <Pressable
            accessibilityState={{ selected: !!(isCustomBuffer) }}
            accessibilityRole="button"
            disabled={disabled || isSubmitting}
            onPress={() => setIsCustomBuffer(true)}
            className={`min-h-[2.75rem] flex-1 items-center justify-center rounded-full border px-1 ${
              isCustomBuffer ? 'bg-primary border-primary' : 'bg-card border-border active:bg-muted'
            }`}
          >
            <Text
              className={`text-xs font-semibold ${
                isCustomBuffer ? 'text-primary-foreground' : 'text-foreground'
              }`}
            >
              Custom
            </Text>
          </Pressable>
        </View>
        {isCustomBuffer && (
          <View className="mt-1 flex-row items-center min-h-touch bg-card border border-primary rounded-xl px-3">
            <RNTextInput
              accessibilityLabel={"Custom buffer in minutes"}
              value={customBufferText}
              onChangeText={(v) => {
                setCustomBufferText(v);
                const n = parseInt(v, 10);
                if (!isNaN(n)) setBufferTime(n);
              }}
              keyboardType="numeric"
              placeholder="Buffer minutes (e.g. 20)"
              placeholderTextColor={colors.subtle}
              className="flex-1 text-sm text-foreground py-2"
            />
          </View>
        )}
      </View>

      {/* Field 7: Pricing Mode */}
      <View className="gap-2 border-t border-border pt-4">
        <View className="flex-row justify-between items-center">
          <Text className="text-xs font-semibold text-foreground">Pricing Policy</Text>
          <View className="flex-row gap-2">
            <Pressable
              accessibilityState={{ selected: !isPaid }}
              accessibilityRole="button"
              disabled={disabled || isSubmitting}
              onPress={() => setIsPaid(false)}
              className={`min-h-[2.75rem] justify-center rounded-full border px-4 ${
                !isPaid ? 'bg-primary border-primary' : 'bg-card border-border active:bg-muted'
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  !isPaid ? 'text-primary-foreground' : 'text-foreground'
                }`}
              >
                Free
              </Text>
            </Pressable>
            <Pressable
              accessibilityState={{ selected: !!(isPaid) }}
              accessibilityRole="button"
              disabled={disabled || isSubmitting}
              onPress={() => setIsPaid(true)}
              className={`min-h-[2.75rem] justify-center rounded-full border px-4 ${
                isPaid ? 'bg-primary border-primary' : 'bg-card border-border active:bg-muted'
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  isPaid ? 'text-primary-foreground' : 'text-foreground'
                }`}
              >
                Paid
              </Text>
            </Pressable>
          </View>
        </View>

        {isPaid && (
          <View className="flex-row items-center min-h-touch bg-card border border-input rounded-xl px-3 gap-2">
            <Text className="text-sm font-bold text-foreground">₹</Text>
            <RNTextInput
              accessibilityLabel={"Fee per slot (e.g. 200)"}
              value={rate}
              onChangeText={setRate}
              keyboardType="numeric"
              placeholder="Fee per slot (e.g. 200)"
              placeholderTextColor={colors.subtle}
              className="flex-1 text-sm text-foreground py-2"
            />
            <Text className="text-2xs font-medium text-muted-foreground">per slot</Text>
          </View>
        )}
      </View>

      {/* Field 8: Description */}
      <View className="gap-2">
        <Text className="text-xs font-semibold text-foreground">Description / Notes</Text>
        <View className="min-h-touch bg-card border border-input rounded-xl px-3">
          <RNTextInput
            accessibilityLabel={"Description / Notes"}
            value={description}
            onChangeText={setDescription}
            editable={!disabled && !isSubmitting}
            multiline
            numberOfLines={2}
            placeholder="Add facility guidelines or description..."
            placeholderTextColor={colors.subtle}
            className="text-sm text-foreground min-h-[3.5rem] py-3"
          />
        </View>
      </View>

      {/* Field 9: Live Camera & Gallery Photo Attachments (Max 5) */}
      <View className="gap-2 border-t border-border pt-4">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <Icon as={ImageIcon} size={16} className="text-primary" />
            <Text className="text-xs font-semibold text-foreground">
              Facility Photos & Cover
            </Text>
          </View>
          <Text className="text-2xs font-semibold text-muted-foreground">
            {attachments.length} / 5 photos
          </Text>
        </View>

        <AttachmentPicker
          attachments={attachments}
          onAdd={(newFiles) => {
            setAttachments((prev) => [...prev, ...newFiles].slice(0, 5));
          }}
          onRemove={(idx) => {
            setAttachments((prev) => prev.filter((_, i) => i !== idx));
          }}
          maxFiles={5}
          accept="images"
        />
      </View>

      {/* Error Banner */}
      {errorMessage && (
        <View
          accessibilityRole="alert"
          className="flex-row items-center gap-3 rounded-xl border border-danger/20 bg-danger-soft p-3"
        >
          <Icon as={AlertCircle} size={16} className="shrink-0 text-danger" />
          <Text className="flex-1 text-xs font-medium leading-snug text-danger">
            {errorMessage}
          </Text>
        </View>
      )}

      {/* Action Buttons */}
      <View className="gap-2 border-t border-border pt-4">
        <Button
          disabled={disabled || isSubmitting}
          loading={isSubmitting}
          onPress={handleCreateFacility}
          leftIcon={Check}
          className="w-full"
          accessibilityLabel="Confirm and Create Amenity"
          testID="confirm-create-amenity-cta"
        >
          {isSubmitting ? 'Creating Facility...' : 'Confirm & Create Amenity'}
        </Button>

        {onNavigate && (
          <Button
            variant="ghost"
            size="sm"
            disabled={disabled || isSubmitting}
            onPress={() =>
              onNavigate(
                template.route ||
                  `/(resident)/amenities/admin-master?openCreate=1&archetype=${encodeURIComponent(
                    template.archetype
                  )}`
              )
            }
            rightIcon={ArrowUpRight}
            className="w-full"
            accessibilityLabel="Open Full 5-Step Wizard in Amenity Master"
          >
            Open 5-Step Wizard
          </Button>
        )}
      </View>
    </View>
  );
};
