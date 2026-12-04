import React, { useState } from 'react';
import { View, Alert } from 'react-native';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Text } from '@/components/ui/text';
import { CheckCircle2, Clock, ShieldAlert } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';

/**
 * NoticeAcknowledgementCard
 * Dedicated visual container for mandatory acknowledgement flows on critical notices.
 */
export function NoticeAcknowledgementCard({
  notice,
  onAcknowledge,
  loading = false,
  isAdmin = false,
}) {
  const [confirming, setConfirming] = useState(false);
  const { colors } = useTheme();

  if (!notice || !notice.requiresAcknowledgement) {
    return null;
  }

  const hasAcknowledged = !!notice.hasAcknowledged;
  const ackData = notice.userAcknowledgement;
  const deadline = notice.acknowledgementDeadline ? new Date(notice.acknowledgementDeadline) : null;
  const isPastDeadline = deadline ? new Date() > deadline : false;

  const formattedDeadline = deadline
    ? deadline.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const formattedAckDate = ackData?.acknowledgedAt
    ? new Date(ackData.acknowledgedAt).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : null;
    
  const formattedAckTime = ackData?.acknowledgedAt
    ? new Date(ackData.acknowledgedAt).toLocaleTimeString(undefined, {
        hour: 'numeric',
        minute: '2-digit',
      })
    : null;

  const handlePressAcknowledge = () => {
    Alert.alert(
      'Acknowledge Notice',
      'By acknowledging, you confirm that you have read and understood this critical community notice.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm & Acknowledge',
          style: 'default',
          onPress: () => onAcknowledge && onAcknowledge(),
        },
      ]
    );
  };

  return (
    <Card className={`mb-4 p-4 shadow-none ${hasAcknowledged ? 'border-success/20 bg-success-soft' : isPastDeadline ? 'border-danger/20 bg-danger-soft' : 'border-warning/20 bg-warning-soft'}`}>
      <View className="mb-2 flex-row items-center justify-between gap-2">
        <View className="min-w-0 flex-1 flex-row items-center gap-2">
          {hasAcknowledged ? (
            <CheckCircle2 size={20} color={colors.success} />
          ) : (
            <ShieldAlert size={20} color={isPastDeadline ? colors.danger : colors.warning} />
          )}
          <Text className="min-w-0 flex-1 text-base font-bold text-foreground">
            {hasAcknowledged ? 'Acknowledged' : 'Action Required: Acknowledge'}
          </Text>
        </View>
        <StatusBadge
          label={hasAcknowledged ? 'Completed' : isPastDeadline ? 'Past Deadline' : 'Pending'}
          variant={hasAcknowledged ? 'success' : isPastDeadline ? 'danger' : 'warning'}
          size="sm"
        />
      </View>

      <Text className="mb-3 text-start text-sm font-medium leading-snug text-foreground">
        {hasAcknowledged
          ? (formattedAckDate && formattedAckTime ? `You acknowledged this notice on ${formattedAckDate} at ${formattedAckTime}.` : 'You have formally acknowledged this critical notice. Your confirmation has been recorded.')
          : 'This is a mandatory compliance notice requiring explicit acknowledgement from residents.'}
      </Text>

      {formattedDeadline && (
        <View className="mb-3 flex-row items-center gap-1.5">
          <Clock size={14} color={colors.mutedForeground} />
          <Text className="min-w-0 flex-1 text-xs font-medium text-muted-foreground">
            {isPastDeadline ? 'Deadline passed on: ' : 'Acknowledgement Deadline: '}
            <Text className="font-semibold text-foreground">{formattedDeadline}</Text>
          </Text>
        </View>
      )}

      {/* Admin overview progress */}
      {isAdmin && notice.acknowledgementCount !== undefined && (
        <View className="mb-3 rounded-lg bg-card p-3">
          <Text className="text-xs font-medium text-muted-foreground">
            Total Community Acknowledgements:{' '}
            <Text className="font-bold text-foreground">{notice.acknowledgementCount}</Text>
          </Text>
        </View>
      )}

      {/* Action CTA */}
      {!hasAcknowledged && (
        <Button
          variant={isPastDeadline ? 'outline' : 'default'}
          size="default"
          onPress={handlePressAcknowledge}
          loading={loading}
          disabled={loading}
          className="w-full mt-1"
        >
          {loading ? 'Submitting...' : '✓ Acknowledge Notice'}
        </Button>
      )}
    </Card>
  );
}

export default NoticeAcknowledgementCard;
