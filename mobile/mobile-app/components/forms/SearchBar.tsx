import React, { useState, useEffect, useRef } from 'react';
import { ActivityIndicator, View, TextInput, Pressable } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { cn } from '../../lib/utils';
import { useTheme } from '../../lib/theme/useTheme';
import { useTranslation } from '../../src/utils/i18n';

export interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  onSearchDebounced?: (debouncedText: string) => void;
  debounceMs?: number;
  placeholder?: string;
  onClear?: () => void;
  loading?: boolean;
  className?: string;
  containerClassName?: string;
  onSubmitEditing?: () => void;
}

export const SearchBar = ({
  value,
  onChangeText,
  onSearchDebounced,
  debounceMs = 350,
  placeholder = 'Search...',
  onClear,
  loading = false,
  className,
  containerClassName,
  onSubmitEditing,
}: SearchBarProps) => {
  const { translateText, t } = useTranslation();
  const { colors } = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const debounceTimerRef = useRef<any>(null);

  const displayPlaceholder = placeholder ? translateText(placeholder) : t('search', 'Search...');

  useEffect(() => {
    if (onSearchDebounced) {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        onSearchDebounced(value);
      }, debounceMs);
    }
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [value, debounceMs, onSearchDebounced]);

  return (
    <View className={cn('w-full', className)}>
      <View
        className={cn(
          'min-h-[3rem] flex-row items-center gap-3 rounded-full border border-transparent bg-card px-4 shadow-xs',
          isFocused && 'border-primary',
          containerClassName
        )}
      >
        <View pointerEvents="none">
          <Search size={20} color={colors.mutedForeground} />
        </View>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={displayPlaceholder}
          placeholderTextColor={colors.subtle}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          className="min-h-[2.75rem] min-w-0 flex-1 self-stretch py-2 text-sm font-medium text-foreground"
          style={{ outlineStyle: 'none', includeFontPadding: false, textAlignVertical: 'center' } as any}
          returnKeyType="search"
          numberOfLines={1}
          onSubmitEditing={onSubmitEditing}
          accessibilityRole="search"
          accessibilityLabel={displayPlaceholder}
        />

        {loading && <ActivityIndicator size="small" color={colors.primary} />}

        {!loading && value.length > 0 && (
          <Pressable
            onPress={() => {
              onChangeText('');
              if (onClear) onClear();
              if (onSearchDebounced) onSearchDebounced('');
            }}
            className="h-6 w-6 items-center justify-center rounded-full bg-muted active:opacity-80"
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Clear search text"
          >
            <X size={14} color={colors.mutedForeground} />
          </Pressable>
        )}
      </View>
    </View>
  );
};
