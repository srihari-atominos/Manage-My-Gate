import React, { useState, useEffect } from 'react';
import { View, Image, useWindowDimensions, Platform, Vibration } from 'react-native';
import { Text } from '@/components/ui/text';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DetailRow } from '@/components/ui/DetailRow';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { ShieldAlert, Check, X, Camera } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { localeFor } from '@/src/utils/i18n/locale';
import { NotificationItemData } from '../services/notificationService';
import type { PassTypeKey } from '@/src/features/visitor/mocks/visitorMocks';
import { governmentIdName } from '@/src/features/visitor/utils/governmentId';
import { PASS_TYPE_LABELS, travelLabel, walkInRows } from '@/src/features/visitor/utils/walkInTypes';
import { resolveVisitorPhotoUrl } from '@/src/features/visitor/utils/mapBackendWalkInToApprovalItem';

export interface WalkInQuickDecisionModalProps {
  visible: boolean;
  notification: NotificationItemData | null;
  onClose: () => void;
  onApprove: (logId: string) => Promise<void>;
  onReject: (logId: string) => Promise<void>;
}

export const extractWalkInLogId = (notification?: NotificationItemData | null): string => {
  if (!notification) return '';
  const meta = notification.metadata || {};
  return (
    meta.logId ||
    meta.visitorLogId ||
    meta.entityId ||
    meta._id ||
    meta.id ||
    ''
  );
};

export const isWalkInNotification = (notification?: NotificationItemData | null): boolean => {
  if (!notification) return false;
  const meta = notification.metadata || {};
  const type = String(notification.type || meta.type || '').toUpperCase();
  if (type === 'VISITOR_REQUEST') return true;
  // The host's answer, sent back to the guard: there is nothing left to decide.
  if (String(meta.type || '').toUpperCase() === 'VISITOR_RESOLVED') return false;

  const title = (notification.title || '').toLowerCase();
  const body = (notification.body || '').toLowerCase();
  const url = (notification.actionUrl || '').toLowerCase();

  return (
    title.includes('gate approval') ||
    title.includes('walk-in') ||
    title.includes('walkin') ||
    body.includes('waiting at the gate') ||
    url.includes('tab=walkin') ||
    url.includes('walk-in')
  );
};

export const WalkInQuickDecisionModal: React.FC<WalkInQuickDecisionModalProps> = ({
  visible,
  notification,
  onClose,
  onApprove,
  onReject,
}) => {
  const { t, translateText, language } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [actionType, setActionType] = useState<'APPROVE' | 'REJECT' | null>(null);
  const [confirmRejectOpen, setConfirmRejectOpen] = useState(false);
  const [imageError, setImageError] = useState(false);
  const { width } = useWindowDimensions();
  const isWide = width >= 600;

  const photoUrl = resolveVisitorPhotoUrl(notification?.metadata?.photoUrl);

  useEffect(() => {
    setImageError(false);
  }, [notification?.id, notification?._id, photoUrl]);

  useEffect(() => {
    if (!visible || !notification || Platform.OS === 'web') return;
    try {
      Vibration.vibrate([0, 650, 350], true);
    } catch {
      // Safe no-op on devices without vibration hardware
    }
    return () => {
      try {
        Vibration.cancel();
      } catch {}
    };
  }, [visible, notification?.id, notification?._id]);

  if (!notification) return null;

  const meta = notification.metadata || {};
  const logId = extractWalkInLogId(notification);

  let visitorName = meta.visitorName;
  if (!visitorName && notification.body) {
    const match = notification.body.match(/Visitor "([^"]+)"/i);
    if (match) visitorName = match[1];
  }
  visitorName = visitorName || 'Walk-In Visitor';

  const phone = meta.phone || '';
  const vehicleNumber = meta.vehicleNumber || '';
  const gateName = meta.gateName || 'Main gate';

  const handleApprovePress = async () => {
    if (!logId) return;
    setLoading(true);
    setActionType('APPROVE');
    try {
      await onApprove(logId);
      onClose();
    } finally {
      setLoading(false);
      setActionType(null);
    }
  };

  const handleRejectConfirm = async () => {
    if (!logId) return;
    setConfirmRejectOpen(false);
    setLoading(true);
    setActionType('REJECT');
    try {
      await onReject(logId);
      onClose();
    } finally {
      setLoading(false);
      setActionType(null);
    }
  };

  return (
    <>
      <BottomSheet
        visible={visible}
        onClose={onClose}
        title={t('gate_walkin_request', 'Gate Walk-In Approval')}
      >
        <View className="gap-4 pb-6">
          {/* Header Warning Banner */}
          <View className="flex-row items-center gap-3 rounded-2xl border border-warning/20 bg-warning-soft p-4">
            <View className="h-11 w-11 items-center justify-center rounded-xl bg-card">
              <Icon as={ShieldAlert} size={20} className="text-warning" />
            </View>
            <View className="min-w-0 flex-1">
              <Text className="text-sm font-bold text-foreground">
                {t('visitor_at_gate', 'Visitor Waiting at Gate')}
              </Text>
              <Text className="mt-0.5 text-xs font-medium text-muted-foreground">
                {translateText(gateName)} • {t('action_required', 'Action Required')}
              </Text>
            </View>
            <StatusBadge label={t('pending', 'Pending')} variant="warning" dot size="sm" />
          </View>

          {/* Live Captured Gate Photo */}
          {photoUrl && !imageError ? (
            <View className="bg-card border border-primary/20 rounded-2xl p-3.5 gap-2.5">
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-1.5">
                  <Icon as={Camera} size={15} className="text-primary" />
                  <Text className="text-xs font-bold text-foreground">
                    {t('live_gate_photo', 'Live Gate Photo')}
                  </Text>
                </View>
                <StatusBadge label={t('gate_capture', 'Gate Capture')} variant="success" size="sm" dot />
              </View>

              <View className={`w-full ${isWide ? 'h-56' : 'h-48'} rounded-xl overflow-hidden bg-muted border border-border items-center justify-center`}>
                <Image
                  source={{ uri: photoUrl }}
                  className="w-full h-full"
                  resizeMode="cover"
                  accessibilityLabel={`${visitorName} gate photo`}
                  onError={() => setImageError(true)}
                />
              </View>
            </View>
          ) : null}

          {/* Visitor Details */}
          <View className="gap-2 rounded-2xl border border-border bg-card p-3 shadow-xs">
            <DetailRow
              label={t('visitor_name', 'Visitor Name')}
              value={visitorName}
              iconName="User"
            />
            {phone ? (
              <DetailRow
                label={t('phone_number', 'Phone Number')}
                value={phone}
                iconName="Phone"
                copyable
              />
            ) : null}
            {meta.walkIn?.passType ? (
              <DetailRow
                label="Pass type"
                value={translateText(PASS_TYPE_LABELS[meta.walkIn.passType as PassTypeKey] || meta.walkIn.passType)}
                iconName="Tag"
              />
            ) : null}
            {walkInRows(meta.walkIn, localeFor(language)).map((row) => (
              <DetailRow key={row.label} label={row.label} value={translateText(row.value)} iconName={row.iconName} />
            ))}
            {meta.purpose ? (
              <DetailRow label={t('purpose_of_visit', 'Purpose of Visit')} value={translateText(meta.purpose)} iconName="FileText" />
            ) : null}
            {meta.vehicleType ? (
              <DetailRow label="Travel by" value={translateText(travelLabel(meta.vehicleType))} iconName="Car" />
            ) : null}
            {vehicleNumber ? (
              <DetailRow
                label={t('vehicle_number', 'Vehicle Plate')}
                value={vehicleNumber}
                iconName="Car"
                copyable
              />
            ) : null}
            {meta.idProofMasked ? (
              <DetailRow label={governmentIdName(meta.idProofType)} value={meta.idProofMasked} iconName="ShieldCheck" />
            ) : null}
            <DetailRow
              label={t('gate_location', 'Gate Location')}
              value={translateText(gateName)}
              iconName="Shield"
              isLast
            />
          </View>

          {/* Action CTAs */}
          <View className="flex-row items-center gap-3 pt-2">
            <Button
              variant="destructive"
              onPress={() => setConfirmRejectOpen(true)}
              disabled={loading}
              loading={loading && actionType === 'REJECT'}
              size="lg"
              leftIcon={X}
              className="flex-1"
            >
              {t('deny', 'Deny')}
            </Button>

            <Button
              variant="success"
              onPress={handleApprovePress}
              disabled={loading}
              loading={loading && actionType === 'APPROVE'}
              size="lg"
              leftIcon={Check}
              className="flex-1"
            >
              {t('approve', 'Approve')}
            </Button>
          </View>
        </View>
      </BottomSheet>

      <ConfirmationModal
        visible={confirmRejectOpen}
        title={t('deny_walkin_title', 'Deny Walk-In Entry?')}
        message={t(
          'deny_walkin_msg',
          `Are you sure you want to deny gate entry for ${visitorName}? Security will be notified immediately.`
        )}
        variant="danger"
        confirmLabel={t('deny_entry', 'Deny Entry')}
        onConfirm={handleRejectConfirm}
        onCancel={() => setConfirmRejectOpen(false)}
      />
    </>
  );
};

export default WalkInQuickDecisionModal;
