import React, { useEffect, useCallback, useMemo, useState } from 'react';
import { complaintService } from '@/src/features/complaints/services/complaintService';
import { View, ScrollView, RefreshControl, Alert, Platform } from 'react-native';
import { useRouter } from '@/src/utils/safeRouter';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { Text } from '@/components/ui/text';
import { KPIDashboardStrip } from '@/components/ui/KPIDashboardStrip';
import { type KPICardProps } from '@/components/ui/KPICard';
import { ActionGrid, type ActionGridItem } from '@/components/ui/ActionGrid';
import { SectionHeader } from '@/components/common/SectionHeader';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Button } from '@/components/ui/button';
import { HeaderActionButton } from '@/components/ui/HeaderActionButton';
import { SearchBar } from '@/components/forms/SearchBar';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { TextInput } from '@/components/forms/TextInput';
import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { Icon } from '@/components/ui/icon';
import { AdaptiveGrid } from '@/components/ds/AdaptiveGrid';
import { EnterView, PressableScale, useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { ComplaintsBannerCard } from '../components/ComplaintsBannerCard';
import { ComplaintCard } from '../components/ComplaintCard';
import { ComplaintDetailSheet } from '../components/ComplaintDetailSheet';
import { ComplaintTypeSheet } from '../components/ComplaintTypeSheet';
import { ResidentFeedbackSheet } from '../components/ResidentFeedbackSheet';
import { Rating } from '@/components/common/Rating';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { getFeedbackItems, getFeedbackTimestamp, hasTicketRating, isGeneralFeedbackTicket } from '../utils/complaintFeedback';
import { Complaint } from '../types';
import { useComplaints } from '../hooks/useComplaints';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { checkIsAdmin, getUserRoleName, isFeatureAllowedForUser } from '@/src/utils/rbac';
import amenityManagementService from '@/src/features/amenities/services/amenityManagementService';
import { ApiAmenityFacility } from '@/src/features/amenities/types/amenityApi.types';
import { useTranslation } from '@/src/utils/i18n';
import {
  Wrench,
  Plus,
  AlertTriangle,
  MessageSquare,
  Star,
} from 'lucide-react-native';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
const showAlert = (title: string, message: string) => {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.alert(`${title}: ${message}`);
  } else {
    Alert.alert(title, message);
  }
};

export function ComplaintDashboardScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { user } = useAuth();
  const {
    complaints,
    dashboardAnalytics,
    isLoading,
    error,
    fetchComplaints,
    fetchDashboardAnalytics,
    createComplaint,
    confirmCompletion,
    addComment,
    updateStatus,
    clearErrors,
  } = useComplaints();

  const [facilities, setFacilities] = useState<ApiAmenityFacility[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // Modals & Sheets State
  const [typeSheetOpen, setTypeSheetOpen] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);
  const [detailsSheetOpen, setDetailsSheetOpen] = useState(false);

  // General Community Feedback State
  const [showFeedbackSheet, setShowFeedbackSheet] = useState(false);
  const [showRatingsSheet, setShowRatingsSheet] = useState(false);
  const [generalFeedback, setGeneralFeedback] = useState('');
  const [feedbackError, setFeedbackError] = useState('');
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

  const canViewResidentFeedback = useMemo(() => {
    if (!user) return false;
    const roleLower = getUserRoleName(user).toLowerCase();
    return (
      checkIsAdmin(user) ||
      roleLower.includes('facility manager') ||
      roleLower.includes('facilitymanager') ||
      isFeatureAllowedForUser(
        { id: 'complaints_complaint_management', permission: 'complaints:complaint_management', categoryKey: 'complaints_helpdesk' },
        user
      ) ||
      isFeatureAllowedForUser(
        { id: 'complaints_dashboard', permission: 'complaints:dashboard', categoryKey: 'complaints_helpdesk' },
        user
      )
    );
  }, [user]);

  const loadData = useCallback(async () => {
    try {
      await Promise.all([
        fetchComplaints(),
        fetchDashboardAnalytics(),
        amenityManagementService
          .getFacilities({ page: 1, limit: 50 })
          .then((res) => {
            if (res?.data?.items) {
              setFacilities(res.data.items);
            }
          })
          .catch((err) => {
            console.warn('Failed to load facility maintenance notices:', err);
          }),
      ]);
    } catch (err) {
      console.warn('Error loading complaints dashboard data:', err);
    }
  }, [fetchComplaints, fetchDashboardAnalytics]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  const handleSelectCategory = (category: string) => {
    setTypeSheetOpen(false);
    router.navigate({
      pathname: '/(resident)/complaints/raise-ticket' as any,
      params: { category },
    });
  };

  // Facility Maintenance Outages & Backend Notices
  const maintenanceNotices = useMemo(() => {
    const notices: Array<{
      id: string;
      title: string;
      message: string;
      date: string;
      variant?: 'warning' | 'danger' | 'info';
    }> = [];

    // 1. Active Amenity Maintenance Statuses
    if (facilities && Array.isArray(facilities) && facilities.length > 0) {
      facilities.forEach((facility: ApiAmenityFacility) => {
        const statusRaw = String(facility.status || '').toUpperCase();
        if (statusRaw === 'MAINTENANCE') {
          const alreadyExists = notices.some((n) => n.title.includes(facility.name));
          if (!alreadyExists) {
            notices.push({
              id: `fac-maint-${facility._id}`,
              title: `${facility.name} Under Maintenance`,
              message: `The ${facility.name} is currently undergoing scheduled upkeep and temporary blackout.`,
              date: 'Active',
              variant: 'warning',
            });
          }
        }
      });
    }

    // 2. Backend System Facility Notices
    if (dashboardAnalytics?.notices && Array.isArray(dashboardAnalytics.notices)) {
      dashboardAnalytics.notices.forEach((n: any) => {
        notices.push({
          id: `backend-${n.id || Math.random()}`,
          title: n.title || 'Facility Maintenance Notice',
          message: n.message || n.description || 'Scheduled facility maintenance notice.',
          date: n.timestamp ? new Date(n.timestamp).toLocaleDateString() : 'Active Notice',
          variant: 'info',
        });
      });
    }

    return notices;
  }, [facilities, dashboardAnalytics]);

  const handleFeedbackSubmit = async () => {
    if (!generalFeedback.trim()) {
      setFeedbackError('Please enter your feedback remarks before submitting.');
      return;
    }
    setFeedbackError('');
    try {
      setIsSubmittingFeedback(true);
      await createComplaint({
        title: 'Resident Feedback & Suggestions',
        description: generalFeedback,
        category: 'Feedback',
        priority: 'Medium',
        department: 'Management',
        isEmergency: false,
      });
      showAlert('Feedback Submitted', 'Thank you! Your feedback has been sent to community management.');
      setGeneralFeedback('');
      setShowFeedbackSheet(false);
      loadData();
    } catch (err: any) {
      console.error('Failed to submit feedback:', err);
      showAlert('Error', err?.message || 'Failed to submit feedback.');
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  // The store holds one page of 10 tickets; the cards count every ticket the user can see.
  const [allTickets, setAllTickets] = useState<Complaint[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    complaintService
      .getAll({ page: 1, limit: 1000 })
      .then((res: any) => {
        const list = res?.data?.complaints ?? res?.complaints;
        if (!cancelled && Array.isArray(list)) setAllTickets(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [complaints]);
  const ticketsForCounts: Complaint[] = allTickets ?? complaints;

  const feedbackItems = useMemo(() => getFeedbackItems(ticketsForCounts), [ticketsForCounts]);

  // Dynamic KPI Calculations
  const openCount = useMemo(() => {
    return ticketsForCounts.filter((c: any) =>
      ['Submitted', 'Open', 'Waiting For Assignment', 'Waiting For Acceptance'].includes(c.status)
    ).length;
  }, [ticketsForCounts]);

  const inProgressCount = useMemo(() => {
    return ticketsForCounts.filter((c: any) =>
      ['Assigned', 'In Progress', 'Accepted'].includes(c.status)
    ).length;
  }, [ticketsForCounts]);

  const resolvedCount = useMemo(() => {
    return ticketsForCounts.filter((c: any) =>
      ['Closed', 'Completed', 'Resolved', 'Work Completed'].includes(c.status)
    ).length;
  }, [ticketsForCounts]);

  // Universal KPI Dashboard Strip Cards
  const complaintKpis: KPICardProps[] = [
    {
      title: t('open_tickets', 'Open Tickets'),
      value: String(openCount),
      iconName: 'AlertCircle',
      variant: openCount > 0 ? 'warning' : 'accent',
      trend: {
        direction: openCount > 0 ? 'up' : 'down',
        // No open tickets is the good outcome, however the arrow points.
        tone: openCount > 0 ? 'negative' : 'positive',
        value: openCount > 0 ? t('needs_action', 'Needs Action') : t('all_clear', 'All Clear'),
      },
    },
    {
      title: t('in_progress', 'In Progress'),
      value: String(inProgressCount),
      iconName: 'Wrench',
      // Brand tint, not a fourth hue: the trend chip already says
      // whether work is moving.
      variant: 'default',
      trend: {
        direction: 'up',
        value: inProgressCount > 0 ? t('active_work', 'Active Work') : t('none', 'None'),
      },
    },
    {
      title: t('resolved_tickets', 'Resolved'),
      value: String(resolvedCount),
      iconName: 'CheckCircle2',
      variant: 'success',
      trend: {
        direction: 'up',
        value: t('completed', 'Completed'),
      },
    },
  ];

  // Universal Quick Action Grid Items.
  // These are destinations, not statuses: they all take the ink tile the
  // dashboard uses, so six decorative pastels no longer read as six meanings.
  const complaintActions: ActionGridItem[] = [
    {
      id: 'my_tickets',
      name: t('my_tickets', 'My Tickets'),
      iconName: 'ClipboardList',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primaryInk,
      route: '/(resident)/complaints/my-tickets',
      badge: openCount > 0 ? openCount : undefined,
      badgeColor: 'bg-destructive',
    },
    {
      id: 'management',
      name: t('management', 'Management'),
      iconName: 'Kanban',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primaryInk,
      route: '/(resident)/complaints/manage',
    },
    {
      id: 'staff_vendors',
      name: t('staff_vendors', 'Staff Directory'),
      iconName: 'Users',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primaryInk,
      route: '/(resident)/complaints/staff',
    },
    {
      id: 'assignee_queue',
      name: t('work_orders', 'Work Orders'),
      iconName: 'Briefcase',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primaryInk,
      route: '/(resident)/complaints/assignee',
    },
    {
      id: 'community_issue_reports',
      name: t('issue_reports', 'Issue Reports'),
      iconName: 'AlertCircle',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primaryInk,
      route: '/(resident)/complaints/issue-reports',
    },
    {
      id: 'feedback',
      name: t('feedback', 'Feedback'),
      iconName: 'MessageSquare',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primaryInk,
      onPress: () => setShowFeedbackSheet(true),
    },
  ];

  // Filter complaints by Search Query
  const filteredComplaints = useMemo(() => {
    if (!searchQuery.trim()) return complaints;
    const q = searchQuery.toLowerCase().trim();
    return complaints.filter((item: Complaint) => {
      return (
        (item.title && item.title.toLowerCase().includes(q)) ||
        (item.category && item.category.toLowerCase().includes(q)) ||
        (item.complaintNumber && item.complaintNumber.toLowerCase().includes(q)) ||
        (item.status && item.status.toLowerCase().includes(q))
      );
    });
  }, [complaints, searchQuery]);

  const isInitialLoading =
    isLoading && !refreshing && !dashboardAnalytics && complaints.length === 0;

  return (
    <ScreenShell
      title={t('complaints_helpdesk', 'Complaints & Maintenance')}
      subtitle={t('complaints_subtext', 'Resident issue tickets, maintenance requests & work orders')}
      iconName="Wrench"
      scrollable={false}
      loading={isInitialLoading}
      error={error}
      onRetry={loadData}
      headerRight={
        <HeaderActionButton
          icon={Plus}
          // Short header label; 'raise_ticket' translates to "Raise Complaint Ticket", which made
          // the header very tall. skipTranslate stops Text translating it back to the long form.
          label={t('raise_ticket_short', 'Raise Ticket')}
          skipTranslate
          onPress={() => setTypeSheetOpen(true)}
          accessibilityLabel={t('raise_ticket', 'Raise Ticket')}
        />
      }
    >
      <ScrollView {...screenScrollProps}
        className="flex-1 bg-background"
        contentContainerClassName="p-4 tablet:px-6 pb-36 gap-4"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
        keyboardShouldPersistTaps="handled"
      >
        {error ? <ErrorBanner message={error} onDismiss={clearErrors} /> : null}

        {/* Complaints & Helpdesk High-Resolution Feature Banner */}
        <EnterView index={0}>
          <ComplaintsBannerCard showQuickPills={false} />
        </EnterView>

        {/* Master Search Bar */}
        <EnterView index={1}>
          <SearchBar
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={t(
              'search_complaints_placeholder',
              'Search tickets, staff, features, or upkeep...'
            )}
          />
        </EnterView>

        {/* Universal KPI Statistics Strip */}
        <EnterView index={2}>
          <KPIDashboardStrip cards={complaintKpis} />
        </EnterView>

        {/* Universal 3-Column ActionGrid */}
        <EnterView index={3}>
          <ActionGrid
            title={t('quick_actions', 'Quick Actions')}
            items={complaintActions}
            searchQuery={searchQuery}
          />
        </EnterView>

        {/* Facility Maintenance Outages & Notices Panel */}
        {maintenanceNotices.length > 0 ? (
          <EnterView index={4} className="rounded-3xl bg-card border border-border p-4 shadow-sm">
            <View className="mb-1 flex-row items-center gap-2">
              <View className="h-2 w-2 rounded-full bg-warning" />
              <Text accessibilityRole="header" className="min-w-0 flex-1 text-lg font-bold tracking-tight text-foreground">
                {t('facility_notices', 'Facility Upkeep Notices')}
              </Text>
            </View>

            {maintenanceNotices.slice(0, 2).map((notice, index, list) => (
              <View
                key={notice.id}
                className={cn(
                  'flex-row items-start gap-3 py-3',
                  index < list.length - 1 && 'border-b border-border'
                )}
              >
                <View
                  className={cn(
                    'h-11 w-11 shrink-0 items-center justify-center rounded-full',
                    notice.variant === 'danger'
                      ? 'bg-danger-soft'
                      : notice.variant === 'warning'
                      ? 'bg-warning-soft'
                      : 'bg-info-soft'
                  )}
                >
                  <Icon
                    as={AlertTriangle}
                    size={20}
                    className={
                      notice.variant === 'danger'
                        ? 'text-danger'
                        : notice.variant === 'warning'
                        ? 'text-warning'
                        : 'text-info'
                    }
                  />
                </View>
                <View className="min-w-0 flex-1">
                  <View className="mb-1 flex-row items-start justify-between gap-2">
                    <Text className="min-w-0 flex-1 text-sm font-bold leading-snug text-foreground">
                      {notice.title}
                    </Text>
                    <Text className="mt-0.5 shrink-0 text-2xs font-semibold text-muted-foreground">
                      {notice.date}
                    </Text>
                  </View>
                  <Text className="text-xs font-medium leading-snug text-muted-foreground">
                    {notice.message}
                  </Text>
                </View>
              </View>
            ))}
          </EnterView>
        ) : null}

        {/* Admin / Manager Ratings & Feedback Preview (Strict 3-Item Limit) */}
        {canViewResidentFeedback ? (
          <EnterView index={5} className="gap-3">
            <SectionHeader
              title={t('ratings_and_feedback', 'Ratings & Feedback')}
              actionLabel={feedbackItems.length > 0 ? `${t('view_all', 'View All')} (${feedbackItems.length})` : t('view_all', 'View All')}
              onAction={() => setShowRatingsSheet(true)}
              className="px-0 bg-transparent"
            />

            {feedbackItems.length === 0 ? (
              <View className="rounded-3xl border border-border bg-card p-4 shadow-sm">
                <EmptyState
                  icon={Star}
                  title={t('no_feedback_yet', 'No Feedback Submitted Yet')}
                  description={t(
                    'no_feedback_yet_desc',
                    'Service ratings from completed tickets and resident feedback will appear here.'
                  )}
                />
              </View>
            ) : (
              <AdaptiveGrid columns={{ phone: 1, tablet: 2, tabletLandscape: 3 }}>
                {feedbackItems.slice(0, 3).map((item: Complaint) => {
                  const rated = hasTicketRating(item);
                  const general = isGeneralFeedbackTicket(item);
                  const ratingValue = item.feedback?.overallRating || (item.feedback as any)?.rating || 0;
                  const message = item.feedback?.remarks || (general ? item.description : '');
                  const timestamp = getFeedbackTimestamp(item);

                  return (
                    <PressableScale
                      key={item._id}
                      onPress={() => {
                        setSelectedComplaint(item);
                        setDetailsSheetOpen(true);
                      }}
                      scaleTo={0.98}
                      accessibilityRole="button"
                      accessibilityLabel={item.title}
                      className="gap-2 rounded-2xl border border-border bg-card p-4 shadow-xs"
                    >
                      <View className="flex-row items-center justify-between gap-2">
                        <StatusBadge
                          label={general && !rated ? t('general_feedback', 'General Feedback') : t('service_rating', 'Service Rating')}
                          variant={general && !rated ? 'info' : 'success'}
                          size="sm"
                        />
                        {rated && ratingValue > 0 ? <Rating rating={ratingValue} size={14} /> : null}
                      </View>
                      <Text className="text-sm font-bold text-foreground text-start" numberOfLines={1}>
                        {item.title}
                      </Text>
                      {message ? (
                        <Text className="text-xs font-medium italic text-muted-foreground text-start" numberOfLines={2}>
                          "{message}"
                        </Text>
                      ) : null}
                      <View className="flex-row items-center justify-between gap-2 pt-1">
                        <Text numberOfLines={1} className="min-w-0 flex-1 text-2xs font-medium text-muted-foreground text-start">
                          {item.residentName || t('resident', 'Resident')}
                          {item.location?.flat ? ` · ${item.location.flat}` : ''}
                        </Text>
                        <Text className="text-2xs font-medium text-muted-foreground">
                          {timestamp ? new Date(timestamp).toLocaleDateString() : ''}
                        </Text>
                      </View>
                    </PressableScale>
                  );
                })}
              </AdaptiveGrid>
            )}
          </EnterView>
        ) : null}

        <EnterView index={6} className="gap-3">
          {/* Canonical Section Header */}
          <SectionHeader
            title={t('recent_activity', 'Recent Activity')}
            actionLabel={t('view_all', 'View All')}
            onAction={() => router.navigate('/(resident)/complaints/my-tickets' as any)}
            className="px-0 bg-transparent"
          />

          {/* Strict 3-Item Limit for Dashboard Activity Previews */}
          {filteredComplaints.length === 0 ? (
            <View className="rounded-3xl bg-card border border-border p-4 shadow-sm">
              <EmptyState
                icon={Wrench}
                title={t('no_recent_tickets', 'No Active Tickets')}
                description={t(
                  'no_recent_tickets_desc',
                  'Report a maintenance issue or breakdown to get quick assistance.'
                )}
              />
            </View>
          ) : (
            <AdaptiveGrid columns={{ phone: 1, tablet: 2, tabletLandscape: 3 }}>
              {filteredComplaints.slice(0, 3).map((item: Complaint) => (
                <ComplaintCard
                  key={item._id}
                  complaint={item}
                  onPress={() => {
                    setSelectedComplaint(item);
                    setDetailsSheetOpen(true);
                  }}
                  onConfirmPress={() => {
                    setSelectedComplaint(item);
                    setDetailsSheetOpen(true);
                  }}
                />
              ))}
            </AdaptiveGrid>
          )}
        </EnterView>
      </ScrollView>

      {/* Type-Selection-First Category Sheet */}
      <ComplaintTypeSheet
        visible={typeSheetOpen}
        onClose={() => setTypeSheetOpen(false)}
        onSelectCategory={handleSelectCategory}
      />

      {/* Complaint Detail Sheet */}
      <ComplaintDetailSheet
        visible={detailsSheetOpen}
        complaint={selectedComplaint}
        onClose={() => {
          setDetailsSheetOpen(false);
          setSelectedComplaint(null);
        }}
        onAddComment={async (id, text) => {
          await addComment(id, text);
          loadData();
        }}
        onConfirmCompletion={async (id, feedback) => {
          await confirmCompletion(id, feedback);
          loadData();
        }}
        onCancelTicket={async (id) => {
          await updateStatus(id, { status: 'Cancelled' });
          loadData();
        }}
        onUpdateStatus={async (id, data) => {
          await updateStatus(id, data);
          loadData();
        }}
        isResident={true}
      />

      {/* Admin / Manager Ratings & Feedback Sheet */}
      {canViewResidentFeedback ? (
        <ResidentFeedbackSheet
          visible={showRatingsSheet}
          complaints={ticketsForCounts}
          onClose={() => setShowRatingsSheet(false)}
        />
      ) : null}

      {/* General Feedback & Suggestion Sheet */}
      <BottomSheet
        visible={showFeedbackSheet}
        onClose={() => setShowFeedbackSheet(false)}
        title={t('community_feedback', 'Community Feedback & Suggestions')}
      >
        <View className="px-4 py-2 gap-4">
          <View className="flex-row items-center gap-3 rounded-2xl bg-muted p-3">
            <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10">
              <Icon as={MessageSquare} size={20} className="text-primary" />
            </View>
            <View className="min-w-0 flex-1">
              <Text className="text-sm font-bold text-foreground">
                {t('share_your_thoughts', 'Share Your Thoughts')}
              </Text>
              <Text className="mt-0.5 text-xs font-medium text-muted-foreground">
                {t(
                  'feedback_subtext',
                  'Send feedback or suggestions directly to facility management.'
                )}
              </Text>
            </View>
          </View>

          <TextInput
            label={t('your_message_feedback', 'Your Message / Feedback *')}
            placeholder={t(
              'feedback_placeholder',
              'Tell us what we can improve or suggest a new feature...'
            )}
            multiline
            numberOfLines={4}
            value={generalFeedback}
            onChangeText={(text) => {
              setGeneralFeedback(text);
              if (feedbackError) setFeedbackError('');
            }}
            error={feedbackError}
          />

          <Button
            variant="default"
            onPress={handleFeedbackSubmit}
            disabled={isSubmittingFeedback}
            className="mb-6 w-full"
          >
            {isSubmittingFeedback
              ? t('submitting', 'Submitting...')
              : t('submit_feedback', 'Submit Feedback')}
          </Button>
        </View>
      </BottomSheet>
    </ScreenShell>
  );
}

export default ComplaintDashboardScreen;
