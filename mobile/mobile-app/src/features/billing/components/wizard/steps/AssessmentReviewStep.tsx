import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DetailSection } from '@/components/ui/DetailSection';
import { DetailRow } from '@/components/ui/DetailRow';
import { Icon } from '@/components/ui/icon';
import { ShieldCheck } from 'lucide-react-native';

interface AssessmentReviewStepProps {
  name: string;
  type: string;
  billingCycle: string;
  genDayOption: string;
  customDay: string;
  selectedDays: number[];
  triggerMode: string;
  scheduledDate: string;
  scheduledTime: string;
  collectionMethod: string;
  totalInstallments: string;
  calcMethod: string;
  flatAmount: string;
  ratePerSqFt: string;
  tieredRates: Record<string, string>;
  scopeType: string;
  checkedRoles: string[];
  roleNamesMap: Record<string, string>;
  selectedIds: string[];
  selectedUnitTypes: string[];
}

export const AssessmentReviewStep: React.FC<AssessmentReviewStepProps> = ({
  name,
  type,
  billingCycle,
  genDayOption,
  customDay,
  selectedDays,
  triggerMode,
  scheduledDate,
  scheduledTime,
  collectionMethod,
  totalInstallments,
  calcMethod,
  flatAmount,
  ratePerSqFt,
  tieredRates,
  scopeType,
  checkedRoles,
  roleNamesMap,
  selectedIds,
  selectedUnitTypes,
}) => {
  const isCapitalRepair = type === 'CAPITAL_REPAIR';
  const isOneTime = type === 'ONE_TIME' || (isCapitalRepair && collectionMethod === 'LUMP_SUM');
  const isRecurring = type === 'RECURRING' || (isCapitalRepair && collectionMethod === 'INSTALLMENT');

  const generationDayDisplay =
    genDayOption === 'FIRST'
      ? '1st Day of Month'
      : genDayOption === 'LAST'
      ? 'Last Day of Month'
      : `Day ${customDay || '1'} of Month`;

  const calcRateDisplay =
    calcMethod === 'FLAT_RATE'
      ? `₹${Number(flatAmount || 0).toLocaleString('en-IN')} Flat per Unit`
      : calcMethod === 'PER_SQ_FT'
      ? `₹${ratePerSqFt || 0} / sq.ft.`
      : 'Tiered BHK Rates Configured';

  const roleLabels = checkedRoles.map((id) => roleNamesMap[id] || 'Resident Role').join(', ');

  return (
    <View className="gap-4">
      <View className="flex-row items-center gap-2.5 rounded-xl border border-success/20 bg-success-soft p-3">
        <Icon as={ShieldCheck} size={16} className="shrink-0 text-success" />
        <Text className="flex-1 text-xs font-semibold text-foreground">
          Review your assessment calculation rules and target scope before creating.
        </Text>
      </View>

      {/* Main Review Summary */}
      <View className="gap-3">
        <View className="flex-row items-start justify-between gap-3 rounded-2xl bg-navy p-4">
          <View className="min-w-0 flex-1">
            <Text className="text-lg font-bold tracking-tight text-navy-foreground" numberOfLines={2}>
              {name}
            </Text>
            <Text className="mt-0.5 text-xs font-medium text-navy-foreground/70">
              {type} • {isOneTime ? 'AD_HOC' : billingCycle}
            </Text>
          </View>
          <StatusBadge label="READY TO CREATE" variant="success" dot />
        </View>

        {/* Section 1: Schedule Summary */}
        <DetailSection title="Schedule & Frequency" iconName="Calendar">
          <DetailRow label="Assessment Type" value={type} />
          {isRecurring && (
            <>
              <DetailRow label="Billing Cycle" value={billingCycle} />
              {billingCycle === 'WEEKLY' ? (
                <DetailRow
                  label="Generation Days"
                  value={
                    selectedDays.length > 0
                      ? `Every ${selectedDays
                          .map((d) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d])
                          .filter(Boolean)
                          .join(', ')}`
                      : 'Every Monday'
                  }
                />
              ) : (
                <DetailRow label="Generation Day" value={generationDayDisplay} />
              )}
            </>
          )}

          {isOneTime && (
            <>
              <DetailRow label="Trigger Mode" value={triggerMode} />
              {triggerMode === 'SCHEDULED' && (
                <DetailRow
                  label="Scheduled Date & Time"
                  value={`${scheduledDate} at ${scheduledTime}`}
                />
              )}
            </>
          )}

          {isCapitalRepair && (
            <>
              <DetailRow label="Collection Method" value={collectionMethod} />
              {collectionMethod === 'INSTALLMENT' && (
                <DetailRow label="Total Installments" value={`${totalInstallments} Months`} />
              )}
            </>
          )}
        </DetailSection>

        {/* Section 2: Calculation Summary */}
        <DetailSection title="Calculation Formula" iconName="Calculator">
          <DetailRow label="Formula Type" value={calcMethod.replace(/_/g, ' ')} />
          <DetailRow label="Assessment Rate" value={calcRateDisplay} />
        </DetailSection>

        {/* Section 3: Target Scope & Roles Summary */}
        <DetailSection title="Target Scope & Audience" iconName="Users">
          <DetailRow label="Target Scope" value={scopeType.replace(/_/g, ' ')} />
          {scopeType === 'UNIT_TYPE' && (
            <DetailRow label="Selected Unit Types" value={selectedUnitTypes.join(', ') || 'None'} />
          )}
          {['VILLA_BLOCK', 'SPECIFIC_UNITS', 'SPECIFIC_USERS'].includes(scopeType) && (
            <DetailRow label="Selected Scope Items" value={`${selectedIds.length} Selected`} />
          )}
          <DetailRow label="Charge To Roles" value={roleLabels || 'All Resident Roles'} />
        </DetailSection>
      </View>
    </View>
  );
};

export default AssessmentReviewStep;
