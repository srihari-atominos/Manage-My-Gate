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
import { GlassSurface } from './GlassSurface';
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
  'relative h-12 w-12 shrink-0 items-center justify-center rounded-full shadow-xs active:opacity-80',
  {
    variants: {
      hasActiveFilter: {
        true: 'bg-primary',
        false: 'bg-card',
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
  /** 'ios' = translucent grey field; 'glass' = frosted blur like the bottom bar. Default keeps the card look. */
  appearance?: 'default' | 'ios' | 'glass';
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
      appearance = 'default',
      ...props
    },
    ref
  ) => {
    const { t, translateText } = useTranslation();
    const { colors, isDark } = useTheme();
    const [isFocused, setIsFocused] = React.useState(false);
    const isIosLook = appearance === 'ios';
    const isGlassLook = appearance === 'glass';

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
          {isGlassLook ? (
            <GlassSurface radius={22} style={{ flex: 1, minWidth: 0, height: 44 }}>
              <View className="h-full min-w-0 flex-1 flex-row items-center px-4">
            <Icon
              as={Search}
              size={20}
              className="me-3 shrink-0 text-muted-foreground"
            />
            <TextInput
              accessibilityLabel={translateText(searchPlaceholder)}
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
                className="ms-2 h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 active:opacity-80"
                accessibilityRole="button"
                accessibilityLabel="Scan QR or Barcode"
              >
                <Icon as={QrCode} size={18} className="text-primary-ink" />
              </Pressable>
            )}
              </View>
            </GlassSurface>
          ) : (
          <View
            className={cn(
              isIosLook
                ? 'h-10 min-w-0 flex-1 flex-row items-center rounded-xl border border-transparent px-3'
                : 'h-12 min-w-0 flex-1 flex-row items-center rounded-full border border-transparent bg-card px-4 shadow-xs',
              isFocused && 'border-primary'
            )}
            style={
              isIosLook
                ? { backgroundColor: isDark ? 'rgba(235,235,245,0.14)' : 'rgba(118,118,128,0.12)' }
                : undefined
            }
          >
            <Icon
              as={Search}
              size={20}
              className="me-3 shrink-0 text-muted-foreground"
            />
            <TextInput
              accessibilityLabel={translateText(searchPlaceholder)}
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
                className="ms-2 h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 active:opacity-80"
                accessibilityRole="button"
                accessibilityLabel="Scan QR or Barcode"
              >
                <Icon as={QrCode} size={18} className="text-primary-ink" />
              </Pressable>
            )}
          </View>
          )}

          {/* Filter button */}
          {showFilterButton && (
            <Pressable
              onPress={handleFilterButtonPress}
              className={cn(filterButtonVariants({ hasActiveFilter }), 'active:opacity-70')}
              accessibilityRole="button"
              accessibilityLabel="Open filter options"
            >
              <Icon
                as={SlidersHorizontal}
                size={20}
                className={hasActiveFilter ? 'text-primary-foreground' : 'text-foreground'}
              />
              {hasActiveFilter && (
                <View className="absolute -right-1 -top-1 h-5 min-w-[20px] items-center justify-center rounded-full border-2 border-background bg-navy px-1">
                  <Text className="text-center text-micro font-bold text-navy-foreground">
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
