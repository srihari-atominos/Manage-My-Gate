import React from 'react';
import { View } from 'react-native';
import { useRouter } from '@/src/utils/safeRouter';
import { Text } from '@/components/ui/text';
import * as LucideIcons from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { AdaptiveGrid } from '@/components/ds/AdaptiveGrid';
import { PressableScale } from '@/lib/theme/motion';
import { useTheme } from '@/lib/theme/useTheme';
import { useResponsive } from '@/lib/theme/responsive';

export interface QuickNavItem {
  id: string;
  name: string;
  keywords?: string[];
  route: string;
  iconName: string;
  colorBg: string;
  colorIcon: string;
}

export interface ComplaintQuickNavHubProps {
  searchQuery?: string;
  badgeCounts?: any;
  onFeedbackPress?: () => void;
}

export function ComplaintQuickNavHub({ searchQuery = '', onFeedbackPress }: ComplaintQuickNavHubProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const responsive = useResponsive();

  const navItems: QuickNavItem[] = [
    {
      id: 'feature_complaints_raise_ticket_name',
      name: 'Raise Ticket',
      keywords: ['raise', 'create', 'new', 'ticket', 'report', 'issue', 'complaint', 'upkeep'],
      route: '/(resident)/complaints/raise-ticket',
      iconName: 'PlusCircle',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primaryInk,
    },
    {
      id: 'feature_complaints_track_requests_name',
      name: 'My Tickets',
      keywords: ['my', 'tickets', 'track', 'status', 'list', 'history', 'complaints', 'upkeep'],
      route: '/(resident)/complaints/my-tickets',
      iconName: 'Search',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primaryInk,
    },
    {
      id: 'feature_complaints_complaint_management_name',
      name: 'Management',
      keywords: ['management', 'admin', 'kanban', 'board', 'queue', 'upkeep', 'staff'],
      route: '/(resident)/complaints/manage',
      iconName: 'Kanban',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primaryInk,
    },
    {
      id: 'staff_vendors',
      name: 'Staff & Vendors',
      keywords: ['staff', 'vendors', 'technician', 'roster', 'contacts', 'directory', 'upkeep', 'maintenance', 'worker', 'crew'],
      route: '/(resident)/complaints/staff',
      iconName: 'Users',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primaryInk,
    },
    {
      id: 'assignee_queue',
      name: 'Assignee Queue',
      keywords: ['assignee', 'queue', 'tasks', 'staff', 'technician', 'work orders', 'assigned'],
      route: '/(resident)/complaints/assignee',
      iconName: 'ClipboardList',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primaryInk,
    },
    {
      id: 'community_issue_reports',
      name: 'Issue Reports',
      keywords: ['issue', 'reports', 'resident', 'bug', 'inquiry', 'report an issue'],
      route: '/(resident)/complaints/issue-reports',
      iconName: 'AlertCircle',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primaryInk,
    },
  ];

  const filteredItems = navItems.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    const translated = t(item.id, item.name);
    const matchName = item.name.toLowerCase().includes(q) || translated.toLowerCase().includes(q);
    const matchId = item.id.toLowerCase().includes(q);
    const matchKeywords = item.keywords ? item.keywords.some((k) => k.toLowerCase().includes(q)) : false;
    return matchName || matchId || matchKeywords;
  });

  const columns = responsive.columns({ phone: 3, tablet: 4, tabletLandscape: 6 });
  const tileClass =
    'min-h-[6.5rem] items-center justify-center rounded-2xl bg-card border border-border p-3 shadow-xs';
  const tileLabelClass = 'text-center text-2xs font-semibold text-foreground';

  return (
    <View className="mb-6">
      <Text className="mb-3 mt-1 text-2xs font-bold uppercase tracking-wider text-muted-foreground">
        {t('complaints_maintenance_features', 'Complaints & Maintenance Features')}
      </Text>

      {filteredItems.length > 0 ? (
        <AdaptiveGrid columns={columns}>
          {filteredItems.map((item) => {
            const IconComp = (LucideIcons as Record<string, any>)[item.iconName] || LucideIcons.Circle;
            const displayName = t(item.id, item.name);

            return (
              <PressableScale
                key={item.id}
                onPress={() => router.navigate(item.route as any)}
                accessibilityRole="button"
                accessibilityLabel={displayName}
                className={tileClass}
              >
                <View className={`mb-2 h-11 w-11 items-center justify-center rounded-full ${item.colorBg}`}>
                  <IconComp size={20} color={item.colorIcon} />
                </View>

                <Text className={tileLabelClass} numberOfLines={2}>
                  {displayName}
                </Text>
              </PressableScale>
            );
          })}

          {onFeedbackPress && (!searchQuery.trim() || 'feedback'.includes(searchQuery.toLowerCase())) ? (
            <PressableScale
              key="feedback"
              onPress={onFeedbackPress}
              accessibilityRole="button"
              accessibilityLabel={t('feedback', 'Feedback')}
              className={tileClass}
            >
              <View className="mb-2 h-11 w-11 items-center justify-center rounded-full bg-danger-soft">
                <LucideIcons.MessageSquare size={20} color={colors.danger} />
              </View>

              <Text className={tileLabelClass} numberOfLines={2}>
                {t('feedback', 'Feedback')}
              </Text>
            </PressableScale>
          ) : null}
        </AdaptiveGrid>
      ) : (
        <View className="items-center justify-center rounded-2xl bg-muted p-6">
          <Text className="text-center text-xs font-medium text-muted-foreground">
            {t('no_matching_features', `No feature found for "${searchQuery}"`)}
          </Text>
        </View>
      )}
    </View>
  );
}

export default ComplaintQuickNavHub;
