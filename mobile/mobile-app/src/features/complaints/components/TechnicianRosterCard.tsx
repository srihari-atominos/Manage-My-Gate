import React from 'react';
import { View } from 'react-native';
import { ListCard } from '@/components/ui/ListCard';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { useTheme } from '@/lib/theme';
import { TechnicianStaff } from '../hooks/useComplaintDispatch';
import { Star, Phone, UserCheck } from 'lucide-react-native';

export interface TechnicianRosterCardProps {
  tech: TechnicianStaff;
  onCall?: (phone: string) => void;
  onAssign?: (tech: TechnicianStaff) => void;
  className?: string;
}

export const TechnicianRosterCard: React.FC<TechnicianRosterCardProps> = ({
  tech,
  onCall,
  onAssign,
  className = '',
}) => {
  const { colors } = useTheme();
  const isBusy = tech.status === 'Busy';
  const isOffDuty = tech.status === 'Off Duty';

  return (
    <ListCard
      title={tech.name}
      subtitle={`${tech.specialty} • ${tech.type}`}
      leftIcon="User"
      status={{
        label: isOffDuty ? 'OFF DUTY' : isBusy ? `${tech.activeJobsCount} ACTIVE` : 'AVAILABLE',
        variant: isOffDuty ? 'neutral' : isBusy ? 'warning' : 'success',
      }}
      className={className}
    >
      {/* Rating, call and assign actions */}
      <View className="mt-3 flex-row items-center justify-between gap-2 border-t border-border/60 pt-3">
        <View className="min-w-0 flex-1 flex-row items-center gap-1.5">
          <Icon as={Star} size={14} color={colors.warning} fill={colors.warning} />
          <Text className="text-xs font-semibold text-foreground" numberOfLines={1}>
            {tech.rating} ★ Rating
          </Text>
        </View>

        <View className="flex-row items-center gap-2">
          {onCall && tech.phone && (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={Phone}
              onPress={() => onCall(tech.phone)}
              accessibilityLabel={`Call ${tech.name}`}
            >
              Call
            </Button>
          )}

          {onAssign && !isOffDuty && (
            <Button
              variant="default"
              size="sm"
              leftIcon={UserCheck}
              onPress={() => onAssign(tech)}
              accessibilityLabel={`Assign ${tech.name}`}
            >
              Assign
            </Button>
          )}
        </View>
      </View>
    </ListCard>
  );
};

export default TechnicianRosterCard;
