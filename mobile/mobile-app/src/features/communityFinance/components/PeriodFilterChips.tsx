import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { CalendarDays, ChevronDown, X, RotateCcw, Filter } from 'lucide-react-native';
import { type ReportingPeriod } from '../types';
import { getPeriodDateRange } from '../utils/financeFormatters';
import { FinancePeriodFilterSheet } from './FinancePeriodFilterSheet';

export interface PeriodFilterChipsProps {
  selectedPeriod: ReportingPeriod;
  onSelectPeriod: (period: ReportingPeriod) => void;
  disabled?: boolean;
  onOpenFilter?: () => void;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const formatDateDisplay = (dateStr: string): string => {
  const [y, m, d] = dateStr.split('-');
  const month = MONTHS[parseInt(m, 10) - 1];
  return month ? `${parseInt(d, 10)} ${month} ${y}` : dateStr;
};

const formatRangeLabel = (period: ReportingPeriod): string => {
  const { startDate, endDate } = getPeriodDateRange(period);
  if (!startDate || !endDate) return 'All records';
  if (startDate === endDate) return formatDateDisplay(startDate);
  return `${formatDateDisplay(startDate)} – ${formatDateDisplay(endDate)}`;
};

/**
 * A slim bar that says which dates the numbers below cover. Tap to change; "×" returns to this month.
 */
export const PeriodFilterChips: React.FC<PeriodFilterChipsProps> = ({
  selectedPeriod,
  onSelectPeriod,
  disabled = false,
  onOpenFilter,
}) => {
  const [internalSheetOpen, setInternalSheetOpen] = useState(false);
  const isFiltered = selectedPeriod !== 'This Month';
  const rangeText = formatRangeLabel(selectedPeriod);
  const handleOpenFilter = () => {
    if (disabled) return;
    if (onOpenFilter) {
      onOpenFilter();
    } else {
      setInternalSheetOpen(true);
    }
  };
  const handleReset = () => {
    if (disabled) return;
    onSelectPeriod('This Month');
  };

  const open = () => {
    if (disabled) return;
    if (onOpenFilter) onOpenFilter();
    else setInternalSheetOpen(true);
  };

  return (
    <View className="mb-4">
      <View className="flex-row items-center justify-between rounded-2xl bg-card border border-border/60 p-3 shadow-xs">
        {/* Left: Interactive Reporting Period Indicator */}
        <Pressable
          disabled={disabled}
          onPress={handleOpenFilter}
          accessibilityRole="button"
          accessibilityLabel={`Reporting Period: ${selectedPeriod}. ${rangeText}. Tap to filter.`}
          className="me-3 min-h-touch min-w-0 flex-1 justify-center active:opacity-80">
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
              Reporting Period
            </Text>
            {isFiltered && (
              <View className="rounded-full bg-primary/10 px-2 py-0.5">
                <Text className="text-micro font-bold uppercase text-primary-ink">Filtered</Text>
              </View>
            )}
          </View>

          <View className="mt-1 flex-row items-center">
            <Text className="shrink-0 text-sm font-semibold text-foreground">
              {selectedPeriod}
            </Text>
            <Text className="ms-2 flex-1 text-2xs font-medium text-muted-foreground" numberOfLines={1}>
              • {rangeText}
            </Text>
          </View>
        </Pressable>

        {/* Right: Actions (Reset + Filter Button with Filter Icon) */}
        <View className="shrink-0 flex-row items-center gap-2">
          {isFiltered && (
            <Pressable
              disabled={disabled}
              onPress={handleReset}
              accessibilityRole="button"
              accessibilityLabel="Reset period filter to default"
              className="min-h-touch flex-row items-center justify-center gap-1 rounded-full bg-muted px-3 active:opacity-80">
              <Icon as={RotateCcw} size={14} className="text-muted-foreground" />
              <Text className="text-2xs font-semibold text-muted-foreground">Reset</Text>
            </Pressable>
          )}

          <Pressable
            accessibilityState={{ selected: !!(isFiltered) }}
            disabled={disabled}
            onPress={handleOpenFilter}
            accessibilityRole="button"
            accessibilityLabel="Open reporting period filter"
            className={`min-h-touch flex-row items-center justify-center gap-2 rounded-full border px-4 active:opacity-80 ${
              isFiltered ? 'border-primary bg-primary' : 'border-border bg-card'
            }`}>
            <Icon as={Filter} size={16} className={isFiltered ? 'text-primary-foreground' : 'text-primary'} />
            <Text className={`text-xs font-semibold ${isFiltered ? 'text-primary-foreground' : 'text-foreground'}`}>
              Filter
            </Text>
            <Icon as={ChevronDown} size={14} className={isFiltered ? 'text-primary-foreground' : 'text-muted-foreground'} />
          </Pressable>
        </View>
      </View>

      {/* Internal Filter Sheet fallback when not controlled by parent */}
      {!onOpenFilter && (
        <FinancePeriodFilterSheet
          visible={internalSheetOpen}
          onClose={() => setInternalSheetOpen(false)}
          selectedPeriod={selectedPeriod}
          onSelectPeriod={onSelectPeriod}
        />
      )}
    </View>
  );
};

export const FinancePeriodFilterBar = PeriodFilterChips;
export default PeriodFilterChips;
