import React, { useEffect } from 'react';
import { View, Pressable } from 'react-native';
import Animated, { FadeOutUp, ReduceMotion } from 'react-native-reanimated';
import { Text } from '@/components/ui/text';
import {
  X,
  QrCode,
  CreditCard,
  AlertCircle,
  BellRing,
  Search,
  Info,
  UserPlus,
} from 'lucide-react-native';
import { NotificationItemData } from '@/src/features/notification/services/notificationService';
import { resolveVisitorPhotoUrl } from '@/src/features/visitor/utils/mapBackendWalkInToApprovalItem';
import { cn } from '@/lib/utils';
import { useTheme } from '@/lib/theme/useTheme';
import { enter } from '@/lib/theme/motion';
import { motion } from '@/lib/theme/tokens';

export interface RealtimeNotificationToastProps {
  notification: NotificationItemData | null;
  onDismiss: () => void;
  onPressBanner?: (notification: NotificationItemData) => void;
  autoDismissDuration?: number;
  className?: string;
}

export const RealtimeNotificationToast: React.FC<RealtimeNotificationToastProps> = ({
  notification,
  onDismiss,
  onPressBanner,
  autoDismissDuration = 5000,
  className,
}) => {
  const { colors } = useTheme();

  useEffect(() => {
    if (notification && autoDismissDuration > 0) {
      const timer = setTimeout(() => {
        onDismiss();
      }, autoDismissDuration);
      return () => clearTimeout(timer);
    }
  }, [notification, autoDismissDuration, onDismiss]);

  if (!notification) return null;

  const getIcon = (type?: string) => {
    const normalized = type?.toUpperCase() || '';
    if (normalized.startsWith('VISITOR') || normalized.includes('PASS') || normalized.includes('GATE')) {
      return <QrCode size={20} color={colors.info} />;
    }
    switch (normalized) {
      case 'INVITATION':
      case 'INVITE':
      case 'COMMUNITY_INVITATION':
        return <UserPlus size={20} color={colors.primary} />;
      case 'BILLING':
      case 'FINANCIAL':
        return <CreditCard size={20} color={colors.success} />;
      case 'COMPLAINT':
      case 'WARNING':
      case 'ERROR':
        return <AlertCircle size={20} color={colors.danger} />;
      case 'NOTICE':
      case 'COMMUNITY':
        return <BellRing size={20} color={colors.warning} />;
      case 'AMENITY':
        return <Search size={20} color={colors.info} />;
      default:
        return <Info size={20} color={colors.mutedForeground} />;
    }
  };

  return (
    <Animated.View
      entering={enter.drop()}
      exiting={FadeOutUp.duration(motion.duration.base).reduceMotion(ReduceMotion.System)}
      className={cn(
        'mx-4 my-2 rounded-3xl bg-popover border border-border/60 shadow-xl',
        className
      )}
    >
      <View className="flex-row items-center gap-2 p-3">
        {/* Clickable Banner Content */}
        <Pressable
          onPress={() => {
            if (onPressBanner) {
              onPressBanner(notification);
            }
            onDismiss();
          }}
          accessibilityRole="button"
          accessibilityLabel={notification.title || 'Notification'}
          className="min-w-0 flex-1 flex-row items-center gap-3 active:opacity-80"
        >
          {/* Type Icon Badge Container */}
          <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-secondary">
            {getIcon(notification.metadata?.type || notification.type)}
          </View>

          {/* Text Content */}
          <View className="min-w-0 flex-1">
            <View className="flex-row items-center gap-2">
              <Text
                className="min-w-0 flex-1 text-sm font-bold tracking-tight"
                style={{ color: colors.foreground }}
                numberOfLines={1}
              >
                {notification.title || 'New Notification'}
              </Text>
              <View className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5">
                <Text className="text-micro font-bold uppercase tracking-widest text-primary-ink">LIVE</Text>
              </View>
            </View>

            <Text
              className="mt-0.5 text-xs font-medium"
              style={{ color: colors.mutedForeground }}
              numberOfLines={2}
            >
              {notification.body || ''}
            </Text>
          </View>
        </Pressable>

        {/* Close Button */}
        <Pressable
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel="Dismiss notification"
          hitSlop={8}
          className="h-8 w-8 shrink-0 items-center justify-center rounded-full active:bg-muted"
        >
          <X size={16} className="text-muted-foreground" />
        </Pressable>
      </View>
    </Animated.View>
  );
};

export default RealtimeNotificationToast;
