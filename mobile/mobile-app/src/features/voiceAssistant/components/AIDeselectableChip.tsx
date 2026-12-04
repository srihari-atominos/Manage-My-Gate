import React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme/useTheme';
import { Check, X } from 'lucide-react-native';

export interface AIDeselectableChipProps {
  id?: string;
  label: string;
  value: string;
  badge?: string | null;
  selected?: boolean;
  disabled?: boolean;
  allowDeselect?: boolean;
  onPress: (value: string) => void;
  onDeselect?: (value: string) => void;
  className?: string;
}

export const AIDeselectableChip: React.FC<AIDeselectableChipProps> = ({
  id,
  label,
  value,
  badge,
  selected = false,
  disabled = false,
  allowDeselect = true,
  onPress,
  onDeselect,
  className = '',
}) => {
  const { colors } = useTheme();
  const handlePress = () => {
    if (disabled) return;
    if (selected && allowDeselect && onDeselect) {
      onDeselect(value);
    } else {
      onPress(value);
    }
  };

  return (
    <Pressable
      testID={`ai-chip-${id || value}`}
      disabled={disabled}
      onPress={handlePress}
      accessibilityRole="checkbox"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={`${label}${badge ? ` (${badge})` : ''}${selected ? ', selected' : ''}`}
      hitSlop={{ top: 4, bottom: 4 }}
      className={`min-h-[36px] flex-row items-center justify-center rounded-full border px-3.5 py-1.5 active:opacity-80 ${
        selected
          ? 'border-primary bg-primary'
          : 'border-border bg-card active:bg-muted'
      } ${disabled ? 'opacity-50' : ''} ${className}`}
    >
      {selected && (
        <View className="me-1.5 h-4 w-4 items-center justify-center rounded-full bg-primary-foreground/15">
          <Check size={11} color={colors.onPrimary} strokeWidth={3} />
        </View>
      )}

      <Text skipTranslate
        className={`text-xs font-semibold ${
          selected ? 'text-primary-foreground' : 'text-foreground'
        }`}
      >
        {label}
      </Text>

      {badge && (
        <View
          className={`ms-1.5 rounded-full px-1.5 py-0.5 ${
            selected ? 'bg-primary-foreground/15' : 'bg-primary/10'
          }`}
        >
          <Text skipTranslate
            className={`text-micro font-bold ${
              selected ? 'text-primary-foreground' : 'text-primary-ink'
            }`}
          >
            {badge}
          </Text>
        </View>
      )}

      {selected && allowDeselect && (
        <Pressable
          hitSlop={12}
          onPress={() => onDeselect ? onDeselect(value) : onPress(value)}
          accessibilityRole="button"
          accessibilityLabel={`Deselect ${label}`}
          className="ms-1.5 rounded-full bg-primary-foreground/15 p-1 active:bg-primary-foreground/25"
        >
          <X size={10} color={colors.onPrimary} strokeWidth={2.5} />
        </Pressable>
      )}
    </Pressable>
  );
};

export default AIDeselectableChip;
