import { Icon } from '@/components/ui/icon';
import React, { useState } from 'react';
import { View, ScrollView, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { TextInput } from '@/components/forms/TextInput';
import { Chip } from '@/components/common/Chip';
import { Button } from '@/components/ui/button';
import { DoorOpen, Plus, Trash2, Sparkles } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import type { RoomStayMode } from '../../../utils/mapAmenityCreationPayloadStrategy';
import {
  ROOM_AMENITY_CHIPS,
  DURATION_PRESETS,
} from '../../../constants/amenityCatalogPresets';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export interface RoomResourceConfigData {
  isMultiResourceFacility: boolean;
  slotDurationMinutes: number | string;
  subRooms?: Array<{ id: string; name: string; capacity: number }>;
  roomAmenities?: string[];
  stayMode?: RoomStayMode;
  checkInTime?: string;
  checkOutTime?: string;
  maxNights?: number | string;
  maxBookingsPerDay?: number | string;
}

export interface RoomResourceConfigStepProps {
  data: RoomResourceConfigData;
  onChange: (data: RoomResourceConfigData) => void;
  errors?: Partial<Record<keyof RoomResourceConfigData, string>>;
}

export const RoomResourceConfigStep: React.FC<RoomResourceConfigStepProps> = ({
  data,
  onChange,
  errors = {},
}) => {
  const { t } = useTranslation();
  const stayMode: RoomStayMode = data.stayMode || 'HOURLY';
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomCap, setNewRoomCap] = useState('');

  const subRooms = data.subRooms || [];
  const roomAmenities = data.roomAmenities || ['wifi', 'projector'];
  const currentDuration = parseInt(String(data.slotDurationMinutes || 60), 10);

  const parsedNewRoomCap = parseInt(newRoomCap, 10);
  const canAddRoom = Boolean(newRoomName.trim()) && !isNaN(parsedNewRoomCap) && parsedNewRoomCap > 0;

  const handleAddRoom = () => {
    if (!canAddRoom) return;
    const added = [
      ...subRooms,
      {
        id: 'room-' + Date.now(),
        name: newRoomName.trim(),
        capacity: parsedNewRoomCap,
      },
    ];
    onChange({ ...data, subRooms: added });
    setNewRoomName('');
    setNewRoomCap('');
  };

  const handleRemoveRoom = (id: string) => {
    const filtered = subRooms.filter((r) => r.id !== id);
    onChange({ ...data, subRooms: filtered });
  };

  const handleUpdateRoomCapacity = (id: string, text: string) => {
    const digits = text.replace(/[^0-9]/g, '');
    const parsed = digits ? parseInt(digits, 10) : 0;
    const updated = subRooms.map((r) =>
      r.id === id ? { ...r, capacity: parsed } : r
    );
    onChange({ ...data, subRooms: updated });
  };

  const toggleAmenity = (id: string) => {
    const exists = roomAmenities.includes(id);
    const updated = exists
      ? roomAmenities.filter((a) => a !== id)
      : [...roomAmenities, id];
    onChange({ ...data, roomAmenities: updated });
  };

  return (
    <KeyboardAwareScrollView {...screenScrollProps}
      className="flex-1 bg-background"
      contentContainerClassName="p-4 gap-4 pb-8"
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View className="gap-1">
        <Text variant="large" className="text-lg font-bold tracking-tight text-foreground">
          Sub-Rooms & Resource Setup
        </Text>
        <Text variant="muted" className="text-xs">
          Manage individual meeting rooms, co-working suites, and in-room amenities.
        </Text>
      </View>

      {/* Sub-Room / Pod List Builder */}
      <View className="rounded-3xl bg-card border border-border p-4 shadow-sm gap-4">
        <View className="flex-row items-center gap-3">
          <View className="h-11 w-11 rounded-xl bg-primary/10 items-center justify-center">
            <Icon as={DoorOpen} size={20} className="text-primary" />
          </View>
          <View className="flex-1 min-w-0">
            <Text className="text-sm font-bold text-foreground">
              Configured Room Units ({subRooms.length})
            </Text>
            <Text variant="muted" className="text-xs">
              Each unit maintains its own independent booking schedule.
            </Text>
          </View>
        </View>

        {/* Existing Sub-Rooms List */}
        <View className="gap-2">
          {subRooms.length === 0 ? (
            <View className="p-3 rounded-2xl bg-muted/30 border border-dashed border-border">
              <Text variant="muted" className="text-xs text-center">
                No room units added yet. Add your first room unit below.
              </Text>
            </View>
          ) : null}
          {subRooms.map((room) => (
            <View
              key={room.id}
              className="flex-row items-center justify-between gap-3 p-3 rounded-xl bg-muted"
            >
              <View className="flex-1 min-w-0 gap-0.5">
                <Text className="text-sm font-semibold text-foreground" numberOfLines={1}>
                  {room.name}
                </Text>
                <Text variant="muted" className="text-xs">
                  Max Occupancy: {room.capacity > 0 ? `${room.capacity} seats` : 'Enter seats'}
                </Text>
              </View>

              <View className="w-20">
                <TextInput
                  placeholder="Seats"
                  keyboardType="numeric"
                  value={room.capacity > 0 ? String(room.capacity) : ''}
                  onChangeText={(text) => handleUpdateRoomCapacity(room.id, text)}
                  accessibilityLabel={`Seats for ${room.name}`}
                />
              </View>

              {subRooms.length > 1 && (
                <TouchableOpacity
                  onPress={() => handleRemoveRoom(room.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${room.name}`}
                  className="h-11 w-11 rounded-full bg-danger-soft items-center justify-center"
                >
                  <Icon as={Trash2} size={16} className="text-danger" />
                </TouchableOpacity>
              )}
            </View>
          ))}
          {errors.subRooms ? (
            <Text className="text-xs text-destructive font-medium px-1">
              {errors.subRooms}
            </Text>
          ) : null}
        </View>

        {/* Add New Room Row */}
        <View className="border-t border-border pt-4 gap-3 mt-1">
          <Text className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
            {subRooms.length === 0 ? 'Add Sub-Room' : 'Add Another Sub-Room'}
          </Text>
          <View className="flex-row gap-2">
            <View className="flex-1">
              <TextInput
                label="Room Identifier"
                placeholder="e.g. Pod #2, Meeting Room B"
                value={newRoomName}
                onChangeText={setNewRoomName}
              />
            </View>
            <View className="w-24">
              <TextInput
                label="Seats"
                placeholder="e.g. 6"
                keyboardType="numeric"
                value={newRoomCap}
                onChangeText={(text) => setNewRoomCap(text.replace(/[^0-9]/g, ''))}
              />
            </View>
          </View>

          <Button
            variant="outline"
            onPress={handleAddRoom}
            disabled={!canAddRoom}
            className="flex-row items-center justify-center gap-2"
          >
            <Icon as={Plus} size={16} className="text-foreground" />
            <Text className="text-sm font-bold text-foreground">Add Room Unit</Text>
          </Button>
        </View>
      </View>

      {/* Available Room Amenities Chips */}
      <View className="rounded-3xl bg-card border border-border p-4 shadow-sm gap-3">
        <View className="flex-row items-center justify-between">
          <Text className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            In-Room Equipment & Amenities
          </Text>
          <Icon as={Sparkles} size={14} className="text-muted-foreground" />
        </View>

        <View className="flex-row flex-wrap gap-2">
          {ROOM_AMENITY_CHIPS.map((a) => {
            const isSelected = roomAmenities.includes(a.id);
            return (
              <Chip
                key={a.id}
                label={a.label}
                selected={isSelected}
                onPress={() => toggleAmenity(a.id)}
              />
            );
          })}
        </View>
      </View>

      {/* Hourly rooms or overnight stays */}
      <View className="rounded-3xl bg-card border border-border p-4 shadow-sm gap-3">
        <Text className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {t('amenity_create_stay_title', 'How are rooms booked?')}
        </Text>
        <View className="flex-row flex-wrap gap-2">
          <Chip
            label={t('amenity_create_stay_hourly', 'By the hour')}
            selected={stayMode === 'HOURLY'}
            onPress={() => onChange({ ...data, stayMode: 'HOURLY' })}
            testID="room-stay-HOURLY"
          />
          <Chip
            label={t('amenity_create_stay_overnight', 'Overnight stays')}
            selected={stayMode === 'OVERNIGHT'}
            onPress={() => onChange({ ...data, stayMode: 'OVERNIGHT' })}
            testID="room-stay-OVERNIGHT"
          />
        </View>
        {stayMode === 'OVERNIGHT' ? (
          <View className="gap-2">
            <View className="flex-row gap-2">
              <View className="flex-1">
                <TextInput
                  label={t('amenity_create_check_in', 'Check-in (HH:MM)')}
                  placeholder="14:00"
                  value={data.checkInTime || ''}
                  onChangeText={(checkInTime) => onChange({ ...data, checkInTime })}
                  error={errors.checkInTime}
                />
              </View>
              <View className="flex-1">
                <TextInput
                  label={t('amenity_create_check_out', 'Check-out (HH:MM)')}
                  placeholder="11:00"
                  value={data.checkOutTime || ''}
                  onChangeText={(checkOutTime) => onChange({ ...data, checkOutTime })}
                  error={errors.checkOutTime}
                />
              </View>
            </View>
            <TextInput
              label={t('amenity_create_max_nights', 'Longest stay (nights)')}
              placeholder="3"
              keyboardType="numeric"
              value={String(data.maxNights ?? '')}
              onChangeText={(maxNights) => onChange({ ...data, maxNights })}
              error={errors.maxNights}
            />
            <Text variant="muted" className="text-xs">
              {t('amenity_create_overnight_hint', 'Use a daily rate on the pricing step: it is charged per night.')}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Slot Duration Chips */}
      {stayMode === 'HOURLY' ? (
      <View className="rounded-3xl bg-card border border-border p-4 shadow-sm gap-3">
        <Text className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Booking Slot Duration
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {DURATION_PRESETS.map((d) => (
            <Chip
              key={d}
              label={`${d} min`}
              selected={currentDuration === d}
              onPress={() => onChange({ ...data, slotDurationMinutes: d })}
            />
          ))}
        </View>
      </View>
      ) : null}
      {/* Daily Booking Limit */}
      <View className="bg-card p-4 rounded-3xl border border-border gap-3">
        <View className="gap-0.5">
          <Text className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Daily Booking Limit (Optional)
          </Text>
          <Text variant="muted" className="text-xs">
            Maximum total bookings or slots allowed per day. Leave blank for unlimited.
          </Text>
        </View>
        <TextInput
          label="Max Bookings Per Day"
          placeholder="Unlimited"
          keyboardType="numeric"
          value={String(data.maxBookingsPerDay ?? '')}
          onChangeText={(val) =>
            onChange({ ...data, maxBookingsPerDay: val.replace(/[^0-9]/g, '') })
          }
        />
      </View>
    </KeyboardAwareScrollView>
  );
};

export default RoomResourceConfigStep;
