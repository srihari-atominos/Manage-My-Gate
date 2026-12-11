import React, { useState, useCallback, useEffect } from 'react';
import { View, TouchableOpacity, Platform } from 'react-native';
import { Text } from '@/components/ui/text';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { PaginatedList } from '@/components/ui/PaginatedList';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';
import { contentWidth, enter, sizes, useResponsive, useTheme } from '@/lib/theme';
import Animated from 'react-native-reanimated';
import { SuccessToast } from '@/components/feedback';
import {
  CheckCheck,
  Trash2,
  QrCode,
  CreditCard,
  AlertCircle,
  BellRing,
  Search,
  Info,
  ChevronRight,
  Building2,
  Check,
  Mail,
  type LucideIcon,
} from 'lucide-react-native';
import { useNotifications } from '@/src/features/notification/hooks/useNotifications';
import { NotificationItemData } from '@/src/features/notification/services/notificationService';
import {
  mapActionUrlToMobileRoute,
  resolveNotificationRoute,
} from '@/src/features/notification/utils/notificationNavigation';
import {
  InvitationDetailModal,
  extractInvitationToken,
} from '@/src/features/notification/components/InvitationDetailModal';
import { useDispatch } from 'react-redux';
import { AppDispatch } from '@/src/store/store';
import { switchWorkspaceContextThunk } from '@/src/features/auth/store/authSlice';
import { useFocusEffect } from 'expo-router';
import { useRouter } from '@/src/utils/safeRouter';
import { useTranslation } from '@/src/utils/i18n';
import { stopGuardSosAlarm } from '@/src/features/sos/services/sosAlarmService';
import { setAlarmMuted } from '@/src/features/sos/store/sosSlice';

export default function NotificationsScreen() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { gutter, isTablet } = useResponsive();
  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');
  const [refreshing, setRefreshing] = useState(false);

  // Bulk Delete State
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [successToastMessage, setSuccessToastMessage] = useState<string | null>(null);
  const [toastState, setToastState] = useState<{ message: string; variant: 'success' | 'neutral' } | null>(null);
  const toastTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string, variant: 'success' | 'neutral' = 'success') => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastState({ message, variant });
    toastTimerRef.current = setTimeout(() => {
      setToastState(null);
    }, 3000);
  }, []);

  // Invitation Modal State
  const [selectedInviteNotification, setSelectedInviteNotification] = useState<NotificationItemData | null>(null);
  const [isInviteModalVisible, setIsInviteModalVisible] = useState(false);

  const {
    items,
    unreadCount,
    pagination,
    loading,
    fetchNotifications,
    markAsRead,
    markAsUnread,
    markAllAsRead,
    deleteNotification,
  } = useNotifications();

  const blurActiveElement = useCallback(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, []);



  // Helper to determine if a notification represents an organization/community membership invitation
  const isInvitationNotification = useCallback((notification?: NotificationItemData | null): boolean => {
    if (!notification) return false;
    const metaType = String(notification.metadata?.type || notification.type || '').toUpperCase();

    // STRICT EXCLUSION: Any visitor pass, visitor log, or gate approval notification is NEVER a community workspace invitation
    if (
      metaType.startsWith('VISITOR') ||
      metaType.includes('PASS') ||
      metaType.includes('GATE') ||
      notification.metadata?.channelId === 'visitors'
    ) {
      return false;
    }

    if (notification.type === 'INVITATION' || metaType === 'INVITATION' || metaType === 'COMMUNITY_INVITATION') {
      return true;
    }
    if (notification.metadata?.invitationToken || notification.metadata?.token) {
      return true;
    }
    const url = (notification.actionUrl || '').toLowerCase();
    if (url.includes('/invite/') || url.includes('accept-invite')) {
      return true;
    }

    const title = (notification.title || '').toLowerCase();
    const body = (notification.body || '').toLowerCase();
    return (
      title.includes('community invite') ||
      title.includes('workspace invite') ||
      body.includes('invited to join') ||
      body.includes('invited you to join')
    );
  }, []);

  // Filter items based on active tab
  const filteredItems = React.useMemo(() => {
    if (activeTab === 'unread') {
      return items.filter((item) => !item.isRead);
    }
    return items;
  }, [items, activeTab]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchNotifications(1, 15);
    } finally {
      setRefreshing(false);
    }
  };

  const handleLoadMore = () => {
    if (
      !loading &&
      pagination &&
      pagination.currentPage < pagination.totalPages
    ) {
      fetchNotifications(pagination.currentPage + 1, 15);
    }
  };

  // Full acceptance workflow with automatic workspace context switch and navigation
  const handleAcceptInvitation = useCallback(
    async (token: string) => {
      // Notifications carry invitation context only; they never activate access.
      router.push({ pathname: '/(auth)/login', params: { inviteToken: token } });
    },
    [router]
  );


  // A notification does not accept an invitation. It opens unified login with
  // the token as server-validated context.
  const handleCardQuickAccept = useCallback(
    async (notification: NotificationItemData) => {
      const token = extractInvitationToken(notification);
      if (!token) {
        setSelectedInviteNotification(notification);
        setIsInviteModalVisible(true);
        return;
      }
      router.push({ pathname: '/(auth)/login', params: { inviteToken: token } });
    },
    [router]
  );

  const unreadCountRef = React.useRef(unreadCount);
  unreadCountRef.current = unreadCount;

  useFocusEffect(
    useCallback(() => {
      return () => {
        if (unreadCountRef.current > 0) {
          markAllAsRead();
        }
      };
    }, [markAllAsRead])
  );

  useEffect(() => {
    stopGuardSosAlarm();
    dispatch(setAlarmMuted(true));
  }, [dispatch]);

  const handleNotificationPress = (notification: NotificationItemData) => {
    blurActiveElement();
    const id = notification.id || notification._id;
    if (id && !notification.isRead) {
      markAsRead(id);
    }

    const meta: any = notification.metadata || {};
    if (
      meta.type === 'SOS_ALERT' ||
      meta.sosAlertId ||
      String(notification.actionUrl || '').includes('/sos')
    ) {
      stopGuardSosAlarm();
      dispatch(setAlarmMuted(true));
      const sosId = String(meta.sosAlertId || meta.entityId || '').trim();
      router.push((sosId ? `/(resident)/sos/${encodeURIComponent(sosId)}` : '/(resident)/sos') as any);
      return;
    }

    // Intercept invitation notifications to show community details and accept/reject modal
    if (isInvitationNotification(notification)) {
      setSelectedInviteNotification(notification);
      setIsInviteModalVisible(true);
      return;
    }

    if (notification.actionUrl) {
      const route = mapActionUrlToMobileRoute(
        notification.actionUrl,
        notification.type,
        notification
      );
      router.navigate(route as any);
      return;
    }

    const route = resolveNotificationRoute({
      notificationId: id,
      type: notification.type,
      actionUrl: notification.actionUrl,
      title: notification.title,
      body: notification.body,
      orgId: notification.orgId,
      ...(notification.metadata || {}),
    });
    router.navigate(route as any);
  };

  const getNotificationIcon = (type?: string): { icon: LucideIcon; tileClass: string; iconClass: string } => {
    const normalized = type?.toUpperCase() || '';
    if (normalized.startsWith('VISITOR') || normalized.includes('PASS') || normalized.includes('GATE')) {
      return { icon: QrCode, tileClass: 'bg-info-soft', iconClass: 'text-info' };
    }
    switch (normalized) {
      case 'BILLING':
      case 'FINANCIAL':
        return { icon: CreditCard, tileClass: 'bg-success-soft', iconClass: 'text-success' };
      case 'COMPLAINT':
      case 'WARNING':
      case 'ERROR':
        return { icon: AlertCircle, tileClass: 'bg-danger-soft', iconClass: 'text-danger' };
      case 'NOTICE':
      case 'COMMUNITY':
        return { icon: BellRing, tileClass: 'bg-primary/10', iconClass: 'text-primary' };
      case 'AMENITY':
        return { icon: Search, tileClass: 'bg-warning-soft', iconClass: 'text-warning' };
      default:
        return { icon: Info, tileClass: 'bg-info-soft', iconClass: 'text-info' };
    }
  };

  // Presentation only: which day bucket a notification is listed under.
  const getDayGroup = (createdAtString?: string): 'today' | 'yesterday' | 'earlier' => {
    if (!createdAtString) return 'today';
    const date = new Date(createdAtString);
    if (isNaN(date.getTime())) return 'earlier';
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    if (date.getTime() >= startOfToday.getTime()) return 'today';
    if (date.getTime() >= startOfToday.getTime() - 24 * 60 * 60 * 1000) return 'yesterday';
    return 'earlier';
  };

  const dayGroupLabel = (group: 'today' | 'yesterday' | 'earlier') =>
    group === 'today'
      ? t('today', 'Today')
      : group === 'yesterday'
      ? t('yesterday', 'Yesterday')
      : t('earlier', 'Earlier');

  const formatTimeAgo = (createdAtString?: string) => {
    if (!createdAtString) return t('just_now', 'Just now');
    const date = new Date(createdAtString);
    if (isNaN(date.getTime())) return createdAtString;
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    if (diffMins < 1) return t('just_now', 'Just now');
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    return date.toLocaleDateString([], {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const renderNotificationCard = (notification: NotificationItemData, index: number) => {
    const notifId =
      notification.id || notification._id || Math.random().toString();
    const isUnread = !notification.isRead;
    const isInvite = isInvitationNotification(notification);

    const trackedStatus: string =
      (notification.metadata?.invitationStatus as string) ||
      (notification.metadata?.membershipStatus as string) ||
      '';
    const isInviteAccepted =
      trackedStatus === 'ACCEPTED' ||
      trackedStatus === 'Active' ||
      trackedStatus === 'ACCEPTED_MEMBER';

    const isSelected = selectedIds.has(notifId);
    const category = isInvite
      ? { icon: Building2, tileClass: 'bg-primary/10', iconClass: 'text-primary' }
      : getNotificationIcon(notification.metadata?.type || notification.type);

    const group = getDayGroup(notification.createdAt);
    const previous = index > 0 ? filteredItems[index - 1] : undefined;
    const showGroupHeader = !previous || getDayGroup(previous.createdAt) !== group;

    return (
      <Animated.View key={notifId} entering={index <= 8 ? enter.rise(index) : undefined}>
        {showGroupHeader ? (
          <Text
            accessibilityRole="header"
            className={cn(
              'mb-2 px-1 text-micro font-bold uppercase tracking-widest text-muted-foreground',
              index > 0 && 'mt-3'
            )}
          >
            {dayGroupLabel(group)}
          </Text>
        ) : null}
        <TouchableOpacity
          accessibilityState={{ selected: !!(isUnread && !isSelected) }}
          onPress={() => {
            if (isSelectionMode) {
              const newSet = new Set(selectedIds);
              if (newSet.has(notifId)) newSet.delete(notifId);
              else newSet.add(notifId);
              setSelectedIds(newSet);
            } else {
              handleNotificationPress(notification);
            }
          }}
          activeOpacity={0.8}
          accessibilityRole="button"
          className={cn(
            'mb-3 flex-row items-start gap-3 rounded-2xl border border-border/60 p-4 shadow-xs',
            isUnread && !isSelected ? 'bg-secondary' : 'bg-card'
          )}
        >
          {isSelected && (
            <View pointerEvents="none" className="absolute inset-0 rounded-2xl bg-primary/15" />
          )}
          {/* Selection Checkbox */}
          {isSelectionMode && (
            <View
              className={cn(
                'mt-3 size-5 shrink-0 items-center justify-center rounded-md border',
                isSelected ? 'border-primary bg-primary' : 'border-input bg-card'
              )}
            >
              {isSelected && <Check size={12} color={colors.onPrimary} strokeWidth={3} />}
            </View>
          )}

          {/* Category icon tile */}
          <View className={cn('h-11 w-11 shrink-0 items-center justify-center rounded-full', category.tileClass)}>
            <Icon as={category.icon} size={20} className={category.iconClass} />
          </View>

          {/* Content Section */}
          <View className="min-w-0 flex-1">
            <View className="flex-row items-center gap-2">
              <Text
                className={cn(
                  'min-w-0 flex-1 text-sm text-foreground',
                  isUnread ? 'font-bold' : 'font-semibold'
                )}
                numberOfLines={1}
              >
                {notification.title || t('system_notification', 'System Notification')}
              </Text>
              <Text className="shrink-0 text-2xs font-medium text-muted-foreground">
                {formatTimeAgo(notification.createdAt)}
              </Text>
              {/* Unread dot */}
              {isUnread && !isSelectionMode && <View className="size-2 shrink-0 rounded-full bg-primary" />}
            </View>

            {/* Invitation Badge */}
            {isInvite ? (
              <View className="mt-2 flex-row items-center">
                <StatusBadge
                  variant="info"
                  label={t('workspace_invitation', 'Workspace Invitation')}
                  size="sm"
                  dot={true}
                />
              </View>
            ) : null}

            <Text className="mt-1 text-xs font-medium leading-snug text-muted-foreground" numberOfLines={3}>
              {notification.body || ''}
            </Text>

            {/* Invitation Action Buttons & View Details */}
            {isInvite ? (
              <View className="mt-3 flex-col gap-2 border-t border-border pt-3">
                {isInviteAccepted ? (
                  <View className="flex-row items-center gap-2">
                    <StatusBadge
                      variant="success"
                      label={t('accepted', 'Accepted')}
                      size="sm"
                      dot={true}
                    />
                  </View>
                ) : (
                  <View className="flex-row items-center gap-2">
                    <Button
                      size="sm"
                      variant="default"
                      leftIcon={Check}
                      onPress={(e) => {
                        e.stopPropagation();
                        handleCardQuickAccept(notification);
                      }}
                      className="flex-1"
                    >
                      {t('accept', 'Accept')}
                    </Button>
                  </View>
                )}

                <TouchableOpacity
                  onPress={() => handleNotificationPress(notification)}
                  accessibilityRole="button"
                  hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                  className="flex-row items-center gap-1 self-start py-1"
                >
                  <Text className="text-xs font-bold text-primary-ink">
                    {t('view_details', 'View details')}
                  </Text>
                  <ChevronRight size={14} color={colors.primaryInk} />
                </TouchableOpacity>
              </View>
            ) : notification.actionUrl ? (
              <View className="mt-2 flex-row items-center gap-1">
                <Text className="text-xs font-bold text-primary-ink">
                  {t('view_details', 'View details')}
                </Text>
                <ChevronRight size={14} color={colors.primaryInk} />
              </View>
            ) : null}
          </View>

          {/* Delete Action Button */}
          {!isSelectionMode && (
            <TouchableOpacity
              onPress={async (e) => {
                e.stopPropagation();
                blurActiveElement();
                try {
                  await deleteNotification(notifId);
                  setSuccessToastMessage(t('notification_deleted', 'Notification deleted successfully.'));
                  setTimeout(() => setSuccessToastMessage(null), 3000);
                } catch (error) {
                  console.error("Failed to delete notification", error);
                }
              }}
              activeOpacity={0.7}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              className="h-9 w-9 shrink-0 items-center justify-center self-center rounded-full bg-muted"
              accessibilityRole="button"
              accessibilityLabel="Delete notification"
            >
              <Trash2 size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
          )}
        </TouchableOpacity>
      </Animated.View>
    );
  };

  return (
    <>
      {/* Feedback Toast - positioned absolutely above bottom navigation */}
      {toastState && (
        <View className="absolute bottom-24 left-4 right-4 z-[999] elevation-5">
          <SuccessToast
            message={toastState.message}
            variant={toastState.variant}
            visible={!!toastState}
            onDismiss={() => setToastState(null)}
            duration={3000}
          />
        </View>
      )}

      <ScreenShell
        title={t('notifications', 'Notifications')}
        subtitle={
          isSelectionMode
            ? `${selectedIds.size} ${t('selected', 'selected')}`
            : unreadCount > 0
            ? `${unreadCount} ${t('unread_notifications', 'unread alerts')}`
            : t('all_caught_up', 'All notifications and activity logs')
        }
        iconName="Bell"
        showBackButton={true}
        headerRight={
          <Button
            size="sm"
            variant={isSelectionMode ? 'secondary' : 'outline'}
            onPress={() => {
              setIsSelectionMode(!isSelectionMode);
              setSelectedIds(new Set());
            }}
          >
            {isSelectionMode ? t('cancel', 'Cancel') : t('select', 'Select')}
          </Button>
        }
      >
        <View className="flex-1">

          {/* Selection Mode Action Bar */}
          {isSelectionMode && (
            <View className="flex-row items-center justify-between gap-2 border-b border-border bg-card px-4 py-2">
              <TouchableOpacity
                onPress={() => {
                  const allIds = filteredItems.map(n => n.id || n._id || '').filter(Boolean);
                  const allSelected = allIds.length > 0 && allIds.every(id => selectedIds.has(id));
                  if (allSelected) {
                    setSelectedIds(new Set());
                  } else {
                    setSelectedIds(new Set(allIds));
                  }
                }}
                activeOpacity={0.7}
                accessibilityRole="button"
                className="min-h-touch min-w-0 shrink flex-row items-center gap-2"
              >
                {(() => {
                  const allIds = filteredItems.map(n => n.id || n._id || '').filter(Boolean);
                  const allSelected = allIds.length > 0 && allIds.every(id => selectedIds.has(id));
                  return (
                    <>
                      <View className={cn('size-5 items-center justify-center rounded-md border', allSelected ? 'border-primary bg-primary' : 'border-input bg-card')}>
                        {allSelected && <Check size={12} color={colors.onPrimary} strokeWidth={3} />}
                      </View>
                      <Text className="text-xs font-semibold text-foreground" numberOfLines={1}>
                        {allSelected ? t('deselect_all', 'Deselect All') : t('select_all', 'Select All')}
                      </Text>
                    </>
                  );
                })()}
              </TouchableOpacity>

              <View className="flex-row items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={CheckCheck}
                  onPress={() => {
                    if (selectedIds.size === 0) return;
                    const ids = Array.from(selectedIds);
                    ids.forEach(id => markAsRead(id));
                    showToast(
                      t('notifications_marked_read', '{count} marked as read.', { count: ids.length }),
                      'success'
                    );
                    setIsSelectionMode(false);
                    setSelectedIds(new Set());
                  }}
                  disabled={selectedIds.size === 0}
                >
                  {t('mark_read', 'Read')}
                </Button>

                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={Mail}
                  onPress={() => {
                    if (selectedIds.size === 0) return;
                    const ids = Array.from(selectedIds);
                    ids.forEach(id => markAsUnread(id));
                    showToast(
                      t('notifications_marked_unread', '{count} marked as unread.', { count: ids.length }),
                      'neutral'
                    );
                    setIsSelectionMode(false);
                    setSelectedIds(new Set());
                  }}
                  disabled={selectedIds.size === 0}
                >
                  {t('mark_unread', 'Unread')}
                </Button>

                <Button
                  size="sm"
                  variant="destructive-outline"
                  leftIcon={Trash2}
                  onPress={async () => {
                    if (selectedIds.size === 0) return;
                    const ids = Array.from(selectedIds);
                    let successCount = 0;
                    for (const id of ids) {
                      try {
                        await deleteNotification(id);
                        successCount++;
                      } catch (error) {
                        console.error("Failed to delete notification", error);
                      }
                    }
                    if (successCount > 0) {
                      showToast(
                        t('notifications_deleted', '{count} notifications deleted.', { count: successCount }),
                        'neutral'
                      );
                    }
                    setIsSelectionMode(false);
                    setSelectedIds(new Set());
                  }}
                  disabled={selectedIds.size === 0}
                >
                  {`${t('delete', 'Delete')} ${selectedIds.size > 0 ? `(${selectedIds.size})` : ''}`}
                </Button>
              </View>
            </View>
          )}
          {/* Full-Page Paginated List with Infinity Scroll & Pull to Refresh */}
          <PaginatedList<NotificationItemData>
            data={filteredItems}
            renderItem={(item, index) => renderNotificationCard(item, index)}
            pagination={{
              currentPage: pagination.currentPage,
              totalPages: pagination.totalPages,
              totalRecords: pagination.totalRecords,
              limit: 15,
            }}
            onLoadMore={handleLoadMore}
            onRefresh={handleRefresh}
            loading={loading}
            refreshing={refreshing}
            ListHeaderComponent={
              !isSelectionMode ? (
                <View className="mb-4 flex-row items-center gap-2 pt-3">
                  <TouchableOpacity
                    onPress={() => setActiveTab('all')}
                    accessibilityRole="button"
                    accessibilityState={{ selected: activeTab === 'all' }}
                    hitSlop={{ top: 4, bottom: 4 }}
                    className={`min-h-9 justify-center rounded-full px-4 shadow-xs ${
                      activeTab === 'all' ? 'bg-primary' : 'bg-card'
                    }`}
                  >
                    <Text
                      className={`text-xs font-semibold ${
                        activeTab === 'all' ? 'text-primary-foreground' : 'text-muted-foreground'
                      }`}
                    >
                      {t('all', 'All')} ({items.length})
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setActiveTab('unread')}
                    accessibilityRole="button"
                    accessibilityState={{ selected: activeTab === 'unread' }}
                    hitSlop={{ top: 4, bottom: 4 }}
                    className={`min-h-9 justify-center rounded-full px-4 shadow-xs ${
                      activeTab === 'unread' ? 'bg-primary' : 'bg-card'
                    }`}
                  >
                    <Text
                      className={`text-xs font-semibold ${
                        activeTab === 'unread' ? 'text-primary-foreground' : 'text-muted-foreground'
                      }`}
                    >
                      {t('unread', 'Unread')} ({unreadCount})
                    </Text>
                  </TouchableOpacity>

                  {unreadCount > 0 && (
                    <Button
                      size="sm"
                      variant="link"
                      leftIcon={CheckCheck}
                      onPress={markAllAsRead}
                      className="ms-auto"
                    >
                      {t('mark_all_read', 'Read all')}
                    </Button>
                  )}
                </View>
              ) : (
                <View className="pt-2" />
              )
            }
            contentContainerClassName="pt-1"
            contentContainerStyle={{
              paddingHorizontal: gutter,
              paddingBottom: sizes.bottomNavClearance,
              paddingTop: 4,
              width: '100%',
              maxWidth: isTablet ? contentWidth.reading + gutter * 2 : undefined,
              alignSelf: 'center',
            }}
            emptyIcon="Bell"
            emptyTitle={
              activeTab === 'unread'
                ? t('no_unread_notifications', 'No Unread Notifications')
                : t('no_notifications', 'No Notifications')
            }
            emptySubtitle={
              activeTab === 'unread'
                ? t('caught_up_subtitle', 'You have caught up with all unread notifications!')
                : t('no_notifications_desc', 'Gate alerts, booking updates and broadcasts will appear here.')
            }
          />
        </View>
      </ScreenShell>

      {/* Community Invitation Details Modal */}
      <InvitationDetailModal
        visible={isInviteModalVisible}
        onClose={() => {
          setIsInviteModalVisible(false);
          setSelectedInviteNotification(null);
        }}
        notification={selectedInviteNotification}
        onAccept={handleAcceptInvitation}
      />
    </>
  );
}
