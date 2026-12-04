import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { ListCard } from '@/components/ui/ListCard';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Play, Edit, Trash2 } from 'lucide-react-native';

export interface AssessmentRuleCardProps {
  rule: {
    _id?: string;
    id?: string;
    name: string;
    type?: string;
    billingCycle?: string;
    isActive?: boolean;
    generationDay?: number | string;
    lastRunAt?: string | Date | null;
    lastBilledPeriod?: string | null;
    lastRunStats?: {
      created?: number;
      duplicatesSkipped?: number;
      totalTargeted?: number;
    };
    calculationMethod?: {
      type?: string;
      flatAmount?: number;
      ratePerSqFt?: number;
      tiers?: any[];
      tieredRates?: Record<string, any>;
    };
    targetScope?: {
      type?: string;
      scopeIds?: string[];
      targetRoleIds?: string[];
      targetRole?: string;
    };
  };
  onPress?: (rule: any) => void;
  onRun: (rule: any) => void;
  onEdit: (rule: any) => void;
  onDelete: (rule: any) => void;
  className?: string;
}

export function getCurrentPeriodString(billingCycle?: string): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');

  if (billingCycle === 'WEEKLY') {
    const target = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const dayNr = (target.getUTCDay() + 6) % 7;
    target.setUTCDate(target.getUTCDate() - dayNr + 3);
    const firstThursday = target.valueOf();
    target.setUTCMonth(0, 1);
    if (target.getUTCDay() !== 4) {
      target.setUTCMonth(0, 1 + ((4 - target.getUTCDay() + 7) % 7));
    }
    const weekNum = 1 + Math.ceil((firstThursday - target.valueOf()) / 604800000);
    const weekYear = new Date(firstThursday).getUTCFullYear();
    return `${weekYear}-W${String(weekNum).padStart(2, '0')}`;
  }
  if (billingCycle === 'QUARTERLY') {
    const quarter = Math.floor(now.getUTCMonth() / 3) + 1;
    return `${year}-Q${quarter}`;
  }
  return `${year}-${month}`;
}

export const AssessmentRuleCard: React.FC<AssessmentRuleCardProps> = ({
  rule,
  onPress,
  onRun,
  onEdit,
  onDelete,
  className = '',
}) => {
  const calcType = rule.calculationMethod?.type || 'FLAT_RATE';
  const rateDisplay =
    calcType === 'PER_SQ_FT'
      ? `₹${rule.calculationMethod?.ratePerSqFt || 0} / sq.ft`
      : calcType === 'TIERED_BHK'
      ? 'Tiered Rates by BHK'
      : `₹${(rule.calculationMethod?.flatAmount || 0).toLocaleString('en-IN')} Flat`;

  const currentPeriod = getCurrentPeriodString(rule.billingCycle);
  const isCurrentPeriodBilled = Boolean(rule.lastBilledPeriod && rule.lastBilledPeriod === currentPeriod);

  return (
    <ListCard
      title={rule.name}
      subtitle={`${rule.billingCycle || 'MONTHLY'} • ${rule.type || 'RECURRING'}`}
      leftIcon="Sliders"
      leftIconBgColor="bg-primary/10"
      onPress={() => onPress && onPress(rule)}
      status={{
        label: rule.isActive !== false ? 'ACTIVE' : 'INACTIVE',
        variant: rule.isActive !== false ? 'success' : 'neutral',
      }}
      className={className}
    >
      {/* Calculation Formula & Run Status Details */}
      <View className="my-2 rounded-xl bg-muted px-3 py-1">
        <View className="flex-row items-center justify-between gap-3 py-2">
          <Text className="text-xs font-medium text-muted-foreground">Calculation Method:</Text>
          <Text className="min-w-0 shrink text-right text-xs font-semibold text-foreground" numberOfLines={1}>
            {calcType.replace(/_/g, ' ')}
          </Text>
        </View>
        <View className="h-px bg-border" />
        <View className="flex-row items-center justify-between gap-3 py-2">
          <Text className="text-xs font-medium text-muted-foreground">Assessment Rate:</Text>
          <Text className="min-w-0 shrink text-right text-sm font-bold text-foreground" numberOfLines={1}>
            {rateDisplay}
          </Text>
        </View>
        <View className="h-px bg-border" />
        <View className="flex-row items-center justify-between gap-3 py-2">
          <Text className="text-xs font-medium text-muted-foreground">Generation Day:</Text>
          <Text className="min-w-0 shrink text-right text-xs font-semibold text-foreground" numberOfLines={1}>
            Day {rule.generationDay || '1'} of month
          </Text>
        </View>
        <View className="h-px bg-border" />

        {/* Last run & cycle status */}
        <View className="py-2">
          {isCurrentPeriodBilled ? (
            <View className="flex-row items-center justify-between gap-3">
              <Text className="min-w-0 flex-1 text-xs font-bold text-success" numberOfLines={1}>
                ✅ Billed for {currentPeriod}
              </Text>
              <Text className="text-2xs font-semibold text-success">
                {rule.lastRunStats?.created !== undefined ? `${rule.lastRunStats.created} Invoices` : 'Completed'}
              </Text>
            </View>
          ) : rule.lastBilledPeriod ? (
            <View className="flex-row items-center justify-between gap-3">
              <Text className="min-w-0 flex-1 text-xs font-medium text-muted-foreground" numberOfLines={1}>
                Last Run: <Text className="text-xs font-bold text-foreground">{rule.lastBilledPeriod}</Text>
              </Text>
              <View className="rounded-full bg-warning-soft px-2.5 py-1">
                <Text className="text-2xs font-bold text-warning">
                  {currentPeriod} Pending
                </Text>
              </View>
            </View>
          ) : (
            <View className="flex-row items-center justify-between gap-3">
              <Text className="min-w-0 flex-1 text-xs font-medium text-muted-foreground" numberOfLines={1}>
                Status: <Text className="text-xs font-bold text-foreground">Never Run</Text>
              </Text>
              <View className="rounded-full bg-card px-2.5 py-1">
                <Text className="text-2xs font-semibold text-muted-foreground">
                  {currentPeriod} Ready
                </Text>
              </View>
            </View>
          )}
        </View>
      </View>

      {/* Action CTAs */}
      <View className="mt-1 flex-row gap-2">
        <Button
          variant={isCurrentPeriodBilled ? 'secondary' : 'default'}
          size="sm"
          className="flex-1"
          leftIcon={Play}
          onPress={() => onRun(rule)}
          accessibilityRole="button"
          accessibilityLabel={`Run billing for ${rule.name}`}
        >
          {isCurrentPeriodBilled ? 'Re-run Billing' : 'Run Billing'}
        </Button>

        <Button
          variant="outline"
          size="sm"
          className="w-touch px-0"
          onPress={() => onEdit(rule)}
          accessibilityRole="button"
          accessibilityLabel={`Edit assessment rule ${rule.name}`}
        >
          <Icon as={Edit} size={16} className="text-foreground" />
        </Button>

        <Button
          variant="destructive-outline"
          size="sm"
          className="w-touch px-0"
          onPress={() => onDelete(rule)}
          accessibilityRole="button"
          accessibilityLabel={`Delete assessment rule ${rule.name}`}
        >
          <Icon as={Trash2} size={16} className="text-danger" />
        </Button>
      </View>
    </ListCard>
  );
};

export default AssessmentRuleCard;

