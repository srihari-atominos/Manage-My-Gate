import { Icon } from '@/components/ui/icon';
import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Check, ChevronRight, RotateCcw, Send } from 'lucide-react-native';
import { AIDeselectableChip } from './AIDeselectableChip';
import { useTheme } from '@/lib/theme';
import type { InteractiveOptionItem, InteractiveOptionGroup } from '../services/aiAssistantApi';

export interface AIInteractiveOptionsProps {
  messageId: string;
  options: InteractiveOptionItem[];
  interactiveConfig?: InteractiveOptionGroup;
  disabled?: boolean;
  onNavigate?: (route: string) => void;
  onSelectOption?: (optionText: string) => void;
  onDeselectOption?: (optionText: string) => void;
  onMultiSelectSubmit?: (selectedValues: string[]) => void;
  onChangeDetails?: () => void;
}

export const AIInteractiveOptions: React.FC<AIInteractiveOptionsProps> = ({
  messageId,
  options,
  interactiveConfig,
  disabled = false,
  onNavigate,
  onSelectOption,
  onDeselectOption,
  onMultiSelectSubmit,
  onChangeDetails,
}) => {
  const { colors } = useTheme();

  const mode = interactiveConfig?.mode || 'single';
  const allowDeselect = interactiveConfig?.allowDeselect !== false;
  const allowCustomText = interactiveConfig?.allowCustomText !== false;
  const customPlaceholder = interactiveConfig?.customPlaceholder;
  const title = interactiveConfig?.title || (mode === 'multiple' ? 'Select all that apply:' : 'Select an Option:');

  // Local selection state for multi-select
  const initialSelected = (options || [])
    .filter((o) => o.selected)
    .map((o) => o.value || o.id || o.label);
  const [selectedValues, setSelectedValues] = useState<string[]>(initialSelected);

  // After the hook: returning earlier would change the hook order when options arrive.
  if (!options || options.length === 0) return null;

  // Check if options have rich descriptions (render as cards instead of chips)
  const hasRichDescriptions = options.some((o) => Boolean(o.description));

  const handleCardPress = (opt: InteractiveOptionItem) => {
    if (disabled) return;
    if (opt.route && onNavigate) {
      onNavigate(opt.route);
      return;
    }

    // Amenity Booking auto-navigation: if the option represents an amenity, navigate directly to that facility's booking page
    if (onNavigate && (opt.id?.startsWith('amenity_') || (opt as any).amenityId || (opt as any).route)) {
      const explicitRoute = opt.route || (opt as any).route;
      if (explicitRoute) {
        onNavigate(explicitRoute);
        return;
      }
      const rawAmenityId = (opt as any).amenityId || opt.id?.replace(/^amenity_/, '');
      if (rawAmenityId && rawAmenityId !== 'undefined' && !rawAmenityId.match(/^\d+$/)) {
        onNavigate(`/(resident)/amenities/booking/${rawAmenityId}`);
        return;
      }
    }

    // Archetype auto-navigation: when user selects any of the 5 archetypes, automatically move directly to that 5-step wizard page
    const ARCHETYPES_ROUTE_MAP: Record<string, string> = {
      SHARED_CAPACITY: 'SHARED_CAPACITY',
      'Shared Capacity': 'SHARED_CAPACITY',
      EXCLUSIVE_HOURLY: 'EXCLUSIVE_HOURLY',
      'Exclusive Hourly': 'EXCLUSIVE_HOURLY',
      EVENT_SPACE: 'EVENT_SPACE',
      'Event Space': 'EVENT_SPACE',
      ROOM_RESOURCE: 'ROOM_RESOURCE',
      'Room Resource': 'ROOM_RESOURCE',
      INVENTORY_TOOLS: 'INVENTORY_TOOLS',
      'Inventory & Tools': 'INVENTORY_TOOLS',
      'Inventory Tools': 'INVENTORY_TOOLS',
    };

    const targetArchetype = ARCHETYPES_ROUTE_MAP[opt.id] || ARCHETYPES_ROUTE_MAP[opt.value] || ARCHETYPES_ROUTE_MAP[opt.label];
    if (targetArchetype && onNavigate) {
      onNavigate(`/(resident)/amenities/admin-master?openCreate=1&archetype=${targetArchetype}`);
      return;
    }

    const optVal = opt.value || opt.id || opt.label;
    const isCurrentlySelected = mode === 'multiple'
      ? selectedValues.includes(optVal)
      : opt.selected || selectedValues.includes(optVal);

    if (opt.id === 'change' || opt.value === 'change' || (opt.label && opt.label.toLowerCase().includes('change detail'))) {
      onChangeDetails?.();
    }

    if (mode === 'single') {
      if (isCurrentlySelected && allowDeselect) {
        setSelectedValues([]);
        onDeselectOption?.(`deselect ${optVal}`);
      } else {
        setSelectedValues([optVal]);
        onSelectOption?.(opt.label || optVal);
      }
    } else {
      // Multiple selection
      const updated = isCurrentlySelected
        ? selectedValues.filter((v) => v !== optVal)
        : [...selectedValues, optVal];
      setSelectedValues(updated);
    }
  };

  const handleClearAll = () => {
    if (disabled) return;
    setSelectedValues([]);
    onDeselectOption?.('clear selection');
  };

  const handleMultiSubmit = () => {
    if (disabled || selectedValues.length === 0) return;
    if (onMultiSelectSubmit) {
      onMultiSelectSubmit(selectedValues);
    } else {
      const selectedLabels = options
        .filter((o) => selectedValues.includes(o.value || o.id || o.label))
        .map((o) => o.label || o.value)
        .join(', ');
      onSelectOption?.(selectedLabels);
    }
  };

  return (
    <View
      testID={`ai-interactive-options-${messageId}`}
      className="mt-3 gap-2 border-t border-border pt-3 w-full"
    >
      {/* Header Row: Title & Clear CTA */}
      <View className="flex-row items-center justify-between">
        <Text className="text-2xs font-semibold text-muted-foreground uppercase tracking-wider">
          {title}
        </Text>
        {selectedValues.length > 0 && allowDeselect && (
          <Pressable
            testID={`clear-options-${messageId}`}
            disabled={disabled}
            onPress={handleClearAll}
            hitSlop={14}
            className="flex-row items-center gap-1 active:opacity-75"
            accessibilityRole="button"
            accessibilityLabel="Clear selection"
          >
            <Icon as={RotateCcw} size={10} className="text-muted-foreground" />
            <Text className="text-2xs font-medium text-muted-foreground">Clear</Text>
          </Pressable>
        )}
      </View>

      {/* Options Rendering: Rich Cards vs Compact Chip Grid */}
      {hasRichDescriptions ? (
        <View className="gap-2 w-full">
          {options.map((opt, idx) => {
            const optVal = opt.value || opt.id || opt.label;
            const isSelected = mode === 'multiple'
              ? selectedValues.includes(optVal)
              : opt.selected || selectedValues.includes(optVal);

            return (
              <Pressable
                key={opt.id || optVal || idx}
                testID={`ai-option-card-${opt.id || optVal}`}
                disabled={disabled}
                onPress={() => handleCardPress(opt)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected, disabled }}
                accessibilityLabel={`${opt.label}${opt.badge ? ` (${opt.badge})` : ''}: ${opt.description || ''}`}
                className={`min-h-touch p-3 rounded-xl border w-full ${
                  isSelected
                    ? 'border-primary bg-primary/10'
                    : 'border-border bg-card active:bg-secondary'
                } flex-row items-center justify-between`}
              >
                <View className="flex-1 min-w-0 me-3">
                  <View className="flex-row items-center gap-2 flex-wrap">
                    <Text
                      className={`text-xs font-semibold ${
                        isSelected ? 'text-primary-ink font-bold' : 'text-foreground'
                      }`}
                    >
                      {opt.label}
                    </Text>
                    {opt.badge && (
                      <View
                        className={`px-2 py-0.5 rounded-full ${
                          isSelected ? 'bg-primary/15' : 'bg-primary/10'
                        }`}
                      >
                        <Text className="text-2xs font-bold text-primary-ink">
                          {opt.badge}
                        </Text>
                      </View>
                    )}
                  </View>
                  {opt.description && (
                    <Text
                      className="text-2xs text-muted-foreground mt-0.5 leading-relaxed"
                      numberOfLines={2}
                    >
                      {opt.description}
                    </Text>
                  )}
                  {opt.examples && (
                    <Text
                      className="text-2xs text-primary-ink font-medium mt-0.5 leading-relaxed"
                      numberOfLines={2}
                    >
                      e.g. {opt.examples}
                    </Text>
                  )}
                </View>

                {/* Selection Indicator */}
                <View
                  className={`w-6 h-6 rounded-full items-center justify-center shrink-0 border ${
                    isSelected
                      ? 'bg-primary border-primary'
                      : 'border-border bg-card'
                  }`}
                >
                  {isSelected ? (
                    <Check size={12} color={colors.onPrimary} strokeWidth={3} />
                  ) : (
                    <Icon as={ChevronRight} size={13} className="text-muted-foreground" />
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View className="flex-row flex-wrap gap-2 w-full">
          {options.map((opt, idx) => {
            const optVal = opt.value || opt.id || opt.label;
            const isSelected = mode === 'multiple'
              ? selectedValues.includes(optVal)
              : opt.selected || selectedValues.includes(optVal);

            return (
              <AIDeselectableChip
                key={opt.id || optVal || idx}
                id={opt.id || optVal}
                label={opt.label}
                value={optVal}
                badge={opt.badge}
                selected={isSelected}
                disabled={disabled}
                allowDeselect={allowDeselect}
                onPress={() => handleCardPress(opt)}
                onDeselect={() => {
                  if (opt.id === 'change' || opt.value === 'change' || (opt.label && opt.label.toLowerCase().includes('change detail'))) {
      onChangeDetails?.();
    }

    if (mode === 'single') {
                    setSelectedValues([]);
                    onDeselectOption?.(`deselect ${optVal}`);
                  } else {
                    setSelectedValues(selectedValues.filter((v) => v !== optVal));
                  }
                }}
              />
            );
          })}
        </View>
      )}

      {/* Multi-Select Submit Action Button */}
      {mode === 'multiple' && (
        <View className="pt-2 flex-row justify-end">
          <Pressable
            testID={`submit-multiselect-${messageId}`}
            disabled={disabled || selectedValues.length === 0}
            onPress={handleMultiSubmit}
            className={`min-h-touch px-4 py-2 rounded-full flex-row items-center gap-2 ${
              selectedValues.length === 0 || disabled
                ? 'bg-primary/40'
                : 'bg-primary active:bg-primary-strong'
            }`}
            accessibilityRole="button"
            accessibilityLabel={`Apply selection, ${selectedValues.length} selected`}
          >
            <Send size={12} color={colors.onPrimary} />
            <Text className="text-xs font-bold text-primary-foreground">
              Apply ({selectedValues.length})
            </Text>
          </Pressable>
        </View>
      )}

      {/* Custom Text Prompt Guidance */}
      {allowCustomText && (
        <Text className="text-2xs text-muted-foreground italic mt-0.5">
          {customPlaceholder || 'Or type your own answer below...'}
        </Text>
      )}
    </View>
  );
};

export default AIInteractiveOptions;
