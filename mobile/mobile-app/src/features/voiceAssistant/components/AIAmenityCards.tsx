import React from 'react';
import { View, Image, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { getImageUrl } from '@/src/utils/imageUrl';

export interface AIAmenityCardItem {
  id: string;
  name: string;
  category?: string;
  pricing?: string;
  operationalHours?: string;
  image?: string | null;
}

/** The amenities in an assistant reply, if it carries them as full records. */
export function amenityCardsFrom(data: any): AIAmenityCardItem[] {
  const list = data?.amenityObjects || data?.amenities;
  return Array.isArray(list) ? list.filter((a) => a && typeof a === 'object' && a.name) : [];
}

export function AIAmenityCards({ items, disabled, onSelect }: {
  items: AIAmenityCardItem[];
  disabled?: boolean;
  onSelect: (utterance: string) => void;
}) {
  return (
    <View className="mt-3 w-full gap-3">
      {items.map((a) => (
        <Pressable
          key={String(a.id || a.name)}
          testID={`ai-amenity-card-${a.name}`}
          accessibilityRole="button"
          accessibilityLabel={`Book ${a.name}, ${a.pricing || 'Free'}`}
          disabled={disabled}
          onPress={() => onSelect(`book ${a.name}`)}
          className="w-full overflow-hidden rounded-2xl border border-border/60 bg-card active:opacity-80"
        >
          {a.image ? (
            <Image accessible={false} source={{ uri: getImageUrl(a.image) }} className="h-32 w-full" resizeMode="cover" />
          ) : null}
          <View className="flex-row items-center gap-3 p-3">
            <View className="min-w-0 flex-1">
              <Text skipTranslate className="text-sm font-bold text-foreground">{a.name}</Text>
              <Text skipTranslate className="text-2xs text-muted-foreground">
                {[a.category, a.operationalHours].filter(Boolean).join(' · ')}
              </Text>
            </View>
            <Text skipTranslate className="text-sm font-bold text-success">{a.pricing || 'Free'}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}
