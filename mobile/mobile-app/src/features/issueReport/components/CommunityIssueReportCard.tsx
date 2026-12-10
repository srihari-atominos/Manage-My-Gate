import React from 'react';
import { View } from 'react-native';
import dayjs from 'dayjs';
import { Text } from '@/components/ui/text';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Icon } from '@/components/ui/icon';
import { Paperclip, Calendar, User, ChevronRight, Bug, Sparkles, HelpCircle } from 'lucide-react-native';
import { PressableScale } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { IssueReportItem } from '../types/issueReport.types';
import { REPORT_TYPES, FEATURE_MODULES } from '../constants/issueReport.constants';

export interface CommunityIssueReportCardProps {
  report: IssueReportItem;
  onPress: () => void;
}

export function CommunityIssueReportCard({ report, onPress }: CommunityIssueReportCardProps) {
  const reportNumber = report.reportNumber || 'NAH-000000';
  const title = report.title || 'Untitled Report';
  const reporterName = report.reporter?.name || report.reporter?.email || 'Resident';
  const featureLabel = report.feature
    ? FEATURE_MODULES[report.feature] || report.feature
    : 'General';
  const hasAttachments = Array.isArray(report.attachments) && report.attachments.length > 0;
  const formattedDate = report.createdAt
    ? dayjs(report.createdAt).format('MMM DD, YYYY • hh:mm A')
    : '—';

  const typeConfig = report.reportType && REPORT_TYPES[report.reportType]
    ? REPORT_TYPES[report.reportType]
    : { label: report.reportType || 'Other', color: 'neutral' as const };

  const typeTint =
    report.reportType === 'BUG'
      ? { icon: Bug, bg: 'bg-danger-soft', text: 'text-danger' }
      : report.reportType === 'FEATURE_REQUEST'
      ? { icon: Sparkles, bg: 'bg-info-soft', text: 'text-info' }
      : { icon: HelpCircle, bg: 'bg-muted', text: 'text-muted-foreground' };

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${reportNumber}: ${title}`}
      className="rounded-2xl bg-card border border-border/60 p-4 shadow-xs"
    >
      {/* Header Row: type icon, title, report # */}
      <View className="flex-row items-start gap-3">
        <View className={cn('h-11 w-11 shrink-0 items-center justify-center rounded-full', typeTint.bg)}>
          <Icon as={typeTint.icon} size={20} className={typeTint.text} />
        </View>

        <View className="min-w-0 flex-1">
          <Text className="text-sm font-bold text-foreground" numberOfLines={2}>
            {title}
          </Text>
          <Text className="mt-0.5 text-xs font-semibold text-primary-ink" numberOfLines={1}>
            {reportNumber}
          </Text>
        </View>

        <Icon as={ChevronRight} size={16} className="mt-1 shrink-0 text-muted-foreground" />
      </View>

      {/* Badges: Type, Source, Feature Module Tag & Attachments */}
      <View className="mt-3 flex-row flex-wrap items-center gap-2">
        <StatusBadge variant={typeConfig.color} label={typeConfig.label} size="sm" />
        <StatusBadge variant="neutral" label="Source: Contact Support" size="sm" />
        <View className="rounded-md bg-muted px-2 py-0.5">
          <Text className="text-2xs font-semibold text-muted-foreground">{featureLabel}</Text>
        </View>

        {hasAttachments ? (
          <View className="flex-row items-center gap-1 rounded-md bg-secondary px-2 py-0.5">
            <Icon as={Paperclip} size={12} className="text-secondary-foreground" />
            <Text className="text-2xs font-semibold text-secondary-foreground">Attachment</Text>
          </View>
        ) : null}
      </View>

      {/* Footer Info: Reporter & Submitted Timestamp */}
      <View className="mt-3 flex-row flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-border/60 pt-3">
        <View className="min-w-[96px] flex-1 flex-row items-center gap-2">
          <Icon as={User} size={14} className="shrink-0 text-muted-foreground" />
          <Text className="min-w-0 flex-1 text-xs font-medium text-muted-foreground" numberOfLines={1}>
            {reporterName}
          </Text>
        </View>

        <View className="flex-row items-center gap-2">
          <Icon as={Calendar} size={14} className="text-muted-foreground" />
          <Text className="text-2xs font-medium text-muted-foreground">{formattedDate}</Text>
        </View>
      </View>
    </PressableScale>
  );
}

export default CommunityIssueReportCard;
