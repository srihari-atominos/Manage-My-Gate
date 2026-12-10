import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { CalendarDays, ChevronDown, X } from 'lucide-react-native';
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

  const open = () => {
    if (disabled) return;
    if (onOpenFilter) onOpenFilter();
    else setInternalSheetOpen(true);
  };

  return (
    <View className="mb-4 flex-row items-center gap-2">
      <Pressable
        disabled={disabled}
        onPress={open}
        className="h-12 flex-1 flex-row items-center rounded-2xl border border-border/60 bg-card px-4 active:opacity-80"
        accessibilityRole="button"
        accessibilityLabel={`Showing ${selectedPeriod}, ${formatRangeLabel(selectedPeriod)}. Tap to change.`}>
        <Icon as={CalendarDays} size={16} className="me-2.5 text-primary" />
        <Text className="text-sm font-semibold text-foreground">{selectedPeriod}</Text>
        <Text className="ms-2 flex-1 text-xs text-muted-foreground" numberOfLines={1}>
          {formatRangeLabel(selectedPeriod)}
        </Text>
        <Icon as={ChevronDown} size={16} className="text-muted-foreground" />
      </Pressable>

      {isFiltered ? (
        <Pressable
          disabled={disabled}
          onPress={() => onSelectPeriod('This Month')}
          className="h-12 w-12 items-center justify-center rounded-2xl border border-border/60 bg-card active:opacity-80"
          accessibilityRole="button"
          accessibilityLabel="Back to this month">
          <Icon as={X} size={16} className="text-muted-foreground" />
        </Pressable>
      ) : null}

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
