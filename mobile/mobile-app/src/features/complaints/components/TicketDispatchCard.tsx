import React from 'react';
import { View } from 'react-native';
import { ListCard } from '@/components/ui/ListCard';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { PriorityTag } from './PriorityTag';
import { getComplaintCategoryVisual } from './ComplaintTypeSheet';
import { TriageTicket } from '../hooks/useComplaintTriage';
import { MapPin, User, Clock, Wrench, UserCheck, Radio } from 'lucide-react-native';

interface TicketDispatchCardProps {
  item: TriageTicket;
  onAssignPress: (item: TriageTicket) => void;
  onBroadcastPress?: (item: TriageTicket) => void;
}

export const TicketDispatchCard: React.FC<TicketDispatchCardProps> = ({
  item,
  onAssignPress,
  onBroadcastPress,
}) => {
  const categoryVisual = getComplaintCategoryVisual(item.category);

  return (
    <ListCard
      title={item.title}
      subtitle={`${item.complaintNumber} • ${item.category}`}
      leftIcon={categoryVisual.icon}
      leftIconColor={categoryVisual.color}
      leftIconBgColor={categoryVisual.tint}
      status={{ label: 'NEEDS DISPATCH', variant: 'danger' }}
    >
      <View className="mt-3 gap-3">
        {/* Priority tag & SLA */}
        <View className="flex-row items-center justify-between gap-2">
          <PriorityTag priority={item.priority} />
          {item.slaDueDate && (
            <View className="flex-row items-center gap-1">
              <Icon as={Clock} size={12} className="text-muted-foreground" />
              <Text className="text-2xs font-medium text-muted-foreground">
                Target SLA: {new Date(item.slaDueDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
          )}
        </View>

        {/* Location & specialty match */}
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
              <Icon as={Wrench} size={12} className="shrink-0 text-primary" />
              <Text className="shrink text-2xs font-bold text-primary-ink" numberOfLines={1}>
                Needs {item.category || 'Specialist'}
              </Text>
            </View>
          </View>
        </View>

        {/* Dispatch actions */}
        <View className="flex-row gap-2">
          {onBroadcastPress && (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={Radio}
              onPress={() => onBroadcastPress(item)}
              accessibilityLabel="Broadcast to Team"
            >
              Broadcast
            </Button>
          )}

          <Button
            variant="default"
            size="sm"
            leftIcon={UserCheck}
            onPress={() => onAssignPress(item)}
            className="flex-1"
            accessibilityLabel="Assign Technician"
          >
            Assign Staff
          </Button>
        </View>
      </View>
    </ListCard>
  );
};

export default TicketDispatchCard;
