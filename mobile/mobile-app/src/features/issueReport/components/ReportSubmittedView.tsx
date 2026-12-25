import React from 'react';
import { View, ScrollView } from 'react-native';
import Animated from 'react-native-reanimated';
import { CheckCircle2 } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { EnterView, enter } from '@/lib/theme';
import { Button } from '@/components/common/Button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useTranslation } from '@/src/utils/i18n';
import {
  ReportType,
  FeatureModule,
  REPORT_TYPE_OPTIONS,
  FEATURE_MODULE_OPTIONS,
} from '../constants/issueReport.constants';

export interface ReportSubmittedViewProps {
  reportNumber: string;
  createdAt: string;
  reportType: ReportType;
  feature: FeatureModule;
  title: string;
  onDone: () => void;
}

export const ReportSubmittedView: React.FC<ReportSubmittedViewProps> = ({
  reportNumber,
  createdAt,
  reportType,
  feature,
  title,
  onDone,
}) => {
  const { t } = useTranslation();

  const reportTypeLabel =
    REPORT_TYPE_OPTIONS.find((opt) => opt.value === reportType)?.label || reportType;

  const featureLabel =
    FEATURE_MODULE_OPTIONS.find((opt) => opt.value === feature)?.label || feature;

  const formattedDate = React.useMemo(() => {
    try {
      return new Date(createdAt).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return createdAt;
    }
  }, [createdAt]);

  // flexGrow with justifyContent, not a centred View: the column stays
  // centred while it fits, and starts scrolling once the detail rows and the
  // Done button no longer do — on a short phone they were cut off the bottom
  // with no way to reach them.
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 32 }}
      showsVerticalScrollIndicator={false}
    >
      <ResponsiveContainer size="form" className="items-center">
        {/* 1. Success Icon */}
        <Animated.View
          entering={enter.pop(0)}
          className="mb-5 h-20 w-20 items-center justify-center rounded-full bg-success-soft"
        >
          <Icon as={CheckCircle2} size={40} className="text-success" />
        </Animated.View>

        {/* 2. Heading & Subtitle */}
        <Text accessibilityRole="header" className="mb-2 text-center text-2xl font-bold tracking-tight text-foreground">
          {t('report_submitted_title', 'Report Submitted')}
        </Text>
        <Text className="mb-5 max-w-xs text-center text-sm font-medium text-muted-foreground">
          {t(
            'report_submitted_desc',
            'Thank you for helping us improve Nahom. Our technical team has received your report.'
          )}
        </Text>

        {/* 3. Generated Report Number Pill */}
        <View className="mb-6 rounded-full bg-primary/10 px-5 py-2">
          <Text className="text-sm font-bold text-primary-ink">
            {`${t('report_number_label', 'Report #')}: ${reportNumber}`}
          </Text>
        </View>

        {/* 4. Report Summary Card */}
        <EnterView index={1} className="mb-8 w-full rounded-3xl bg-card border border-border px-4 py-1 shadow-sm">
          <View className="flex-row items-center justify-between gap-3 border-b border-border py-3">
            <Text className="text-xs font-medium text-muted-foreground">
              {t('report_type_label', 'Report Type')}
            </Text>
            <StatusBadge
              label={reportTypeLabel}
              variant={reportType === 'BUG' ? 'danger' : reportType === 'FEATURE_REQUEST' ? 'info' : 'neutral'}
            />
          </View>

          <View className="flex-row items-center justify-between gap-3 border-b border-border py-3">
            <Text className="text-xs font-medium text-muted-foreground">
              {t('feature_module_label', 'Feature / Module')}
            </Text>
            <Text className="min-w-0 flex-1 text-end text-sm font-semibold text-foreground" numberOfLines={1}>
              {featureLabel}
            </Text>
          </View>

          <View className="flex-row items-center justify-between gap-3 border-b border-border py-3">
            <Text className="text-xs font-medium text-muted-foreground">
              {t('title_label', 'Title')}
            </Text>
            <Text className="min-w-0 flex-1 text-end text-sm font-semibold text-foreground" numberOfLines={1}>
              {title}
            </Text>
          </View>

          <View className="flex-row items-center justify-between gap-3 py-3">
            <Text className="text-xs font-medium text-muted-foreground">
              {t('submitted_at_label', 'Submitted At')}
            </Text>
            <Text className="min-w-0 flex-1 text-end text-xs font-semibold text-muted-foreground" numberOfLines={2}>
              {formattedDate}
            </Text>
          </View>
        </EnterView>

        {/* 5. Primary Action */}
        <EnterView index={2} className="w-full">
          <Button
            variant="primary"
            size="lg"
            onPress={onDone}
            accessibilityLabel={t('done', 'Done')}
          >
            {t('done', 'Done')}
          </Button>
        </EnterView>
      </ResponsiveContainer>
    </ScrollView>
  );
};

export default ReportSubmittedView;
