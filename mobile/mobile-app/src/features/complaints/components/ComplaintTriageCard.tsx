import React from 'react';
import { View } from 'react-native';
import { ListCard } from '@/components/ui/ListCard';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import type { StatusVariant } from '@/components/ui/StatusBadge';
import { PriorityTag } from './PriorityTag';
import { getComplaintCategoryVisual } from './ComplaintTypeSheet';
import { TriageTicket } from '../hooks/useComplaintTriage';
import { MapPin, User, Clock, ShieldAlert, RefreshCw, UserCheck } from 'lucide-react-native';

interface ComplaintTriageCardProps {
  item: TriageTicket;
  onStatusClick: (item: TriageTicket) => void;
  onEscalateClick: (item: TriageTicket) => void;
  onAssignClick: (item: TriageTicket) => void;
}

const mapTriageStatusBadge = (status: string): { label: string; variant: StatusVariant } => {
  switch (status) {
    case 'Open':
    case 'Waiting For Assignment':
      return { label: 'UNASSIGNED', variant: 'danger' };
    case 'Assigned':
      return { label: 'ASSIGNED', variant: 'info' };
    case 'In Progress':
      return { label: 'IN PROGRESS', variant: 'warning' };
    case 'Work Completed':
    case 'Resolved':
    case 'Closed':
      return { label: 'RESOLVED', variant: 'success' };
    case 'Escalated':
      return { label: 'ESCALATED', variant: 'danger' };
    default:
      return { label: status.toUpperCase(), variant: 'neutral' };
  }
};

export const ComplaintTriageCard: React.FC<ComplaintTriageCardProps> = ({
  item,
  onStatusClick,
  onEscalateClick,
  onAssignClick,
}) => {
  const statusMeta = mapTriageStatusBadge(item.status);
  const categoryVisual = getComplaintCategoryVisual(item.category);
  const isUnassigned = item.status === 'Open' || item.status === 'Waiting For Assignment';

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
                Due: {new Date(item.slaDueDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
          )}
        </View>

        {/* Location & requester */}
        <View className="gap-2 rounded-xl bg-muted p-3">
          <View className="flex-row items-center gap-1.5">
            <Icon as={MapPin} size={14} className="shrink-0 text-muted-foreground" />
            <Text className="min-w-0 flex-1 text-xs font-semibold text-foreground" numberOfLines={1}>
              {item.location?.flat || 'Unit'}
              {item.location?.building ? ` • ${item.location.building}` : ''}
            </Text>
          </View>
          <View className="flex-row items-center justify-between gap-2">
            <View className="min-w-0 flex-1 flex-row items-center gap-1.5">
              <Icon as={User} size={14} className="shrink-0 text-muted-foreground" />
              <Text className="min-w-0 flex-1 text-2xs font-medium text-muted-foreground" numberOfLines={1}>
                {item.residentName || 'Resident'}
              </Text>
            </View>
            <View className="min-w-0 shrink flex-row items-center gap-1.5">
              <Icon
                as={UserCheck}
                size={14}
                className={item.assignedTechnicianName ? 'shrink-0 text-success' : 'shrink-0 text-warning'}
              />
              <Text className="shrink text-2xs font-semibold text-foreground" numberOfLines={1}>
                {item.assignedTechnicianName || 'Unassigned'}
              </Text>
            </View>
          </View>
        </View>

        {/* Manager triage actions */}
        <View className="flex-row gap-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={RefreshCw}
            onPress={() => onStatusClick(item)}
            className="flex-1 px-2"
            accessibilityLabel="Update Status"
          >
            Status
          </Button>

          <Button
            variant="destructive-outline"
            size="sm"
            leftIcon={ShieldAlert}
            onPress={() => onEscalateClick(item)}
            className="flex-1 px-2"
            accessibilityLabel="Escalate Ticket"
          >
            Escalate
          </Button>

          {isUnassigned ? (
            <Button
              variant="default"
              size="sm"
              leftIcon={UserCheck}
              onPress={() => onAssignClick(item)}
              className="flex-1 px-2"
              accessibilityLabel="Assign Staff"
            >
              Assign
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={UserCheck}
              onPress={() => onAssignClick(item)}
              className="flex-1 px-2"
              accessibilityLabel="Reassign Staff"
            >
              Reassign
            </Button>
          )}
        </View>
      </View>
    </ListCard>
  );
};

export default ComplaintTriageCard;
