import React, { useState, useCallback } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from '@/src/utils/safeRouter';
import { useDispatch } from 'react-redux';
import { AppDispatch } from '@/src/store/store';
import { useNotifications } from '@/src/features/notification/hooks/useNotifications';
import { RealtimeNotificationToast } from './RealtimeNotificationToast';
import {
  InvitationDetailModal,
  extractInvitationToken,
} from '@/src/features/notification/components/InvitationDetailModal';
import {
  WalkInQuickDecisionModal,
  isWalkInNotification,
} from '@/src/features/notification/components/WalkInQuickDecisionModal';
import { resolveWalkInRequest } from '@/src/features/visitor/store/visitorPassSlice';
import { resolveNotificationRoute } from '@/src/features/notification/utils/notificationNavigation';
import { NotificationItemData } from '@/src/features/notification/services/notificationService';
import { switchWorkspaceContextThunk } from '@/src/features/auth/store/authSlice';
import { stopGuardSosAlarm } from '@/src/features/sos/services/sosAlarmService';
import { setAlarmMuted } from '@/src/features/sos/store/sosSlice';
import { useTranslation } from '@/src/utils/i18n';
import { contentWidth } from '@/lib/theme/tokens';

/**
 * GlobalNotificationPresenter Component
 *
 * Mounts at the root level (_layout.tsx) inside the Redux Provider tree.
 * 1. Guarantees the real-time Socket.io and push notification listener stays permanently active.
 * 2. Renders an interactive heads-up toast banner whenever `latestNotification` arrives.
 * 3. Immediately opens the invitation details modal with an acceptance action if the notification is an invitation.
 * 4. Navigates to the appropriate domain screen for any other notification type.
 */
export const GlobalNotificationPresenter: React.FC = () => {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const { t } = useTranslation();

  const {
    latestNotification,
    dismissLatestNotification,
    markAsRead,
    fetchNotifications,
  } = useNotifications();

  const [selectedInviteNotification, setSelectedInviteNotification] = useState<NotificationItemData | null>(null);
  const [isInviteModalVisible, setIsInviteModalVisible] = useState(false);

  const [selectedWalkInNotification, setSelectedWalkInNotification] = useState<NotificationItemData | null>(null);
  const [isWalkInModalVisible, setIsWalkInModalVisible] = useState(false);

  // Helper to determine whether a notification represents an invitation
  const isInvitation = useCallback((notification?: NotificationItemData | null): boolean => {
    if (!notification) return false;
    const metaType = String(notification.metadata?.type || notification.type || '').toUpperCase();

    // STRICT EXCLUSION: Visitor pass, visitor log, or gate approval notifications are NEVER community invitations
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

  const handlePressBanner = useCallback((notification: NotificationItemData) => {
    const notifId = notification.id || notification._id;
    if (notifId) {
      markAsRead(notifId);
    }

    if (isInvitation(notification)) {
      setSelectedInviteNotification(notification);
      setIsInviteModalVisible(true);
    } else if (isWalkInNotification(notification)) {
      setSelectedWalkInNotification(notification);
      setIsWalkInModalVisible(true);
    } else {
      const targetRoute = resolveNotificationRoute({
        notificationId: notifId,
        type: notification.type,
        actionUrl: notification.actionUrl,
        title: notification.title,
        body: notification.body,
        orgId: notification.orgId,
        ...(notification.metadata || {}),
      });

      if (targetRoute.startsWith('/(resident)/sos')) {
        stopGuardSosAlarm();
        dispatch(setAlarmMuted(true));
      }

      try {
        router.push(targetRoute as any);
      } catch {
        router.push('/(resident)/notifications' as any);
      }
    }
  }, [isInvitation, markAsRead, router]);

  const handleApproveWalkIn = useCallback(
    async (logId: string) => {
      try {
        await dispatch(resolveWalkInRequest({ id: logId, action: 'APPROVE' })).unwrap();
        const notifId = selectedWalkInNotification?.id || selectedWalkInNotification?._id;
        if (notifId) {
          markAsRead(notifId);
        }
        setIsWalkInModalVisible(false);
        setSelectedWalkInNotification(null);
        await fetchNotifications(1, 10);
        Alert.alert(t('approved', 'Entry Approved'), t('walkin_approved_msg', 'Visitor gate entry has been approved.'));
      } catch (err: any) {
        const msg = err?.message || err || 'Failed to approve walk-in request';
        Alert.alert(t('error', 'Error'), msg);
        throw err;
      }
    },
    [dispatch, selectedWalkInNotification, markAsRead, fetchNotifications, t]
  );

  const handleRejectWalkIn = useCallback(
    async (logId: string) => {
      try {
        await dispatch(resolveWalkInRequest({ id: logId, action: 'REJECT' })).unwrap();
        const notifId = selectedWalkInNotification?.id || selectedWalkInNotification?._id;
        if (notifId) {
          markAsRead(notifId);
        }
        setIsWalkInModalVisible(false);
        setSelectedWalkInNotification(null);
        await fetchNotifications(1, 10);
        Alert.alert(t('denied', 'Entry Denied'), t('walkin_denied_msg', 'Visitor gate entry has been denied.'));
      } catch (err: any) {
        const msg = err?.message || err || 'Failed to reject walk-in request';
        Alert.alert(t('error', 'Error'), msg);
        throw err;
      }
    },
    [dispatch, selectedWalkInNotification, markAsRead, fetchNotifications, t]
  );

  const handleAcceptInvitation = useCallback(
    async (token: string) => {
      // Notifications carry invitation context only; they never activate access.
      router.push({ pathname: '/(auth)/login', params: { inviteToken: token } });
    },
    [router]
  );


  return (
    <>
      {latestNotification && (
        <View
          pointerEvents="box-none"
          style={[
            styles.toastContainer,
            { top: insets.top > 0 ? insets.top + 4 : 12 },
          ]}
        >
          <View style={styles.toastFrame}>
            <RealtimeNotificationToast
              notification={latestNotification}
              onDismiss={dismissLatestNotification}
              onPressBanner={handlePressBanner}
              autoDismissDuration={6000}
            />
          </View>
        </View>
      )}

      {selectedInviteNotification && (
        <InvitationDetailModal
          visible={isInviteModalVisible}
          notification={selectedInviteNotification}
          onClose={() => {
            setIsInviteModalVisible(false);
            setSelectedInviteNotification(null);
          }}
          onAccept={handleAcceptInvitation}
        />
      )}

      {selectedWalkInNotification && (
        <WalkInQuickDecisionModal
          visible={isWalkInModalVisible}
          notification={selectedWalkInNotification}
          onClose={() => {
            setIsWalkInModalVisible(false);
            setSelectedWalkInNotification(null);
          }}
          onApprove={handleApproveWalkIn}
          onReject={handleRejectWalkIn}
        />
      )}
    </>
  );
};

const styles = StyleSheet.create({
  toastContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 99999,
    elevation: 99999,
    alignItems: 'center',
  },
  // Full width on phones; capped and centred on tablets.
  toastFrame: {
    width: '100%',
    maxWidth: contentWidth.sheet,
  },
});

export default GlobalNotificationPresenter;
