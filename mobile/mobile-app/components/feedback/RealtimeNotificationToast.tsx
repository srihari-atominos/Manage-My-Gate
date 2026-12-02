import React, { useEffect, useState } from 'react';
import { View, Pressable, Image, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown, FadeOutUp } from 'react-native-reanimated';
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
  const [imageError, setImageError] = useState(false);
  const { width } = useWindowDimensions();
  const isWide = width >= 600;
  const photoUrl = resolveVisitorPhotoUrl(notification?.metadata?.photoUrl);

  useEffect(() => {
    setImageError(false);
  }, [notification?.id, notification?._id, photoUrl]);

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
      return <QrCode size={18} color="#03A9F4" />;
    }
    switch (normalized) {
      case 'INVITATION':
      case 'INVITE':
      case 'COMMUNITY_INVITATION':
        return <UserPlus size={18} color="#2563EB" />;
      case 'BILLING':
      case 'FINANCIAL':
        return <CreditCard size={18} color="#10b981" />;
      case 'COMPLAINT':
      case 'WARNING':
      case 'ERROR':
        return <AlertCircle size={18} color="#f43f5e" />;
      case 'NOTICE':
      case 'COMMUNITY':
        return <BellRing size={18} color="#14b8a6" />;
      case 'AMENITY':
        return <Search size={18} color="#6366f1" />;
      default:
        return <Info size={18} color="#3b82f6" />;
    }
  };

  return (
    <Animated.View
      entering={FadeInDown.duration(350)}
      exiting={FadeOutUp.duration(250)}
      style={isWide ? { maxWidth: 520, width: '100%', alignSelf: 'center' } : undefined}
      className={cn(
        isWide
          ? 'my-2 rounded-2xl bg-card border border-primary/40 shadow-xl overflow-hidden'
          : 'mx-4 my-2 rounded-2xl bg-card border border-primary/40 shadow-xl overflow-hidden',
        className
      )}
    >
      <View className="p-3.5 flex-row items-center gap-3 bg-card">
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
          className="flex-1 flex-row items-center gap-3 active:opacity-80"
        >
          {/* Visitor Photo Thumbnail or Type Icon Badge */}
          {photoUrl && !imageError ? (
            <Image
              source={{ uri: photoUrl }}
              className="w-11 h-11 rounded-xl bg-muted border border-primary/25 shrink-0"
              resizeMode="cover"
              accessibilityLabel={notification.metadata?.visitorName || 'Visitor photo'}
              onError={() => setImageError(true)}
            />
          ) : (
            <View className="p-2.5 rounded-xl bg-primary/10 border border-primary/20 items-center justify-center shrink-0">
              {getIcon(notification.metadata?.type || notification.type)}
            </View>
          )}

          {/* Text Content */}
          <View className="flex-1 pe-2">
            <View className="flex-row items-center justify-between gap-1">
              <Text
                className="text-xs font-black text-foreground tracking-tight"
                numberOfLines={1}
              >
                {notification.title || 'New Notification'}
              </Text>
              <View className="bg-primary/15 px-1.5 py-0.5 rounded-full">
                <Text className="text-[9px] font-bold text-primary">LIVE</Text>
              </View>
            </View>

            <Text
              className="text-[11px] text-muted-foreground mt-0.5 leading-snug"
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
          className="p-1.5 rounded-full bg-secondary border border-border/60 active:opacity-70 shrink-0"
        >
          <X size={14} className="text-muted-foreground" />
        </Pressable>
      </View>
    </Animated.View>
  );
};

export default RealtimeNotificationToast;
