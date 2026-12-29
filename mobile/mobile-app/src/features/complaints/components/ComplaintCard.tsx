import React from 'react';
import { View, Alert, Clipboard } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/button';
import { MapPin, ChevronRight, UserCheck, AlertTriangle, Sparkles, UserPlus } from 'lucide-react-native';
import { Complaint } from '../types';
import { useTranslation } from '@/src/utils/i18n';
import { getStatusDisplay } from '../utils/complaintStatus';
import { PressableScale } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { PriorityTag } from './PriorityTag';
import { getComplaintCategoryVisual } from './ComplaintTypeSheet';
import { ComplaintProgressBar } from './ComplaintProgressBar';

interface ComplaintCardProps {
  complaint: Complaint;
  onPress: () => void;
  onAssignPress?: () => void;
  onCancelPress?: () => void;
  onConfirmPress?: () => void;
  showAssignButton?: boolean;
  actionButtons?: React.ReactNode;
}

export const ComplaintCard: React.FC<ComplaintCardProps> = ({
  complaint,
  onPress,
  onAssignPress,
  onCancelPress,
  onConfirmPress,
  showAssignButton = false,
  actionButtons,
}) => {
  const { t, translateText } = useTranslation();
  const isPendingConfirmation =
    complaint.status === 'Completed' ||
    complaint.status === 'Work Completed' ||
    complaint.status === 'Waiting For Resident Confirmation';
  const isOpenState = ['Submitted', 'Open', 'Waiting For Assignment'].includes(complaint.status);
  const isUnassigned = !complaint.assignedTechnicianName && !complaint.vendor;

  const locationStr = [
    complaint.location?.flat ? `${t('flat_label', 'Flat')} ${complaint.location.flat}` : null,
    complaint.location?.floor ? `${t('floor_label', 'Floor')} ${complaint.location.floor}` : null,
    complaint.location?.building,
    complaint.location?.tower ? `${t('tower_label', 'Tower')} ${complaint.location.tower}` : null,
    complaint.location?.commonArea ? translateText(complaint.location.commonArea) : null,
  ]
    .filter(Boolean)
    .join(', ');

  const dateStr = complaint.createdAt
    ? new Date(complaint.createdAt).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      })
    : '';

  // Only the resident (who gets the confirm action) sees "Confirm it is fixed"; staff and managers see who has the next move.
  const residentView = Boolean(onConfirmPress);
  const statusDisplay = getStatusDisplay(complaint.status, residentView ? 'resident' : 'staff');
  const statusVariant = statusDisplay.variant;

  const getSLAInfo = () => {
    if (complaint.status === 'Closed' || complaint.status === 'Completed' || complaint.status === 'Cancelled') {
      return null;
    }
    if (complaint.slaDueDate) {
      const dueTime = new Date(complaint.slaDueDate).getTime();
      const nowTime = Date.now();
      const diffHours = Math.round((dueTime - nowTime) / (1000 * 60 * 60));
      if (diffHours < 0) {
        return { label: t('sla_breached', 'SLA Breached'), isBreached: true };
      }
    }
    return null;
  };

  const slaInfo = getSLAInfo();

  // Mobile Long-Press Gesture Context Action
  const handleLongPress = () => {
    const ticketRef = complaint.complaintNumber || complaint._id.slice(-6);
    Clipboard.setString(ticketRef);
    Alert.alert(
      'Ticket Number Copied',
      `Ticket #${ticketRef} copied to clipboard.\n\nStatus: ${complaint.status}\nCategory: ${complaint.category}`
    );
  };

  const categoryVisual = getComplaintCategoryVisual(complaint.category);

  return (
    <PressableScale
      onPress={onPress}
      onLongPress={handleLongPress}
      delayLongPress={400}
      accessibilityRole="button"
      accessibilityLabel={`View ticket ${complaint.complaintNumber}: ${complaint.title}`}
      className={cn(
        'rounded-2xl bg-card border border-border p-4 shadow-xs',
        isPendingConfirmation && 'border-warning/50'
      )}
    >
      {/* 1. Header: category tile, title, ticket meta */}
      <View className="flex-row items-start gap-3">
        <View
          className={cn(
            'h-11 w-11 shrink-0 items-center justify-center rounded-full',
            !categoryVisual.tint && 'bg-primary/10'
          )}
          style={categoryVisual.tint ? { backgroundColor: categoryVisual.tint } : undefined}
        >
          {categoryVisual.color ? (
            <Icon as={categoryVisual.icon} size={20} color={categoryVisual.color} />
          ) : (
            <Icon as={categoryVisual.icon} size={20} className="text-primary" />
          )}
        </View>

        <View className="min-w-0 flex-1">
          <Text className="text-start text-sm font-bold tracking-tight text-foreground" numberOfLines={1}>
            {complaint.title}
          </Text>
          <Text className="mt-0.5 text-start text-xs font-medium text-muted-foreground" numberOfLines={2}>
            #{complaint.complaintNumber} · {t('category', 'Category')}:{' '}
            <Text className="text-xs font-semibold text-foreground">{translateText(complaint.category)}</Text>
          </Text>
        </View>

        <Icon as={ChevronRight} size={16} className="mt-1 shrink-0 text-muted-foreground" />
      </View>

      {/* 2. Status (filled) vs priority (outline tag) */}
      <View className="mt-3 flex-row flex-wrap items-center gap-2">
        <StatusBadge label={statusDisplay.label} variant={statusVariant} size="sm" dot />
        <PriorityTag priority={complaint.priority} />
        {slaInfo ? (
          <View className="flex-row items-center gap-1 rounded-md bg-danger-soft px-2 py-0.5">
            <Icon as={AlertTriangle} size={12} className="text-danger" />
            <Text className="text-micro font-bold uppercase tracking-wider text-danger">{slaInfo.label}</Text>
          </View>
        ) : null}
      </View>

      {/* 3. Location & resident */}
      {locationStr || complaint.residentName ? (
        <View className="mt-3 gap-1">
          {locationStr ? (
            <View className="flex-row items-center gap-2">
              <Icon as={MapPin} size={12} className="shrink-0 text-muted-foreground" />
              <Text className="min-w-0 flex-1 text-start text-xs font-medium text-muted-foreground" numberOfLines={2}>
                {locationStr}
              </Text>
            </View>
          ) : null}
          {complaint.residentName ? (
            <Text className="text-start text-xs font-medium text-muted-foreground" numberOfLines={2}>
              {t('resident', 'Resident')}:{' '}
              <Text className="text-xs font-semibold text-foreground">{complaint.residentName}</Text>
            </Text>
          ) : null}
        </View>
      ) : null}

      <ComplaintProgressBar complaint={complaint} compact />

      {/* 4. Action needed notice */}
      {isPendingConfirmation ? (
        <View className="mt-3 flex-row items-center gap-3 rounded-2xl bg-warning-soft border border-warning/25 p-3">
          <Icon as={Sparkles} size={16} className="shrink-0 text-warning-ink" />
          <Text className="min-w-0 flex-1 text-start text-xs font-semibold text-foreground">
            {residentView
              ? t('work_done_confirm', 'Work finished. Tap to confirm it is fixed')
              : t('work_done_waiting_resident', 'Work submitted. Waiting for the resident to confirm')}
          </Text>
          {onConfirmPress ? (
            /* The one call to action on the card uses the brand pill, so a
               second solid amber never competes with it. */
            <Button
              variant="default"
              purpose="review"
              size="sm"
              onPress={(e: any) => {
                e?.stopPropagation?.();
                onConfirmPress();
              }}
            >
              {t('review_action', 'Review')}
            </Button>
          ) : null}
        </View>
      ) : null}

      {/* 5. Footer: assignee & actions */}
      <View className="mt-3 flex-row flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <View className="min-w-[7.5rem] flex-1 flex-row items-center gap-2">
          <Icon as={UserCheck} size={14} className="shrink-0 text-muted-foreground" />
          <Text className="min-w-0 flex-1 text-start text-xs font-medium text-muted-foreground" numberOfLines={2}>
            {t('assigned', 'Assigned')}:{' '}
            <Text className={cn('text-xs font-semibold', isUnassigned ? 'text-muted-foreground' : 'text-foreground')}>
              {complaint.assignedTechnicianName || complaint.vendor || t('unassigned', 'Unassigned')}
            </Text>
          </Text>
        </View>

        {actionButtons ? (
          <View className="flex-row flex-wrap items-center justify-end gap-2">{actionButtons}</View>
        ) : showAssignButton && onAssignPress ? (
          <Button
            variant={isUnassigned ? 'default' : 'outline'}
            size="sm"
            leftIcon={UserPlus}
            onPress={(e: any) => {
              e?.stopPropagation?.();
              onAssignPress();
            }}
          >
            {isUnassigned ? t('assign_staff', 'Assign Staff') : t('reassign', 'Reassign')}
          </Button>
        ) : isOpenState && onCancelPress ? (
          <Button
            variant="destructive-outline"
            size="sm"
            onPress={(e: any) => {
              e?.stopPropagation?.();
              onCancelPress();
            }}
          >
            {t('cancel', 'Cancel')}
          </Button>
        ) : (
          <Text className="text-2xs font-medium text-muted-foreground">{dateStr}</Text>
        )}
      </View>
    </PressableScale>
  );
};

export default ComplaintCard;
