import React, { useState } from 'react';
import { View, ScrollView, TextInput, Pressable } from 'react-native';
import {
  Search,
  X,
  RotateCcw,
  ArrowDownLeft,
  ArrowUpRight,
} from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme/useTheme';
import {
  type TransactionFilters,
  type ReportingPeriod,
  type TransactionTypeFilter,
  type TransactionDomainFilter,
  type TransactionStatusFilter,
} from '../types';
import { parseSmartSearch } from '../utils/smartSearch';

const REPORTING_PERIODS: ReportingPeriod[] = [
  'Today',
  'This Week',
  'This Month',
  'Last Month',
  'This Year',
  'Previous Year',
  'All Time',
];

const TRANSACTION_TYPES: {
  label: string;
  value: TransactionTypeFilter;
  icon?: any;
}[] = [
  { label: 'All', value: 'all' },
  { label: 'Inflows', value: 'income', icon: ArrowDownLeft },
  { label: 'Outflows', value: 'expense', icon: ArrowUpRight },
];

const TRANSACTION_DOMAINS: { label: string; value: TransactionDomainFilter }[] = [
  { label: 'All Sources', value: 'ALL' },
  { label: 'Invoices', value: 'INVOICE' },
  { label: 'Amenities', value: 'AMENITY' },
  { label: 'Expenses', value: 'EXPENSE' },
];

const TRANSACTION_STATUSES: { label: string; value: TransactionStatusFilter }[] = [
  { label: 'All Statuses', value: 'ALL' },
  { label: 'Settled', value: 'SUCCESS' },
  { label: 'Pending', value: 'PENDING' },
  { label: 'Refunded', value: 'REFUNDED' },
];

interface TransactionFiltersBarProps {
  filters: TransactionFilters;
  onSearchChange: (text: string) => void;
  onPeriodChange: (period: ReportingPeriod) => void;
  onTypeChange: (type: TransactionTypeFilter) => void;
  onDomainChange: (domain: TransactionDomainFilter) => void;
  onStatusChange: (status: TransactionStatusFilter) => void;
  onClearFilters: () => void;
}

export const TransactionFiltersBar: React.FC<TransactionFiltersBarProps> = ({
  filters,
  onSearchChange,
  onPeriodChange,
  onTypeChange,
  onDomainChange,
  onStatusChange,
  onClearFilters,
}) => {
  const { colors } = useTheme();
  const [localSearch, setLocalSearch] = useState(filters.search || '');

  const handleSearchChange = (text: string) => {
    setLocalSearch(text);
    onSearchChange(text);
  };

  const handleClearSearch = () => {
    setLocalSearch('');
    onSearchChange('');
  };

  const smartChips = parseSmartSearch(localSearch).chips.filter((c) => !c.startsWith('"'));

  const hasActiveFilters =
    filters.type !== 'all' ||
    filters.domain !== 'ALL' ||
    filters.status !== 'ALL' ||
    Boolean(filters.search && filters.search.trim().length > 0);

  const chipClass = (isSelected: boolean) =>
    `min-h-[2.25rem] items-center justify-center rounded-full border px-4 active:opacity-80 ${
      isSelected ? 'border-primary bg-primary' : 'border-border bg-card'
    }`;
  const chipTextClass = (isSelected: boolean) =>
    `text-xs font-semibold ${isSelected ? 'text-primary-foreground' : 'text-foreground'}`;
  const chipHitSlop = { top: 4, bottom: 4 };

  return (
    <View className="border-b border-border bg-card pb-3 pt-3">
      {/* 1. Search Bar */}
      <View className="mb-3 px-4">
        <View className="h-12 flex-row items-center rounded-xl border border-input bg-background px-4">
          <Icon as={Search} size={18} className="me-2 shrink-0 text-muted-foreground" />
          <TextInput
            accessibilityLabel={"Search description, voucher, reference..."}
            value={localSearch}
            onChangeText={handleSearchChange}
            placeholder="Try: plumber, April, above 5000"
            placeholderTextColor={colors.subtle}
            className="flex-1 py-0 font-sans text-sm text-foreground"
            autoCorrect={false}
            autoCapitalize="none"
            clearButtonMode="never"
          />
          {localSearch.length > 0 && (
            <Pressable
              onPress={handleClearSearch}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              className="rounded-full bg-muted p-2 active:opacity-70">
              <Icon as={X} size={14} className="text-muted-foreground" />
            </Pressable>
          )}
        </View>
        {smartChips.length > 0 && (
          <View className="mt-2 flex-row flex-wrap items-center gap-1.5" accessibilityLabel="How your search was understood">
            <Text className="text-[0.625rem] text-muted-foreground">Showing:</Text>
            {smartChips.map((chip) => (
              <View key={chip} className="rounded-full bg-primary/10 px-2.5 py-1">
                <Text className="text-[0.625rem] font-semibold text-primary-ink">{chip}</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* 2. Type Filter Pill Segmented Control */}
      <View className="mb-3 px-4">
        <View className="flex-row items-center rounded-full bg-muted p-1">
          {TRANSACTION_TYPES.map((t) => {
            const isSelected = filters.type === t.value;
            const isIncome = t.value === 'income';
            const isExpense = t.value === 'expense';
            const selectedTone = isIncome ? 'text-success' : isExpense ? 'text-danger' : 'text-foreground';

            return (
              <Pressable
                key={`type-${t.value}`}
                onPress={() => onTypeChange(t.value)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`Filter by type ${t.label}`}
                className={`min-h-touch flex-1 flex-row items-center justify-center gap-2 rounded-full px-3 ${
                  isSelected ? 'bg-card shadow-xs' : 'active:opacity-70'
                }`}>
                {t.icon && (
                  <Icon
                    as={t.icon}
                    size={14}
                    className={isSelected ? selectedTone : 'text-muted-foreground'}
                  />
                )}
                <Text
                  numberOfLines={1}
                  className={`text-xs ${
                    isSelected ? `font-bold ${selectedTone}` : 'font-semibold text-muted-foreground'
                  }`}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* 3. Period Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="px-4 gap-2"
        className="mb-2"
        keyboardShouldPersistTaps="handled"
      >
        {REPORTING_PERIODS.map((period) => {
          const isSelected = filters.period === period;
          return (
            <Pressable
              key={period}
              onPress={() => onPeriodChange(period)}
              hitSlop={chipHitSlop}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`Filter by period ${period}`}
              className={`${chipClass(isSelected)} min-h-[2.75rem] justify-center active:opacity-70`}>
              <Text className={chipTextClass(isSelected)}>{period}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* 4. Domain & Status Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="px-4 gap-2"
        keyboardShouldPersistTaps="handled"
      >
        {/* Domain filters */}
        {TRANSACTION_DOMAINS.map((d) => {
          const isSelected = filters.domain === d.value;
          return (
            <Pressable
              key={`domain-${d.value}`}
              onPress={() => onDomainChange(d.value)}
              hitSlop={chipHitSlop}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`Filter by domain ${d.label}`}
              className={`${chipClass(isSelected)} min-h-[2.75rem] justify-center active:opacity-70`}>
              <Text className={chipTextClass(isSelected)}>{d.label}</Text>
            </Pressable>
          );
        })}

        <View className="mx-0.5 h-4 w-px self-center bg-border" />

        {/* Status filters */}
        {TRANSACTION_STATUSES.map((s) => {
          const isSelected = filters.status === s.value;
          return (
            <Pressable
              key={`status-${s.value}`}
              onPress={() => onStatusChange(s.value)}
              hitSlop={chipHitSlop}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`Filter by status ${s.label}`}
              className={`${chipClass(isSelected)} min-h-[2.75rem] justify-center active:opacity-70`}>
              <Text className={chipTextClass(isSelected)}>{s.label}</Text>
            </Pressable>
          );
        })}

        {/* Clear Filters Reset Button */}
        {hasActiveFilters && (
          <>
            <View className="mx-0.5 h-4 w-px self-center bg-border" />
            <Pressable
              onPress={onClearFilters}
              hitSlop={chipHitSlop}
              accessibilityRole="button"
              className="min-h-[2.25rem] flex-row items-center rounded-full bg-danger-soft px-4 active:opacity-80">
              <Icon as={RotateCcw} size={14} className="me-1 text-danger" />
              <Text className="text-xs font-bold text-danger">Reset</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
};

export default TransactionFiltersBar;
