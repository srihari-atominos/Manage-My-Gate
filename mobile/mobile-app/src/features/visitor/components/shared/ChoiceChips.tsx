import React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { haptics } from '@/lib/theme/haptics';
import { cn } from '@/lib/utils';

interface Props<T extends string> {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | null | undefined;
  onChange: (value: T) => void;
  required?: boolean;
  testID?: string;
}

/** Every answer on show, one tap to pick. */
export function ChoiceChips<T extends string>({ label, options, value, onChange, required = false, testID }: Props<T>) {
  return (
    <View className="gap-2">
      <Text className="text-sm font-semibold leading-6 text-foreground">
        {label}
        {required ? <Text skipTranslate className="text-sm font-semibold leading-6 text-danger"> *</Text> : null}
      </Text>
      <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => {
                haptics.tap();
                onChange(option.value);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              testID={testID ? `${testID}-${option.value}` : undefined}
              className={cn('min-h-12 items-center justify-center rounded-full border px-4 active:opacity-80', selected ? 'border-chip bg-chip' : 'border-input bg-card')}
            >
              <Text className={cn('text-base font-semibold leading-7', selected ? 'text-chip-foreground' : 'text-foreground')}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
