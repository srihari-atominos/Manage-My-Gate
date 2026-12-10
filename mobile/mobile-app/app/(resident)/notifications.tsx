import React, { useState, useCallback, useEffect } from 'react';
import { View, TouchableOpacity, Alert, Platform } from 'react-native';
import { stopGuardSosAlarm } from '@/src/features/sos/services/sosAlarmService';
import { setAlarmMuted } from '@/src/features/sos/store/sosSlice';
import { Text } from '@/components/ui/text';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { PaginatedList } from '@/components/ui/PaginatedList';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SuccessToast } from '@/components/feedback';
import {
  Bell,
  CheckCheck,
  Trash2,
  QrCode,
  CreditCard,
  AlertCircle,
  BellRing,
  Search,
  Info,
  ChevronRight,
  RotateCcw,
  Building2,
  Check,
  Mail,
} from 'lucide-react-native';
import { useNotifications } from '@/src/features/notification/hooks/useNotifications';
import { NotificationItemData } from '@/src/features/notification/services/notificationService';
import { mapActionUrlToMobileRoute, resolveNotificationRoute } from '@/src/features/notification/utils/notificationNavigation';
import { NotificationCard } from '@/src/features/notification/components/NotificationCard';
import {
  InvitationDetailModal,
  extractInvitationToken,
} from '@/src/features/notification/components/InvitationDetailModal';
import { useDispatch } from 'react-redux';
import { AppDispatch } from '@/src/store/store';
import { switchWorkspaceContextThunk } from '@/src/features/auth/store/authSlice';
import { getStatusTabStyle } from '@/components/ui/statusTabColors';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from '@/src/utils/i18n';

export default function NotificationsScreen() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');
  const [refreshing, setRefreshing] = useState(false);

  // Bulk Delete State
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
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

  const getNotificationIcon = (type?: string) => {
    const normalized = type?.toUpperCase() || '';
    if (normalized.startsWith('VISITOR') || normalized.includes('PASS') || normalized.includes('GATE')) {
      return <QrCode size={20} color="#2563EB" />;
    }
    switch (normalized) {
      case 'BILLING':
      case 'FINANCIAL':
        return <CreditCard size={20} color="#16A34A" />;
      case 'COMPLAINT':
      case 'WARNING':
      case 'ERROR':
        return <AlertCircle size={20} color="#DC2626" />;
      case 'NOTICE':
      case 'COMMUNITY':
        return <BellRing size={20} color="#DB2777" />;
      case 'AMENITY':
        return <Search size={20} color="#7C3AED" />;
      default:
        return <Info size={20} color="#2563EB" />;
    }
  };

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

  const renderNotificationCard = (notification: NotificationItemData) => {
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

    return (
      <NotificationCard
        key={notifId}
        notification={notification}
        notifId={notifId}
        isSelectionMode={isSelectionMode}
        isSelected={isSelected}
        isInvite={isInvite}
        isInviteAccepted={isInviteAccepted}
        formattedTime={formatTimeAgo(notification.createdAt)}
        icon={getNotificationIcon(notification.metadata?.type || notification.type)}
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
        onQuickAccept={() => handleCardQuickAccept(notification)}
        onToggleRead={(id, markRead) => {
          blurActiveElement();
          if (markRead) {
            markAsRead(id);
            showToast(t('notification_marked_read', 'Marked as read.'), 'success');
          } else {
            markAsUnread(id);
            showToast(t('notification_marked_unread', 'Marked as unread.'), 'neutral');
          }
        }}
        onDelete={async (id) => {
          blurActiveElement();
          try {
            await deleteNotification(id);
            showToast(t('notification_deleted', 'Notification deleted successfully.'), 'neutral');
          } catch (error) {
            console.error('Failed to delete notification', error);
            throw error;
          }
        }}
      />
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
          <TouchableOpacity
            onPress={() => {
              setIsSelectionMode(!isSelectionMode);
              setSelectedIds(new Set());
            }}
            activeOpacity={0.7}
            className={`flex-row items-center gap-1 border px-3 py-1.5 rounded-full shadow-xs ${
              isSelectionMode
                ? 'bg-primary/10 border-primary/25'
                : 'bg-secondary/80 border-border/40'
            }`}
          >
            <Text className={`text-[11px] font-bold font-sans ${isSelectionMode ? 'text-primary' : 'text-foreground'}`}>
              {isSelectionMode ? t('cancel', 'Cancel') : t('select', 'Select')}
            </Text>
          </TouchableOpacity>
        }
      >
        <View className="flex-1">

          {/* Selection Mode Action Bar */}
          {isSelectionMode && (
            <View className="flex-row items-center justify-between px-4 py-2.5 bg-card border-b border-border/40">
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
                className="flex-row items-center gap-1.5"
              >
                {(() => {
                  const allIds = filteredItems.map(n => n.id || n._id || '').filter(Boolean);
                  const allSelected = allIds.length > 0 && allIds.every(id => selectedIds.has(id));
                  return (
                    <>
                      <View className={`size-5 rounded-md border items-center justify-center ${allSelected ? 'bg-primary border-primary' : 'bg-background border-border'}`}>
                        {allSelected && <Check size={12} color="white" strokeWidth={3} />}
                      </View>
                      <Text className="text-xs font-bold text-foreground font-sans">
                        {allSelected ? t('deselect_all', 'Deselect All') : t('select_all', 'Select All')}
                      </Text>
                    </>
                  );
                })()}
              </TouchableOpacity>

              <View className="flex-row items-center gap-2">
                <TouchableOpacity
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
                  activeOpacity={0.7}
                  disabled={selectedIds.size === 0}
                  className={`flex-row items-center gap-1 border px-2.5 py-1.5 rounded-full ${
                    selectedIds.size > 0
                      ? 'bg-primary/10 border-primary/25'
                      : 'bg-muted border-border/40 opacity-40'
                  }`}
                >
                  <CheckCheck size={12} color={selectedIds.size > 0 ? "#FF6A00" : "#888"} />
                  <Text className={`text-[10px] font-bold font-sans ${selectedIds.size > 0 ? 'text-primary' : 'text-muted-foreground'}`}>
                    {t('mark_read', 'Read')}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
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
                  activeOpacity={0.7}
                  disabled={selectedIds.size === 0}
                  className={`flex-row items-center gap-1 border px-2.5 py-1.5 rounded-full ${
                    selectedIds.size > 0
                      ? 'bg-secondary border-border'
                      : 'bg-muted border-border/40 opacity-40'
                  }`}
                >
                  <Mail size={12} color={selectedIds.size > 0 ? "#64748B" : "#888"} />
                  <Text className={`text-[10px] font-bold font-sans ${selectedIds.size > 0 ? 'text-foreground' : 'text-muted-foreground'}`}>
                    {t('mark_unread', 'Unread')}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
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
                  activeOpacity={0.7}
                  disabled={selectedIds.size === 0}
                  className={`flex-row items-center gap-1 border px-2.5 py-1.5 rounded-full ${
                    selectedIds.size > 0
                      ? 'bg-red-500/10 border-red-500/25'
                      : 'bg-muted border-border/40 opacity-40'
                  }`}
                >
                  <Trash2 size={12} color={selectedIds.size > 0 ? "#DC2626" : "#888"} />
                  <Text className={`text-[10px] font-bold font-sans ${selectedIds.size > 0 ? 'text-red-600' : 'text-muted-foreground'}`}>
                    {t('delete', 'Delete')} {selectedIds.size > 0 ? `(${selectedIds.size})` : ''}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          {/* Full-Page Paginated List with Infinity Scroll & Pull to Refresh */}
          <PaginatedList<NotificationItemData>
            data={filteredItems}
            renderItem={(item) => renderNotificationCard(item)}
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
                <View className="flex-row items-center gap-2 pt-3 mb-3 pb-1">
                  <TouchableOpacity
                    onPress={() => setActiveTab('all')}
                    className={`px-4 py-1.5 rounded-full border ${
                      getStatusTabStyle('all', activeTab === 'all').containerClass
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        getStatusTabStyle('all', activeTab === 'all').textClass
                      }`}
                    >
                      {t('all', 'All')} ({items.length})
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setActiveTab('unread')}
                    className={`px-4 py-1.5 rounded-full border ${
                      getStatusTabStyle('warning', activeTab === 'unread').containerClass
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        getStatusTabStyle('warning', activeTab === 'unread').textClass
                      }`}
                    >
                      {t('unread', 'Unread')} ({unreadCount})
                    </Text>
                  </TouchableOpacity>

                  {unreadCount > 0 && (
                    <TouchableOpacity
                      onPress={markAllAsRead}
                      activeOpacity={0.7}
                      className="flex-row items-center gap-1 bg-primary/10 border border-primary/25 px-2.5 py-1.5 rounded-full ms-auto"
                    >
                      <CheckCheck size={12} color="#FF6A00" />
                      <Text className="text-[10px] font-bold text-primary font-sans">
                        {t('mark_all_read', 'Read all')}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              ) : (
                <View className="pt-2" />
              )
            }
            contentContainerClassName="px-4 pb-28 pt-1"
            contentContainerStyle={{ paddingBottom: 110, paddingTop: 4 }}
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
