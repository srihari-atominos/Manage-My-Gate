import React, { useState } from 'react';
import { View, Pressable, ActivityIndicator } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { FileDown, FileSpreadsheet, FileText, CheckCircle2, Filter, Layers } from 'lucide-react-native';
import { useTheme } from '@/lib/theme/useTheme';
import { type ExportFormat, type TransactionFilters } from '../types';

export type { ExportFormat } from '../types';

export interface FinanceExportSheetProps {
  visible: boolean;
  onClose: () => void;
  filters?: Partial<TransactionFilters>;
  activeFilters?: Partial<TransactionFilters>;
  totalRecords?: number;
  onGenerateExport: (format: ExportFormat) => Promise<void>;
  isExporting?: boolean;
  isLoading?: boolean;
}

interface FormatOption {
  id: ExportFormat;
  title: string;
  badge: string;
  description: string;
  icon: any;
  tileClassName: string;
  iconClassName: string;
}

const FORMAT_OPTIONS: FormatOption[] = [
  {
    id: 'csv',
    title: 'CSV Spreadsheet',
    badge: '.csv',
    description: 'Download the filtered transactions as a spreadsheet-compatible CSV file.',
    icon: FileDown,
    tileClassName: 'bg-info-soft',
    iconClassName: 'text-info',
  },
  {
    id: 'xlsx',
    title: 'Microsoft Excel',
    badge: '.xlsx',
    description: 'Download a detailed financial workbook with transaction records, summaries, and charts.',
    icon: FileSpreadsheet,
    tileClassName: 'bg-success-soft',
    iconClassName: 'text-success',
  },
  {
    id: 'pdf',
    title: 'Financial PDF Report',
    badge: '.pdf',
    description: 'Download a formatted financial report with financial summaries, charts, graphs, and transaction details.',
    icon: FileText,
    tileClassName: 'bg-warning-soft',
    iconClassName: 'text-warning',
  },
];

export const FinanceExportSheet: React.FC<FinanceExportSheetProps> = ({
  visible,
  onClose,
  filters,
  activeFilters,
  totalRecords,
  onGenerateExport,
  isExporting,
  isLoading,
}) => {
  const { colors } = useTheme();
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('xlsx');

  const safeFilters: TransactionFilters = {
    period: filters?.period || activeFilters?.period || 'This Month',
    type: filters?.type || activeFilters?.type || 'all',
    domain: filters?.domain || activeFilters?.domain || 'ALL',
    status: filters?.status || activeFilters?.status || 'ALL',
    search: filters?.search || activeFilters?.search || '',
    startDate: filters?.startDate || activeFilters?.startDate,
    endDate: filters?.endDate || activeFilters?.endDate,
  };

  const effectiveIsExporting = Boolean(isExporting || isLoading);

  const hasCustomFilters = Boolean(
    safeFilters.search ||
    (safeFilters.type && safeFilters.type !== 'all') ||
    (safeFilters.domain && safeFilters.domain !== 'ALL') ||
    (safeFilters.status && safeFilters.status !== 'ALL')
  );

  const handleGenerate = async () => {
    if (effectiveIsExporting) return;
    await onGenerateExport(selectedFormat);
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Export Financial Records">
      <View className="gap-4 p-4">
        {/* 1. Active Filters & Scope Summary */}
        <View className="rounded-2xl bg-muted p-4">
          <View className="mb-2 flex-row items-center justify-between gap-2">
            <View className="min-w-0 flex-1 flex-row items-center gap-1.5">
              <Icon as={hasCustomFilters ? Filter : Layers} size={16} className="text-primary" />
              <Text numberOfLines={1} className="flex-1 text-xs font-semibold text-foreground">
                {hasCustomFilters ? 'Active Filter Scope' : 'Export Scope'}
              </Text>
            </View>
            {totalRecords !== undefined ? (
              <View className="rounded-full bg-primary/10 px-2 py-0.5">
                <Text className="text-2xs font-bold text-primary-ink">
                  {totalRecords} {totalRecords === 1 ? 'Record' : 'Records'}
                </Text>
              </View>
            ) : (
              <View className="rounded-full bg-primary/10 px-2 py-0.5">
                <Text className="text-2xs font-bold text-primary-ink">
                  All Matching
                </Text>
              </View>
            )}
          </View>

          <View className="mt-1 flex-row flex-wrap gap-1.5">
            {/* Period Badge */}
            <View className="max-w-full flex-row items-center gap-1 rounded-full bg-card px-2.5 py-1">
              <Text className="text-2xs font-medium text-muted-foreground">Period:</Text>
              <Text className="text-2xs font-bold text-foreground">
                {safeFilters.period}
              </Text>
            </View>

            {/* Type Badge */}
            {safeFilters.type !== 'all' && (
              <View className="max-w-full flex-row items-center gap-1 rounded-full bg-card px-2.5 py-1">
                <Text className="text-2xs font-medium text-muted-foreground">Flow:</Text>
                <Text className="text-2xs font-bold text-foreground">
                  {safeFilters.type === 'income' ? 'Inflows' : 'Outflows'}
                </Text>
              </View>
            )}

            {/* Domain Badge */}
            {safeFilters.domain !== 'ALL' && (
              <View className="max-w-full flex-row items-center gap-1 rounded-full bg-card px-2.5 py-1">
                <Text className="text-2xs font-medium text-muted-foreground">Source:</Text>
                <Text className="text-2xs font-bold text-foreground">
                  {safeFilters.domain}
                </Text>
              </View>
            )}

            {/* Status Badge */}
            {safeFilters.status !== 'ALL' && (
              <View className="max-w-full flex-row items-center gap-1 rounded-full bg-card px-2.5 py-1">
                <Text className="text-2xs font-medium text-muted-foreground">Status:</Text>
                <Text className="text-2xs font-bold text-foreground">
                  {safeFilters.status}
                </Text>
              </View>
            )}

            {/* Search Badge */}
            {Boolean(safeFilters.search) && (
              <View className="max-w-full flex-row items-center gap-1 rounded-full bg-card px-2.5 py-1">
                <Text className="text-2xs font-medium text-muted-foreground">Query:</Text>
                <Text className="shrink text-2xs font-bold text-foreground" numberOfLines={1}>
                  "{safeFilters.search}"
                </Text>
              </View>
            )}

            {/* Date Range if set */}
            {Boolean(safeFilters.startDate && safeFilters.endDate) && (
              <View className="max-w-full flex-row items-center gap-1 rounded-full bg-card px-2.5 py-1">
                <Text className="text-2xs font-medium text-muted-foreground">Dates:</Text>
                <Text className="text-2xs font-bold text-foreground">
                  {safeFilters.startDate} to {safeFilters.endDate}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* 2. Format Selection Cards */}
        <Text className="text-xs font-semibold text-foreground">
          Select Export Format
        </Text>

        <View className="gap-3">
          {FORMAT_OPTIONS.map((opt) => {
            const isSelected = selectedFormat === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() => setSelectedFormat(opt.id)}
                disabled={isExporting}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`Select ${opt.title} format`}
                className={`flex-row items-start gap-3 rounded-2xl border p-4 active:opacity-80 ${
                  isSelected ? 'border-primary bg-primary/10' : 'border-border bg-card'
                }`}>
                {/* Format Icon */}
                <View className={`h-11 w-11 items-center justify-center rounded-xl ${opt.tileClassName}`}>
                  <Icon as={opt.icon} size={20} className={opt.iconClassName} />
                </View>

                {/* Details */}
                <View className="min-w-0 flex-1">
                  <View className="mb-0.5 flex-row items-center justify-between gap-2">
                    <Text numberOfLines={1} className="min-w-0 flex-1 text-sm font-semibold text-foreground">
                      {opt.title}
                    </Text>
                    <View className="rounded-md bg-muted px-2 py-0.5">
                      <Text className="text-2xs font-bold text-foreground">
                        {opt.badge}
                      </Text>
                    </View>
                  </View>
                  <Text className="text-xs font-medium text-muted-foreground">
                    {opt.description}
                  </Text>
                </View>

                {/* Radio check */}
                <View className="ms-1 mt-0.5">
                  {isSelected ? (
                    <Icon as={CheckCircle2} size={20} className="text-primary" />
                  ) : (
                    <View className="h-5 w-5 rounded-full border border-input" />
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* 3. Empty data notice if 0 records */}
        {totalRecords === 0 && (
          <View className="rounded-xl border border-info/20 bg-info-soft p-3">
            <Text className="text-xs font-medium text-foreground">
              {hasCustomFilters
                ? 'No transactions match the selected filters. Export will generate a statement for this scope.'
                : 'No cash transactions recorded for this period. Export will generate a statement showing opening balance, dues, and financial summary.'}
            </Text>
          </View>
        )}

        {/* 4. Action Buttons */}
        <View className="gap-2 pt-2">
          <Button
            variant="default"
            onPress={handleGenerate}
            disabled={effectiveIsExporting}
            className="w-full flex-row items-center justify-center gap-2">
            {effectiveIsExporting ? (
              <>
                <ActivityIndicator size="small" color={colors.onPrimary} />
                <Text className="text-sm font-bold text-primary-foreground">
                  Generating {selectedFormat.toUpperCase()} Report...
                </Text>
              </>
            ) : (
              <>
                <Icon as={FileDown} size={18} className="text-primary-foreground" />
                <Text className="text-sm font-bold text-primary-foreground">
                  Generate {selectedFormat.toUpperCase()} Export
                </Text>
              </>
            )}
          </Button>

          <Button
            variant="outline"
            onPress={onClose}
            disabled={effectiveIsExporting}
            className="w-full">
            <Text className="text-sm font-bold text-foreground">Cancel</Text>
          </Button>
        </View>
      </View>
    </BottomSheet>
  );
};

export default FinanceExportSheet;
