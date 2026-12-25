import React, { useState } from 'react';
import { View, Modal, Pressable, TouchableOpacity, ScrollView } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { OverlayHeader, Panel, SheetSurface } from './SwitcherPrimitives';
import { useRouter } from '@/src/utils/safeRouter';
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
} from 'lucide-react-native';
import { useNotifications } from '@/src/features/notification/hooks/useNotifications';
import { NotificationItemData } from '@/src/features/notification/services/notificationService';
import { NotificationCard } from '@/src/features/notification/components/NotificationCard';
import { mapActionUrlToMobileRoute } from '@/src/features/notification/utils/notificationNavigation';
import { cn } from '../../lib/utils';
import { useTranslation } from '@/src/utils/i18n';
import { AppLoader } from '@/components/ui/AppLoader';

interface NotificationSheetModalProps {
  visible: boolean;
  onClose: () => void;
}

export const NotificationSheetModal: React.FC<NotificationSheetModalProps> = ({
  visible,
  onClose,
}) => {
  const router = useRouter();
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');

  const {
    items,
    unreadCount,
    loading,
    markAsRead,
    markAllAsRead,
    deleteNotification,
  } = useNotifications();

  // Filter items based on active tab
  const filteredItems = React.useMemo(() => {
    if (activeTab === 'unread') {
      return items.filter((item) => !item.isRead);
    }
    return items;
  }, [items, activeTab]);

  const handleNotificationPress = (notification: NotificationItemData) => {
    const id = notification.id || notification._id;
    if (id && !notification.isRead) {
      markAsRead(id);
    }
    onClose();
    const route = mapActionUrlToMobileRoute(notification.actionUrl, notification.type, notification);
    router.push(route as any);
  };

  // Type icon in a tinted tile; colour carries the semantic meaning of the notification type.
  const getNotificationIcon = (type?: string) => {
    const tile = (icon: typeof Info, tileClass: string, iconClass: string) => (
      <View className={`h-11 w-11 shrink-0 items-center justify-center rounded-full ${tileClass}`}>
        <Icon as={icon} size={20} className={iconClass} />
      </View>
    );
    switch (type?.toUpperCase()) {
      case 'VISITOR':
        return tile(QrCode, 'bg-primary/10', 'text-primary');
      case 'BILLING':
      case 'FINANCIAL':
        return tile(CreditCard, 'bg-success-soft', 'text-success');
      case 'COMPLAINT':
      case 'WARNING':
      case 'ERROR':
        return tile(AlertCircle, 'bg-danger-soft', 'text-danger');
      case 'NOTICE':
      case 'COMMUNITY':
        return tile(BellRing, 'bg-info-soft', 'text-info');
      case 'AMENITY':
        return tile(Search, 'bg-muted', 'text-muted-foreground');
      default:
        return tile(Info, 'bg-info-soft', 'text-info');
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

  return (
    <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <SheetSurface className="max-h-[85%] min-h-[50%] flex-col">
        {/* Header Bar */}
        <View className="px-screen pb-3 pt-2">
          <OverlayHeader
            icon={Bell}
            title={t('notifications', 'Notifications')}
            onClose={onClose}
            closeLabel={t('close', 'Close')}
            trailing={
              unreadCount > 0 ? (
                <Pressable
                  onPress={markAllAsRead}
                  className="min-h-touch shrink-0 flex-row items-center gap-1 rounded-full bg-primary/10 px-3 active:opacity-70"
                  accessibilityRole="button"
                >
                  <Icon as={CheckCheck} size={16} className="text-primary" />
                  <Text className="text-xs font-bold text-primary-ink">{t('read_all', 'Read all')}</Text>
                </Pressable>
              ) : undefined
            }
          />
        </View>

        {/* Filter Tabs (All / Unread) */}
        <View className="flex-row items-center gap-2 px-screen pb-3">
          <Pressable
            onPress={() => setActiveTab('all')}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityState={{ selected: activeTab === 'all' }}
            className={cn(
              'min-h-9 justify-center rounded-full px-4',
              activeTab === 'all' ? 'bg-chip' : 'border border-border bg-card'
            , 'active:opacity-70')}
          >
            <Text
              className={cn(
                'text-xs font-bold',
                activeTab === 'all' ? 'text-chip-foreground' : 'text-muted-foreground'
              )}
            >
              {t('all', 'All')} ({items.length})
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setActiveTab('unread')}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityState={{ selected: activeTab === 'unread' }}
            className={cn(
              'min-h-9 justify-center rounded-full px-4',
              activeTab === 'unread' ? 'bg-chip' : 'border border-border bg-card'
            , 'active:opacity-70')}
          >
            <Text
              className={cn(
                'text-xs font-bold',
                activeTab === 'unread' ? 'text-chip-foreground' : 'text-muted-foreground'
              )}
            >
              {t('unread', 'Unread')} ({unreadCount})
            </Text>
          </Pressable>

          {unreadCount > 0 && (
            <View className="ms-auto rounded-full bg-primary px-3 py-1">
              <Text className="text-micro font-bold uppercase text-primary-foreground">
                {unreadCount} {t('new', 'New')}
              </Text>
            </View>
          )}
        </View>

        {/* Notifications Scroll List */}
        <ScrollView className="flex-1 px-screen" showsVerticalScrollIndicator={false}>
          {loading && items.length === 0 ? (
            <View className="items-center justify-center py-12">
              <AppLoader variant="inline" />
              <Text className="mt-2 text-xs font-medium text-muted-foreground">
                {t('loading_notifications', 'Loading notifications...')}
              </Text>
            </View>
          ) : filteredItems.length > 0 ? (
            <Panel className="mb-8">
              {filteredItems.map((notification, rowIndex) => {
                const notifId = notification.id || notification._id || Math.random().toString();
                return (
                  <TouchableOpacity
                    accessibilityState={{ selected: !notification.isRead }}
                    key={notifId}
                    onPress={() => handleNotificationPress(notification)}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    className={cn(
                      'flex-row items-start gap-3 p-4',
                      !notification.isRead && 'bg-secondary',
                      rowIndex < filteredItems.length - 1 && 'border-b border-border'
                    )}
                  >
                    {/* Notification Type Icon */}
                    {getNotificationIcon(notification.type)}

                    {/* Content Section */}
                    <View className="min-w-0 flex-1">
                      <View className="flex-row items-center gap-2">
                        {!notification.isRead && <View className="size-2 shrink-0 rounded-full bg-primary" />}
                        <Text
                          className="min-w-0 flex-1 text-sm font-bold text-foreground"
                          numberOfLines={1}
                        >
                          {notification.title || t('system_notification', 'System Notification')}
                        </Text>
                        <Text className="shrink-0 text-2xs font-medium text-muted-foreground">
                          {formatTimeAgo(notification.createdAt)}
                        </Text>
                      </View>

                      <Text className="mt-0.5 text-xs font-medium text-muted-foreground" numberOfLines={2}>
                        {notification.body || ''}
                      </Text>

                      {/* Direct Link Tag if actionUrl exists */}
                      {notification.actionUrl && (
                        <View className="mt-2 flex-row items-center gap-0.5">
                          <Text className="text-2xs font-bold text-primary-ink">{t('view_details', 'View details')}</Text>
                          <Icon as={ChevronRight} size={14} className="text-primary" />
                        </View>
                      )}
                    </View>

                    {/* Delete Action Button */}
                    <TouchableOpacity
                      onPress={(e) => {
                        e.stopPropagation();
                        deleteNotification(notifId);
                      }}
                      activeOpacity={0.7}
                      className="h-touch w-9 shrink-0 items-center justify-center self-center"
                      hitSlop={4}
                      accessibilityRole="button"
                      accessibilityLabel={t('delete', 'Delete')}
                    >
                      <Icon as={Trash2} size={18} className="text-muted-foreground" />
                    </TouchableOpacity>
                  </TouchableOpacity>
                );
              })}
            </Panel>
          ) : (
            <View className="items-center justify-center gap-2 py-16">
              <View className="size-14 items-center justify-center rounded-full bg-muted">
                <Icon as={Bell} size={24} className="text-muted-foreground" />
              </View>
              <Text className="text-base font-semibold text-foreground">{t('no_notifications', 'No notifications')}</Text>
              <Text className="px-6 text-center text-xs font-medium text-muted-foreground">
                {activeTab === 'unread'
                  ? t('all_caught_up', 'You have caught up with all unread notifications!')
                  : t('no_notifications_available', 'No notifications available at this time.')}
              </Text>
            </View>
          )}
        </ScrollView>
      </SheetSurface>
    </Modal>
  );
};

export default NotificationSheetModal;
