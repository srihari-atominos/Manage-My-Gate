import { Icon } from '@/components/ui/icon';
import React, { useRef, useState } from 'react';
import { Animated, TouchableOpacity, View } from 'react-native';
import { Building2, Check, ChevronRight, Mail, MailOpen, Trash2 } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { NotificationItemData } from '@/src/features/notification/services/notificationService';
import { useTranslation } from '@/src/utils/i18n';

export interface NotificationCardProps {
  notification: NotificationItemData;
  notifId: string;
  isSelectionMode?: boolean;
  isSelected?: boolean;
  isInvite?: boolean;
  isInviteAccepted?: boolean;
  formattedTime: string;
  icon: React.ReactNode;
  onPress: () => void;
  onQuickAccept?: () => void;
  onToggleRead?: (id: string, markRead: boolean) => void;
  onDelete: (id: string) => Promise<any> | void;
}

export const NotificationCard: React.FC<NotificationCardProps> = ({
  notification,
  notifId,
  isSelectionMode = false,
  isSelected = false,
  isInvite = false,
  isInviteAccepted = false,
  formattedTime,
  icon,
  onPress,
  onQuickAccept,
  onToggleRead,
  onDelete,
}) => {
  const { t } = useTranslation();
  const isUnread = !notification.isRead;
  const translateX = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const [isDeleting, setIsDeleting] = useState(false);

  const handleAnimatedDelete = (e: any) => {
    e?.stopPropagation?.();
    if (isDeleting) return;
    setIsDeleting(true);

    Animated.parallel([
      Animated.timing(translateX, {
        toValue: 400,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start(async ({ finished }) => {
      if (!finished) {
        setIsDeleting(false);
        return;
      }
      try {
        await onDelete(notifId);
      } catch {
        // Restore card if deletion fails
        Animated.parallel([
          Animated.timing(translateX, {
            toValue: 0,
            duration: 200,
            useNativeDriver: true,
          }),
          Animated.timing(opacity, {
            toValue: 1,
            duration: 200,
            useNativeDriver: true,
          }),
        ]).start(() => setIsDeleting(false));
      }
    });
  };

  return (
    <Animated.View
      style={{
        transform: [{ translateX }],
        opacity,
      }}
    >
      <TouchableOpacity
        onPress={onPress}
        disabled={isDeleting}
        activeOpacity={0.8}
        className={`p-4 rounded-2xl border flex-row items-start gap-3.5 mb-2.5 shadow-xs ${
          isSelected
            ? 'bg-card border-primary'
            : isUnread
            ? 'bg-card border-border'
            : 'bg-card border-border'
        }`}
      >
        {/* Selection Checkbox */}
        {isSelectionMode && (
          <View
            className={`mt-2 size-5 rounded-md border items-center justify-center shrink-0 ${
              isSelected ? 'bg-primary border-primary' : 'bg-background border-border'
            }`}
          >
            {isSelected && <Check size={12} color="white" strokeWidth={3} />}
          </View>
        )}

        {/* Unread Indicator Dot */}
        {isUnread && !isSelectionMode && (
          <View className="size-2 rounded-full bg-primary absolute top-3.5 end-3.5" />
        )}

        {/* Notification Type Icon Wrapper */}
        <View className="p-3 rounded-2xl bg-secondary border border-border shrink-0 mt-0.5">
          {isInvite ? <Icon as={Building2} size={20} className="text-primary" /> : icon}
        </View>

        {/* Content Section */}
        <View className="flex-1 min-w-0 pe-2 justify-center">
          <View className="flex-row items-center justify-between gap-2">
            <Text
              className={`flex-1 min-w-0 text-[0.8125rem] tracking-tight ${
                isUnread ? 'text-foreground font-black' : 'text-foreground/90 font-bold'
              }`}
              numberOfLines={2}
            >
              {notification.title || t('system_notification', 'System Notification')}
            </Text>
            <Text className="text-[0.625rem] text-muted-foreground font-medium shrink-0">
              {formattedTime}
            </Text>
          </View>

          {/* Invitation Badge */}
          {isInvite ? (
            <View className="flex-row items-center mt-1">
              <StatusBadge
                variant="info"
                label={t('workspace_invitation', 'Workspace Invitation')}
                size="sm"
                dot={true}
              />
            </View>
          ) : null}

          <Text className="text-[0.75rem] text-muted-foreground mt-1 leading-[1.0625rem]">
            {notification.body || ''}
          </Text>

          {/* Invitation Action Buttons & View Details */}
          {isInvite ? (
            <View className="flex-col gap-2 mt-3 pt-2.5 border-t border-border">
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
                    purpose="accept"
                    purposeLabel={t('accept', 'Accept')}
                    onPress={(e) => {
                      e.stopPropagation();
                      onQuickAccept?.();
                    }}
                    className="h-8 px-3 rounded-lg flex-1"
                  >
                    <View className="flex-row items-center justify-center gap-1">
                      <Icon as={Check} size={13} className="text-primary-foreground" />
                      <Text className="text-primary-foreground text-xs font-bold">
                        {t('accept', 'Accept')}
                      </Text>
                    </View>
                  </Button>
                </View>
              )}

              <TouchableOpacity
                onPress={onPress}
                className="flex-row items-center gap-1 py-1 self-start"
              >
                <Text className="text-[0.6875rem] font-bold text-primary">
                  {t('view_details', 'View details')}
                </Text>
                <Icon as={ChevronRight} size={12} className="text-primary" />
              </TouchableOpacity>
            </View>
          ) : notification.actionUrl ? (
            <View className="flex-row items-center gap-1 mt-2.5">
              <Text className="text-[0.6875rem] font-bold text-primary">
                {t('view_details', 'View details')}
              </Text>
              <Icon as={ChevronRight} size={12} className="text-primary" />
            </View>
          ) : null}
        </View>

        {/* Read/Unread & Delete Action Buttons */}
        {!isSelectionMode && (
          <View className="flex-row items-center gap-1.5 self-center shrink-0">
            {onToggleRead && (
              <TouchableOpacity
                onPress={(e) => {
                  e?.stopPropagation?.();
                  onToggleRead(notifId, isUnread);
                }}
                disabled={isDeleting}
                activeOpacity={0.7}
                className="p-1.5 rounded-full bg-secondary/80 border border-border"
                accessibilityRole="button"
                accessibilityLabel={
                  isUnread
                    ? t('mark_as_read', 'Mark as read')
                    : t('mark_as_unread', 'Mark as unread')
                }
              >
                {isUnread ? (
                  <Icon as={MailOpen} size={14} className="text-primary" />
                ) : (
                  <Icon as={Mail} size={14} className="text-muted-foreground" />
                )}
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={handleAnimatedDelete}
              disabled={isDeleting}
              activeOpacity={0.7}
              className="p-1.5 rounded-full bg-secondary/80 border border-border"
              accessibilityRole="button"
              accessibilityLabel={t('delete_notification', 'Delete notification')}
            >
              <Icon as={Trash2} size={14} className="text-muted-foreground" />
            </TouchableOpacity>
          </View>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

export default NotificationCard;
