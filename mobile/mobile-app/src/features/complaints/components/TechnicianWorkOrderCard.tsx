import React from 'react';
import { View } from 'react-native';
import { ListCard } from '@/components/ui/ListCard';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import type { StatusVariant } from '@/components/ui/StatusBadge';
import { PriorityTag } from './PriorityTag';
import { getComplaintCategoryVisual } from './ComplaintTypeSheet';
import { MapPin, Clock, Play, Pause, CheckCircle2, Phone } from 'lucide-react-native';
import { WorkOrderItem } from '../hooks/useTechnicianWorkbench';

export interface TechnicianWorkOrderCardProps {
  item: WorkOrderItem;
  onAccept?: (id: string) => void;
  onStart?: (id: string) => void;
  onPause?: (id: string) => void;
  onResume?: (id: string) => void;
  onComplete?: (id: string) => void;
}

const mapWorkOrderStatus = (status: string): { label: string; variant: StatusVariant } => {
  switch (status) {
    case 'In Progress':
      return { label: 'IN PROGRESS', variant: 'warning' };
    case 'Work Completed':
    case 'Completed':
      return { label: 'WORK COMPLETED', variant: 'success' };
    case 'On Hold':
      return { label: 'ON HOLD', variant: 'neutral' };
    case 'Assigned':
    case 'Accepted':
    default:
      return { label: 'ASSIGNED', variant: 'info' };
  }
};

export const TechnicianWorkOrderCard: React.FC<TechnicianWorkOrderCardProps> = ({
  item,
  onAccept,
  onStart,
  onPause,
  onResume,
  onComplete,
}) => {
  const statusMeta = mapWorkOrderStatus(item.status);
  const categoryVisual = getComplaintCategoryVisual(item.category);

  const isAssigned = item.status === 'Assigned';
  const isInProgress = item.status === 'In Progress';
  const isOnHold = item.status === 'On Hold';
  const isCompleted = item.status === 'Work Completed' || item.status === 'Completed';

  return (
    <ListCard
      title={item.title}
      subtitle={`${item.complaintNumber} • ${item.category}`}
      leftIcon={categoryVisual.icon}
      leftIconColor={categoryVisual.color}
      leftIconBgColor={categoryVisual.tint}
      status={{ label: statusMeta.label, variant: statusMeta.variant }}
    >
      <View className="mt-3 gap-3">
        {/* Priority tag & SLA */}
        <View className="flex-row items-center justify-between gap-2">
          <PriorityTag priority={item.priority} />
          {item.slaDueDate && (
            <View className="flex-row items-center gap-1">
              <Icon as={Clock} size={12} className="text-muted-foreground" />
              <Text className="text-2xs font-medium text-muted-foreground">
                SLA Due: {new Date(item.slaDueDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
          )}
        </View>

        {/* Location & resident */}
        <View className="gap-2 rounded-xl bg-muted p-3">
          <View className="flex-row items-start gap-1.5">
            <Icon as={MapPin} size={14} className="mt-0.5 shrink-0 text-muted-foreground" />
            <Text className="min-w-0 flex-1 text-xs font-semibold text-foreground">
              {item.location?.flat || 'Unit Location'}
              {item.location?.building ? ` • ${item.location.building}` : ''}
              {item.location?.exactLocation ? ` (${item.location.exactLocation})` : ''}
            </Text>
          </View>
          {item.residentName && (
            <View className="flex-row items-center justify-between gap-2">
              <Text className="min-w-0 flex-1 text-2xs font-medium text-muted-foreground" numberOfLines={1}>
                Resident: {item.residentName}
              </Text>
              {item.residentMobile && (
                <View className="shrink-0 flex-row items-center gap-1">
                  <Icon as={Phone} size={12} className="text-muted-foreground" />
                  <Text className="text-2xs font-semibold text-primary-ink">{item.residentMobile}</Text>
                </View>
              )}
            </View>
          )}
        </View>

        {/* Technician actions */}
        {!isCompleted && (
          <View className="flex-row gap-2">
            {isAssigned && onAccept && (
              <Button
                variant="default"
                size="sm"
                leftIcon={Play}
                onPress={() => onAccept(item._id)}
                className="flex-1"
                accessibilityLabel="Accept Work Order"
              >
                {'Accept & Start'}
              </Button>
            )}

            {isInProgress && (
              <>
                {onPause && (
                  <Button
                    variant="warning"
                    size="sm"
                    leftIcon={Pause}
                    onPress={() => onPause(item._id)}
                    className="flex-1 px-2"
                    accessibilityLabel="Pause Job"
                  >
                    Pause Job
                  </Button>
                )}
                {onComplete && (
                  <Button
                    variant="default"
                    size="sm"
                    leftIcon={CheckCircle2}
                    onPress={() => onComplete(item._id)}
                    className="flex-1 px-2"
                    accessibilityLabel="Complete Job"
                  >
                    {'Complete & Proof'}
                  </Button>
                )}
              </>
            )}

            {isOnHold && onResume && (
              <Button
                variant="default"
                size="sm"
                leftIcon={Play}
                onPress={() => onResume(item._id)}
                className="flex-1"
                accessibilityLabel="Resume Job"
              >
                Resume Job
              </Button>
            )}
          </View>
        )}

        {isCompleted && (
          <View className="flex-row items-center gap-2.5 rounded-xl bg-success-soft p-3">
            <Icon as={CheckCircle2} size={16} className="shrink-0 text-success" />
            <Text className="min-w-0 flex-1 text-xs font-semibold text-foreground">
              Resolution Submitted • Waiting Resident Sign-Off
            </Text>
          </View>
        )}
      </View>
    </ListCard>
  );
};

export default TechnicianWorkOrderCard;
