import React, { useState, useEffect, useCallback } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DetailRow } from '@/components/ui/DetailRow';
import {
  Building2,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowRight,
  Info,
} from 'lucide-react-native';
import { NotificationItemData } from '../services/notificationService';
import authService from '../../auth/services/authService';
import { useTranslation } from '@/src/utils/i18n';
import { AppLoader } from '@/components/ui/AppLoader';

export interface InvitationDetailModalProps {
  visible: boolean;
  onClose: () => void;
  notification: NotificationItemData | null;
  onAccept: (token: string, orgId?: string, orgName?: string) => Promise<void>;
}

export const extractInvitationToken = (notification?: NotificationItemData | null): string => {
  if (!notification) return '';
  if (notification.metadata?.token) return String(notification.metadata.token);
  if (notification.metadata?.invitationToken) return String(notification.metadata.invitationToken);
  const url = notification.actionUrl || '';
  const match = url.match(/[\/?&](?:token|code)=([^&#]+)|\/invite\/(?:app\/|web\/)?([a-f0-9]{32,64}|[^/?&#]+)/i);
  if (match) return match[1] || match[2] || '';
  return '';
};

export const InvitationDetailModal: React.FC<InvitationDetailModalProps> = ({
  visible,
  onClose,
  notification,
  onAccept,
}) => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [inviteDetails, setInviteDetails] = useState<{
    orgName?: string;
    roleName?: string;
    unitNumber?: string;
    inviterName?: string;
    membershipStatus?: string;
    invitationStatus?: string;
    orgId?: string;
    expiresAt?: string;
    isExisting?: boolean;
    isAlreadyMember?: boolean;
  } | null>(null);

  const token = extractInvitationToken(notification);

  // Initialize or fetch details on modal appearance
  useEffect(() => {
    if (!visible || !notification) {
      setInviteDetails(null);
      setErrorMsg(null);
      return;
    }

    let isMounted = true;

    // Prepopulate with notification metadata or parsed title/body if available
    const meta = notification.metadata || {};
    let parsedOrgName = meta.communityName || meta.orgName || '';
    let parsedRoleName = meta.roleName || meta.role || '';
    let parsedUnit = meta.villaLabel || meta.unitNumber || meta.unit || '';

    if (!parsedOrgName && notification.title) {
      const match = notification.title.match(/Invitation to (.+)/i);
      if (match) parsedOrgName = match[1].trim();
    }

    if (!parsedRoleName && notification.body) {
      const match = notification.body.match(/\(([^)]+)\)/);
      if (match) {
        const parts = match[1].split('•').map((s) => s.trim());
        if (parts.length === 2) {
          parsedUnit = parts[0];
          parsedRoleName = parts[1];
        } else if (parts.length === 1) {
          parsedRoleName = parts[0];
        }
      }
    }

    setInviteDetails({
      orgName: parsedOrgName || 'Community Workspace',
      roleName: parsedRoleName || 'Member',
      unitNumber: parsedUnit || '',
      orgId: meta.orgId || '',
      membershipStatus: 'Pending',
      invitationStatus: 'PENDING',
    });

    // If we have a token, fetch live validation from backend
    if (token) {
      setLoading(true);
      authService
        .validateInvite(token)
        .then((res: any) => {
          if (!isMounted) return;
          const data = res?.data?.data || res?.data || res;
          if (data && data.valid) {
            setInviteDetails({
              orgName: data.orgName || parsedOrgName || 'Community Workspace',
              roleName: data.role || data.roleName || parsedRoleName || 'Member',
              unitNumber: data.unit || data.villa || parsedUnit || '',
              inviterName: data.inviterName || '',
              membershipStatus: data.membershipStatus || 'Pending',
              invitationStatus: data.invitationStatus || 'PENDING',
              orgId: data.orgId || meta.orgId || '',
              expiresAt: data.expiresAt || '',
              isExisting: !!data.isExisting,
              isAlreadyMember: data.membershipStatus === 'Active' || data.isAlreadyMemberInOrg,
            });
            setErrorMsg(null);
          }
        })
        .catch((err: any) => {
          if (!isMounted) return;
          const msg = err?.response?.data?.message || err?.message || '';
          if (
            msg.toLowerCase().includes('already') ||
            msg.toLowerCase().includes('accepted')
          ) {
            setInviteDetails((prev) => ({
              ...prev,
              membershipStatus: 'Active',
              invitationStatus: 'ACCEPTED',
              isAlreadyMember: true,
            }));
          } else if (msg) {
            setErrorMsg(msg);
          }
        })
        .finally(() => {
          if (isMounted) setLoading(false);
        });
    }

    return () => {
      isMounted = false;
    };
  }, [visible, notification, token]);

  const handleAcceptPress = useCallback(async () => {
    if (!token) {
      setErrorMsg('Invitation token is missing or expired.');
      return;
    }
    setAccepting(true);
    setErrorMsg(null);
    try {
      await onAccept(token, inviteDetails?.orgId, inviteDetails?.orgName);
      onClose();
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to accept invitation.';
      setErrorMsg(msg);
    } finally {
      setAccepting(false);
    }
  }, [token, inviteDetails, onAccept, onClose]);


  const isRejected =
    inviteDetails?.membershipStatus === 'Rejected' ||
    inviteDetails?.invitationStatus === 'REJECTED';

  const isAccepted =
    inviteDetails?.membershipStatus === 'Active' ||
    inviteDetails?.invitationStatus === 'ACCEPTED' ||
    inviteDetails?.isAlreadyMember;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('community_invitation', 'Community Invitation')}
    >
      <View className="gap-4 pt-1">
        {/* Header Visual Banner */}
        <View className="items-center justify-center rounded-2xl bg-secondary px-4 py-5">
          <View
            className={`mb-3 h-16 w-16 items-center justify-center rounded-2xl ${
              isRejected
                ? 'bg-danger-soft'
                : isAccepted
                ? 'bg-success-soft'
                : 'bg-card'
            }`}
          >
            {isRejected ? (
              <Icon as={XCircle} size={30} className="text-danger" />
            ) : isAccepted ? (
              <Icon as={CheckCircle2} size={30} className="text-success" />
            ) : (
              <Icon as={Building2} size={30} className="text-primary" />
            )}
          </View>

          <Text className="text-center text-lg font-bold tracking-tight text-foreground" numberOfLines={2}>
            {inviteDetails?.orgName || t('community_workspace', 'Community Workspace')}
          </Text>

          <View className="mt-2 flex-row flex-wrap items-center justify-center gap-2">
            {isRejected ? (
              <StatusBadge variant="danger" label={t('declined', 'Declined')} dot={true} />
            ) : isAccepted ? (
              <StatusBadge variant="success" label={t('active_member', 'Active Member')} dot={true} />
            ) : (
              <StatusBadge variant="warning" label={t('pending_response', 'Pending Response')} dot={true} />
            )}
            {inviteDetails?.roleName ? (
              <StatusBadge variant="neutral" label={inviteDetails.roleName} />
            ) : null}
          </View>
        </View>

        {/* Loading Indicator */}
        {loading ? (
          <View className="py-6 items-center justify-center gap-2">
            <AppLoader variant="inline" />
            <Text className="text-xs font-medium text-muted-foreground">
              {t('verifying_invitation', 'Verifying invitation status...')}
            </Text>
          </View>
        ) : null}

        {/* Error Notice */}
        {errorMsg ? (
          <View accessibilityRole="alert" className="flex-row items-start gap-2.5 rounded-xl border border-danger/20 bg-danger-soft p-3">
            <Icon as={AlertCircle} size={16} className="mt-0.5 shrink-0 text-danger" />
            <Text className="flex-1 text-xs font-medium text-danger">{errorMsg}</Text>
          </View>
        ) : null}

        {/* Details Table */}
        {!loading ? (
          <View className="rounded-2xl border border-border/60 bg-card px-4 py-1 shadow-xs">
            <DetailRow
              label={t('organization', 'Community')}
              value={inviteDetails?.orgName || '—'}
              iconName="Building2"
            />

            {inviteDetails?.roleName ? (
              <DetailRow
                label={t('assigned_role', 'Assigned Role')}
                value={inviteDetails.roleName}
                iconName="ShieldCheck"
              />
            ) : null}

            {inviteDetails?.unitNumber ? (
              <DetailRow
                label={t('unit_villa', 'Unit / Villa')}
                value={inviteDetails.unitNumber}
                iconName="Home"
              />
            ) : null}

            {inviteDetails?.inviterName ? (
              <DetailRow
                label={t('invited_by', 'Invited By')}
                value={inviteDetails.inviterName}
                iconName="User"
              />
            ) : null}

            {inviteDetails?.expiresAt ? (
              <DetailRow
                label={t('expires', 'Expires')}
                value={new Date(inviteDetails.expiresAt).toLocaleDateString([], {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
                iconName="Clock"
                isLast={true}
              />
            ) : null}
          </View>
        ) : null}

        {/* Information Callout */}
        {!isRejected && !isAccepted ? (
          <View className="flex-row items-start gap-2.5 rounded-xl border border-info/20 bg-info-soft p-3">
            <Icon as={Info} size={16} className="mt-0.5 shrink-0 text-info" />
            <Text className="flex-1 text-xs font-medium leading-snug text-foreground">
              {t(
                'invitation_accept_desc',
                'Accepting will grant you full access to this community. Your active session will switch to this workspace immediately.'
              )}
            </Text>
          </View>
        ) : null}

        {/* Action Buttons */}
        <View className="gap-2.5 pb-2 pt-2">
          {!isRejected && !isAccepted ? (
            <>
              <Button
                variant="default"
                onPress={handleAcceptPress}
                loading={accepting}
                disabled={loading}
                size="lg"
                leftIcon={ShieldCheck}
                className="w-full"
              >
                {t('accept_and_join', 'Accept & Switch Community')}
              </Button>
            </>
          ) : isAccepted ? (
            <Button
              variant="default"
              onPress={handleAcceptPress}
              loading={accepting}
              size="lg"
              leftIcon={ArrowRight}
              className="w-full"
            >
              {t('switch_to_community', 'Switch to this Community')}
            </Button>
          ) : (
            <Button variant="outline" onPress={onClose} className="w-full">
              {t('close', 'Close')}
            </Button>
          )}
        </View>
      </View>
    </BottomSheet>
  );
};

export default InvitationDetailModal;
