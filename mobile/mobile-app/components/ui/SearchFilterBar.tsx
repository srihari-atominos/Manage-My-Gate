import * as React from 'react';
import {
  View,
  TextInput,
  Pressable,
  Platform,
} from 'react-native';
import { Search, X, SlidersHorizontal, QrCode } from 'lucide-react-native';
import { cva, type VariantProps } from 'class-variance-authority';
import { Text } from './text';
import { Icon } from './icon';
import { cn } from '../../lib/utils';
import { GlobalFilterPanel } from './GlobalFilterPanel';
import { useTranslation } from '../../src/utils/i18n';
import { useTheme } from '../../lib/theme/useTheme';

export interface SortOption {
  label: string;
  value: string;
  icon?: any;
}

const searchFilterBarVariants = cva('w-full flex-col px-4 pb-2 pt-4', {
  variants: {
    variant: {
      default: '',
      bordered: 'border-b border-border',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
});

const filterButtonVariants = cva(
  'relative h-12 w-12 shrink-0 items-center justify-center rounded-xl border active:opacity-80',
  {
    variants: {
      hasActiveFilter: {
        true: 'border-primary/40 bg-primary/10',
        false: 'border-input bg-card',
      },
    },
    defaultVariants: {
      hasActiveFilter: false,
    },
  }
);

export interface SearchFilterBarProps
  extends React.ComponentPropsWithoutRef<typeof View>,
    VariantProps<typeof searchFilterBarVariants> {
  searchValue: string;
  onSearchChange: (text: string) => void;
  searchPlaceholder?: string; // default: 'Search...'
  onScanPress?: () => void; // opens hardware QR / barcode camera scanner
  onFilterPress?: () => void; // opens filter bottom sheet
  activeFilterCount?: number; // badge count on filter button
  sortOptions?: SortOption[];
  onSortChange?: (value: string) => void;
  currentSort?: string;
  filterTitle?: string;
  className?: string;
}

export const SearchFilterBar = React.forwardRef<React.ComponentRef<typeof View>, SearchFilterBarProps>(
  (
    {
      searchValue,
      onSearchChange,
      searchPlaceholder = 'Search...',
      onScanPress,
      onFilterPress,
      activeFilterCount = 0,
      sortOptions,
      onSortChange,
      currentSort,
      filterTitle = 'Filter & Sort Options',
      variant,
      className,
      ...props
    },
    ref
  ) => {
    const { t, translateText } = useTranslation();
    const { colors } = useTheme();
    const [isFocused, setIsFocused] = React.useState(false);

    const [isInternalModalOpen, setIsInternalModalOpen] = React.useState(false);

    const isNonDefaultSort = Boolean(
      currentSort &&
      currentSort !== 'ALL' &&
      currentSort !== 'All' &&
      currentSort !== 'all' &&
      currentSort !== ''
    );

    const effectiveFilterCount = activeFilterCount > 0
      ? activeFilterCount
      : isNonDefaultSort
      ? 1
      : 0;

    const hasActiveFilter = effectiveFilterCount > 0;

    const handleFilterButtonPress = () => {
      if (onFilterPress) {
        onFilterPress();
      } else if (sortOptions && sortOptions.length > 0) {
        setIsInternalModalOpen(true);
      }
    };

    const handleSelectOption = (value: string) => {
      onSortChange?.(value);
      setIsInternalModalOpen(false);
    };

    const handleResetSort = () => {
      if (sortOptions && sortOptions.length > 0) {
        const defaultOpt = sortOptions.find(
          (o) => o.value === 'ALL' || o.value === 'all' || o.value === ''
        ) || sortOptions[0];
        onSortChange?.(defaultOpt.value);
      }
      setIsInternalModalOpen(false);
    };

    const showFilterButton = Boolean(onFilterPress || (sortOptions && sortOptions.length > 0));

    return (
      <View
        ref={ref}
        className={cn(searchFilterBarVariants({ variant }), className)}
        {...props}
      >
        {/* Shared search surface used by every searchable list. */}
        <View className="flex-row items-center gap-2">
          {/* Search input container */}
          <View
            className={cn(
              'h-12 min-w-0 flex-1 flex-row items-center rounded-xl border border-input bg-card px-3.5',
              isFocused && 'border-[1.5px] border-primary'
            )}
          >
            <Icon
              as={Search}
              size={20}
              className="me-2.5 shrink-0 text-muted-foreground"
            />
            <TextInput
              value={searchValue}
              onChangeText={onSearchChange}
              placeholder={translateText(searchPlaceholder)}
              placeholderTextColor={colors.subtle}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              className={cn(
                'h-full min-w-0 flex-1 bg-transparent p-0 text-sm font-medium text-foreground',
                Platform.select({
                  web: 'outline-none',
                })
              )}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              numberOfLines={1}
            />
            {searchValue.length > 0 && (
              <Pressable
                onPress={() => onSearchChange('')}
                hitSlop={12}
                className="ms-1 h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted active:opacity-80"
                accessibilityRole="button"
                accessibilityLabel="Clear search text"
              >
                <Icon as={X} size={14} className="text-muted-foreground" />
              </Pressable>
            )}

            {onScanPress && (
              <Pressable
                onPress={onScanPress}
                hitSlop={10}
                className="ms-1.5 h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 active:opacity-80"
                accessibilityRole="button"
                accessibilityLabel="Scan QR or Barcode"
              >
                <Icon as={QrCode} size={18} className="text-primary" />
              </Pressable>
            )}
          </View>

          {/* Filter button */}
          {showFilterButton && (
            <Pressable
              onPress={handleFilterButtonPress}
              className={cn(filterButtonVariants({ hasActiveFilter }))}
              accessibilityRole="button"
              accessibilityLabel="Open filter options"
            >
              <Icon
                as={SlidersHorizontal}
                size={20}
                className={hasActiveFilter ? 'text-primary' : 'text-foreground'}
              />
              {hasActiveFilter && (
                <View className="absolute -right-1.5 -top-1.5 h-5 min-w-[20px] items-center justify-center rounded-full border-2 border-background bg-primary px-1">
                  <Text className="text-center text-micro font-bold text-primary-foreground">
                    {effectiveFilterCount > 99 ? '99+' : effectiveFilterCount}
                  </Text>
                </View>
              )}
            </Pressable>
          )}
        </View>

        {/* Built-in Two-Pane Filter Panel for sortOptions when no custom onFilterPress is supplied */}
        {sortOptions && sortOptions.length > 0 && !onFilterPress && (
          <GlobalFilterPanel
            visible={isInternalModalOpen}
            onClose={() => setIsInternalModalOpen(false)}
            title={translateText(filterTitle)}
            categories={[
              {
                id: 'status_category',
                label: t('status_category', 'Status & Options'),
                type: 'radio',
                options: sortOptions.map((opt) => ({
                  id: opt.value,
                  label: opt.label,
                  icon: opt.icon,
                })),
                selectedValues: currentSort,
                selectedCount: isNonDefaultSort ? 1 : 0,
                onOptionSelect: (val) => handleSelectOption(val),
              },
            ]}
            onApply={() => setIsInternalModalOpen(false)}
            onClearAll={handleResetSort}
            totalActiveCount={effectiveFilterCount}
          />
        )}
      </View>
    );
  }
);

SearchFilterBar.displayName = 'SearchFilterBar';

export { searchFilterBarVariants, filterButtonVariants };
export default SearchFilterBar;
