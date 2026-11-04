import React, { useState } from 'react';
import { View, Text as RNText, TextInput as RNTextInput, Pressable, ActivityIndicator } from 'react-native';
import {
  Users,
  Clock,
  Sparkles,
  Check,
  CheckCircle2,
  MapPin,
  Tag,
  ArrowUpRight,
  AlertCircle,
  PartyPopper,
  DoorOpen,
  Wrench,
  ShieldCheck,
  Layers,
  Image as ImageIcon,
  X,
} from 'lucide-react-native';
import { Text } from '@/components/ui/text';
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
        return <Clock size={16} className="text-primary" />;
      case 'EVENT_SPACE':
        return <PartyPopper size={16} className="text-primary" />;
      case 'ROOM_RESOURCE':
        return <DoorOpen size={16} className="text-primary" />;
      case 'INVENTORY_TOOLS':
        return <Wrench size={16} className="text-primary" />;
      case 'SHARED_CAPACITY':
      default:
        return <Users size={16} className="text-primary" />;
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
      <View className="mt-3 p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl shadow-xs gap-3">
        <View className="flex-row items-center gap-2">
          <View className="w-8 h-8 rounded-full bg-emerald-500/20 items-center justify-center">
            <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400" />
          </View>
          <View className="flex-1">
            <Text className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
              Facility Created Successfully!
            </Text>
            <Text className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80">
              Active in Community Amenity Catalog
            </Text>
          </View>
          <View className="bg-emerald-500/20 px-2.5 py-0.5 rounded-full border border-emerald-500/40">
            <Text className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-300">
              {createdResult.code || 'FACILITY-ACTIVE'}
            </Text>
          </View>
        </View>

        <View className="bg-card/90 rounded-xl p-3 border border-border/80 gap-1.5">
          <Text className="text-sm font-bold text-foreground">{createdResult.name || name}</Text>
          <Text className="text-xs text-muted-foreground">
            {isCustomCategory ? customCategoryText || 'Custom' : category} • Capacity: {isCustomCapacity ? customCapacityText : capacity} members • {isPaid ? `₹${rate}/slot` : 'Free'}
          </Text>
          <Text className="text-[11px] text-muted-foreground">
            Hours: {openTime} to {closeTime} • Slot: {isCustomSlot ? customSlotText : slotDuration}m (+{isCustomBuffer ? customBufferText : bufferTime}m buffer)
          </Text>
          {attachments.length > 0 && (
            <Text className="text-[10px] text-primary font-semibold">
              ✓ {attachments.length} photo{attachments.length > 1 ? 's' : ''} attached
            </Text>
          )}
        </View>

        {onNavigate && (
          <Pressable
            onPress={() => onNavigate('/(resident)/amenities/admin-master')}
            className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 active:bg-emerald-700 flex-row items-center justify-center gap-1.5 shadow-2xs"
            accessibilityRole="button"
            accessibilityLabel="View in Amenity Master"
          >
            <Text className="text-xs font-bold text-white">View in Amenity Master</Text>
            <ArrowUpRight size={13} color="white" />
          </Pressable>
        )}
      </View>
    );
  }

  return (
    <View className="mt-3 p-3.5 bg-secondary/40 border border-primary/30 rounded-2xl shadow-xs gap-3">
      {/* Card Header with Archetype Badge and Close Button */}
      <View className="flex-row items-center justify-between pb-2 border-b border-border/40">
        <View className="flex-row items-center gap-2 flex-1 me-2">
          <View className="w-7 h-7 rounded-lg bg-primary/15 items-center justify-center">
            {getArchetypeIcon()}
          </View>
          <View className="flex-1">
            <Text className="text-xs font-bold text-foreground" numberOfLines={1}>
              Facility Creation Template
            </Text>
            <Text className="text-[10px] text-muted-foreground">
              Modify specifications, enter custom details & attach photos
            </Text>
          </View>
        </View>

        <View className="flex-row items-center gap-1.5">
          <View className="bg-primary/10 px-2.5 py-0.5 rounded-full border border-primary/30">
            <Text className="text-[10px] font-bold text-primary">
              {template.archetypeLabel || 'Facility'}
            </Text>
          </View>
          {Boolean(onCancel) && (
            <Pressable
              onPress={onCancel}
              hitSlop={6}
              className="p-1 rounded-full bg-secondary active:bg-secondary/80"
              accessibilityRole="button"
              accessibilityLabel="Close template"
            >
              <X size={14} className="text-muted-foreground" />
            </Pressable>
          )}
        </View>
      </View>

      {/* Field 1: Facility Name */}
      <View className="gap-1">
        <Text className="text-[11px] font-bold text-foreground">Facility Name *</Text>
        <View className="flex-row items-center bg-card border border-border/80 rounded-xl px-2.5 py-1.5 shadow-2xs">
          <RNTextInput
            value={name}
            onChangeText={setName}
            editable={!disabled && !isSubmitting}
            placeholder="e.g. Community Swimming Pool"
            placeholderTextColor="#94a3b8"
            className="flex-1 text-xs text-foreground py-0.5"
            testID="amenity-name-input"
          />
        </View>
      </View>

      {/* Field 2: Category Chips with Custom Part */}
      <View className="gap-1">
        <View className="flex-row justify-between items-center">
          <Text className="text-[11px] font-bold text-foreground">Category</Text>
          {isCustomCategory && (
            <Text className="text-[10px] font-bold text-primary">Custom Enabled</Text>
          )}
        </View>
        <View className="flex-row flex-wrap gap-1.5">
          {categories.map((cat) => {
            const isSelected = !isCustomCategory && category === cat;
            return (
              <Pressable
                key={cat}
                disabled={disabled || isSubmitting}
                onPress={() => {
                  setIsCustomCategory(false);
                  setCategory(cat);
                }}
                className={`px-2.5 py-1 rounded-lg border text-xs ${
                  isSelected
                    ? 'bg-primary border-primary'
                    : 'bg-card border-border/80 active:bg-secondary'
                }`}
                accessibilityRole="button"
                accessibilityLabel={`Category ${cat}`}
              >
                <Text
                  className={`text-[11px] font-semibold ${
                    isSelected ? 'text-primary-foreground font-bold' : 'text-foreground'
                  }`}
                >
                  {cat}
                </Text>
              </Pressable>
            );
          })}

          {/* Custom Category Chip */}
          <Pressable
            disabled={disabled || isSubmitting}
            onPress={() => {
              setIsCustomCategory(true);
              setCategory('Custom');
            }}
            className={`px-2.5 py-1 rounded-lg border text-xs ${
              isCustomCategory
                ? 'bg-primary border-primary'
                : 'bg-card border-border/80 active:bg-secondary'
            }`}
            accessibilityRole="button"
            accessibilityLabel="Custom Category"
          >
            <Text
              className={`text-[11px] font-semibold ${
                isCustomCategory ? 'text-primary-foreground font-bold' : 'text-foreground'
              }`}
            >
              + Custom
            </Text>
          </Pressable>
        </View>

        {/* Custom Category Free-Text Input */}
        {isCustomCategory && (
          <View className="mt-1 flex-row items-center bg-card border border-primary/60 rounded-xl px-2.5 py-1.5 shadow-2xs">
            <RNTextInput
              value={customCategoryText}
              onChangeText={setCustomCategoryText}
              editable={!disabled && !isSubmitting}
              placeholder="Enter custom category name (e.g. Squash Arena)..."
              placeholderTextColor="#94a3b8"
              className="flex-1 text-xs text-foreground py-0.5"
              testID="amenity-custom-category-input"
            />
          </View>
        )}
      </View>

      {/* Field 3: Location */}
      <View className="gap-1">
        <Text className="text-[11px] font-bold text-foreground">Location</Text>
        <View className="flex-row items-center bg-card border border-border/80 rounded-xl px-2.5 py-1.5 shadow-2xs gap-1.5">
          <MapPin size={13} className="text-muted-foreground" />
          <RNTextInput
            value={location}
            onChangeText={setLocation}
            editable={!disabled && !isSubmitting}
            placeholder="e.g. Community Campus, Clubhouse Area"
            placeholderTextColor="#94a3b8"
            className="flex-1 text-xs text-foreground py-0.5"
            testID="amenity-location-input"
          />
        </View>
      </View>

      {/* Field 4: Capacity & Headcount with Presets and Custom Input */}
      <View className="gap-1">
        <View className="flex-row justify-between items-center">
          <Text className="text-[11px] font-bold text-foreground">Headcount Capacity (Max)</Text>
          <Text className="text-[11px] font-bold text-primary">
            {isCustomCapacity ? customCapacityText || '0' : capacity} members
          </Text>
        </View>
        <View className="flex-row gap-1.5">
          {capacityPresets.map((cnt) => {
            const isSelected = !isCustomCapacity && capacity === cnt;
            return (
              <Pressable
                key={cnt}
                disabled={disabled || isSubmitting}
                onPress={() => {
                  setIsCustomCapacity(false);
                  setCapacity(cnt);
                }}
                className={`flex-1 py-1 rounded-lg border items-center justify-center ${
                  isSelected
                    ? 'bg-primary/20 border-primary'
                    : 'bg-card border-border/80 active:bg-secondary'
                }`}
                accessibilityRole="button"
                accessibilityLabel={`Capacity ${cnt}`}
              >
                <Text
                  className={`text-xs ${
                    isSelected ? 'text-primary font-bold' : 'text-muted-foreground font-medium'
                  }`}
                >
                  {cnt}
                </Text>
              </Pressable>
            );
          })}

          {/* Custom Capacity Chip */}
          <Pressable
            disabled={disabled || isSubmitting}
            onPress={() => setIsCustomCapacity(true)}
            className={`flex-1 py-1 rounded-lg border items-center justify-center ${
              isCustomCapacity
                ? 'bg-primary/20 border-primary'
                : 'bg-card border-border/80 active:bg-secondary'
            }`}
            accessibilityRole="button"
            accessibilityLabel="Custom Capacity"
          >
            <Text
              className={`text-xs ${
                isCustomCapacity ? 'text-primary font-bold' : 'text-muted-foreground font-medium'
              }`}
            >
              Custom
            </Text>
          </Pressable>
        </View>

        {isCustomCapacity && (
          <View className="mt-1 flex-row items-center bg-card border border-primary/60 rounded-xl px-2.5 py-1.5 shadow-2xs">
            <RNTextInput
              value={customCapacityText}
              onChangeText={(val) => {
                setCustomCapacityText(val);
                const num = parseInt(val, 10);
                if (!isNaN(num)) setCapacity(num);
              }}
              keyboardType="numeric"
              editable={!disabled && !isSubmitting}
              placeholder="Enter custom max headcount capacity..."
              placeholderTextColor="#94a3b8"
              className="flex-1 text-xs text-foreground py-0.5"
              testID="amenity-custom-capacity-input"
            />
          </View>
        )}
      </View>

      {/* Field 5: Operating Hours & Slot Duration */}
      <View className="flex-row gap-2">
        <View className="flex-1 gap-1">
          <Text className="text-[11px] font-bold text-foreground">Operating Hours</Text>
          <View className="flex-row items-center bg-card border border-border/80 rounded-xl px-2 py-1.5 gap-1">
            <Clock size={12} className="text-muted-foreground" />
            <RNTextInput
              value={openTime}
              onChangeText={setOpenTime}
              placeholder="06:00"
              placeholderTextColor="#94a3b8"
              className="w-12 text-xs text-foreground text-center py-0"
            />
            <Text className="text-xs text-muted-foreground">-</Text>
            <RNTextInput
              value={closeTime}
              onChangeText={setCloseTime}
              placeholder="21:00"
              placeholderTextColor="#94a3b8"
              className="w-12 text-xs text-foreground text-center py-0"
            />
          </View>
        </View>

        <View className="flex-1 gap-1">
          <View className="flex-row justify-between items-center">
            <Text className="text-[11px] font-bold text-foreground">Slot Duration</Text>
            <Text className="text-[10px] font-bold text-primary">
              {isCustomSlot ? `${customSlotText}m` : `${slotDuration}m`}
            </Text>
          </View>
          <View className="flex-row gap-1">
            {slotPresets.map((dur) => (
              <Pressable
                key={dur}
                onPress={() => {
                  setIsCustomSlot(false);
                  setSlotDuration(dur);
                }}
                className={`flex-1 py-1.5 rounded-lg border items-center justify-center ${
                  !isCustomSlot && slotDuration === dur ? 'bg-primary/20 border-primary' : 'bg-card border-border/80'
                }`}
              >
                <Text
                  className={`text-[10px] ${
                    !isCustomSlot && slotDuration === dur ? 'text-primary font-bold' : 'text-muted-foreground'
                  }`}
                >
                  {dur}m
                </Text>
              </Pressable>
            ))}

            <Pressable
              onPress={() => setIsCustomSlot(true)}
              className={`flex-1 py-1.5 rounded-lg border items-center justify-center ${
                isCustomSlot ? 'bg-primary/20 border-primary' : 'bg-card border-border/80'
              }`}
            >
              <Text
                className={`text-[10px] ${
                  isCustomSlot ? 'text-primary font-bold' : 'text-muted-foreground'
                }`}
              >
                Custom
              </Text>
            </Pressable>
          </View>
          {isCustomSlot && (
            <View className="mt-1 flex-row items-center bg-card border border-primary/60 rounded-xl px-2 py-1">
              <RNTextInput
                value={customSlotText}
                onChangeText={(v) => {
                  setCustomSlotText(v);
                  const n = parseInt(v, 10);
                  if (!isNaN(n)) setSlotDuration(n);
                }}
                keyboardType="numeric"
                placeholder="Minutes (e.g. 45)"
                placeholderTextColor="#94a3b8"
                className="flex-1 text-xs text-foreground py-0"
              />
            </View>
          )}
        </View>
      </View>

      {/* Field 6: Turnaround Buffer Presets & Custom */}
      <View className="gap-1">
        <View className="flex-row justify-between items-center">
          <Text className="text-[11px] font-bold text-foreground">Turnaround Buffer</Text>
          <Text className="text-[10px] font-bold text-primary">
            +{isCustomBuffer ? `${customBufferText}m` : `${bufferTime}m`} buffer
          </Text>
        </View>
        <View className="flex-row gap-1.5">
          {bufferPresets.map((buf) => {
            const isSelected = !isCustomBuffer && bufferTime === buf;
            return (
              <Pressable
                key={buf}
                disabled={disabled || isSubmitting}
                onPress={() => {
                  setIsCustomBuffer(false);
                  setBufferTime(buf);
                }}
                className={`flex-1 py-1 rounded-lg border items-center justify-center ${
                  isSelected
                    ? 'bg-primary/20 border-primary'
                    : 'bg-card border-border/80 active:bg-secondary'
                }`}
              >
                <Text
                  className={`text-xs ${
                    isSelected ? 'text-primary font-bold' : 'text-muted-foreground font-medium'
                  }`}
                >
                  {buf === 0 ? 'None' : `${buf}m`}
                </Text>
              </Pressable>
            );
          })}
          <Pressable
            disabled={disabled || isSubmitting}
            onPress={() => setIsCustomBuffer(true)}
            className={`flex-1 py-1 rounded-lg border items-center justify-center ${
              isCustomBuffer ? 'bg-primary/20 border-primary' : 'bg-card border-border/80 active:bg-secondary'
            }`}
          >
            <Text
              className={`text-xs ${
                isCustomBuffer ? 'text-primary font-bold' : 'text-muted-foreground font-medium'
              }`}
            >
              Custom
            </Text>
          </Pressable>
        </View>
        {isCustomBuffer && (
          <View className="mt-1 flex-row items-center bg-card border border-primary/60 rounded-xl px-2 py-1">
            <RNTextInput
              value={customBufferText}
              onChangeText={(v) => {
                setCustomBufferText(v);
                const n = parseInt(v, 10);
                if (!isNaN(n)) setBufferTime(n);
              }}
              keyboardType="numeric"
              placeholder="Buffer minutes (e.g. 20)"
              placeholderTextColor="#94a3b8"
              className="flex-1 text-xs text-foreground py-0"
            />
          </View>
        )}
      </View>

      {/* Field 7: Pricing Mode */}
      <View className="gap-1.5 pt-1 border-t border-border/40">
        <View className="flex-row justify-between items-center">
          <Text className="text-[11px] font-bold text-foreground">Pricing Policy</Text>
          <View className="flex-row gap-1">
            <Pressable
              disabled={disabled || isSubmitting}
              onPress={() => setIsPaid(false)}
              className={`px-2.5 py-0.5 rounded-md border ${
                !isPaid ? 'bg-emerald-500/20 border-emerald-500' : 'bg-card border-border/70'
              }`}
            >
              <Text
                className={`text-[10px] font-bold ${
                  !isPaid ? 'text-emerald-700 dark:text-emerald-300' : 'text-muted-foreground'
                }`}
              >
                Free
              </Text>
            </Pressable>
            <Pressable
              disabled={disabled || isSubmitting}
              onPress={() => setIsPaid(true)}
              className={`px-2.5 py-0.5 rounded-md border ${
                isPaid ? 'bg-primary border-primary' : 'bg-card border-border/70'
              }`}
            >
              <Text
                className={`text-[10px] font-bold ${
                  isPaid ? 'text-primary-foreground' : 'text-muted-foreground'
                }`}
              >
                Paid
              </Text>
            </Pressable>
          </View>
        </View>

        {isPaid && (
          <View className="flex-row items-center bg-card border border-border/80 rounded-xl px-2.5 py-1.5 gap-1.5">
            <Text className="text-xs font-bold text-foreground">₹</Text>
            <RNTextInput
              value={rate}
              onChangeText={setRate}
              keyboardType="numeric"
              placeholder="Fee per slot (e.g. 200)"
              placeholderTextColor="#94a3b8"
              className="flex-1 text-xs text-foreground py-0.5"
            />
            <Text className="text-[10px] text-muted-foreground">per slot</Text>
          </View>
        )}
      </View>

      {/* Field 8: Description */}
      <View className="gap-1">
        <Text className="text-[11px] font-bold text-foreground">Description / Notes</Text>
        <View className="bg-card border border-border/80 rounded-xl px-2.5 py-1.5 shadow-2xs">
          <RNTextInput
            value={description}
            onChangeText={setDescription}
            editable={!disabled && !isSubmitting}
            multiline
            numberOfLines={2}
            placeholder="Add facility guidelines or description..."
            placeholderTextColor="#94a3b8"
            className="text-xs text-foreground min-h-[40px] py-0"
          />
        </View>
      </View>

      {/* Field 9: Live Camera & Gallery Photo Attachments (Max 5) */}
      <View className="gap-1.5 pt-2 border-t border-border/40">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-1.5">
            <ImageIcon size={13} className="text-primary" />
            <Text className="text-[11px] font-bold text-foreground">
              Facility Photos & Cover
            </Text>
          </View>
          <Text className="text-[10px] font-semibold text-muted-foreground">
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
        <View className="p-2 bg-rose-500/10 border border-rose-500/30 rounded-xl flex-row items-center gap-1.5">
          <AlertCircle size={14} className="text-rose-500 shrink-0" />
          <Text className="text-xs text-rose-600 dark:text-rose-400 flex-1 leading-snug">
            {errorMessage}
          </Text>
        </View>
      )}

      {/* Action Buttons */}
      <View className="gap-2 pt-1 border-t border-border/40">
        <Pressable
          disabled={disabled || isSubmitting}
          onPress={handleCreateFacility}
          className={`w-full py-2.5 px-4 rounded-xl items-center justify-center flex-row gap-1.5 shadow-2xs ${
            isSubmitting ? 'bg-primary/60' : 'bg-primary active:bg-primary/90'
          }`}
          accessibilityRole="button"
          accessibilityLabel="Confirm and Create Amenity"
          testID="confirm-create-amenity-cta"
        >
          {isSubmitting ? (
            <>
              <ActivityIndicator size="small" color="white" />
              <Text className="text-xs font-bold text-primary-foreground">
                Creating Facility...
              </Text>
            </>
          ) : (
            <>
              <Check size={14} color="white" />
              <Text className="text-xs font-bold text-primary-foreground">
                Confirm & Create Amenity
              </Text>
            </>
          )}
        </Pressable>

        {onNavigate && (
          <Pressable
            disabled={disabled || isSubmitting}
            onPress={() =>
              onNavigate(
                template.route ||
                  `/(resident)/amenities/admin-master?openCreate=1&archetype=${encodeURIComponent(
                    template.archetype
                  )}`
              )
            }
            className="w-full py-1.5 px-3 rounded-lg border border-border/80 bg-card active:bg-secondary flex-row items-center justify-center gap-1"
            accessibilityRole="button"
            accessibilityLabel="Open Full 5-Step Wizard in Amenity Master"
          >
            <Text className="text-[11px] font-semibold text-muted-foreground">
              Open 5-Step Wizard
            </Text>
            <ArrowUpRight size={12} className="text-muted-foreground" />
          </Pressable>
        )}
      </View>
    </View>
  );
};
