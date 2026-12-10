import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { UserCheck } from 'lucide-react-native';
import { StaffInsideNow } from '../services/staffService';
import { StaffAvatar } from './StaffAvatar';

interface StaffInsideNowCardProps {
  staff: StaffInsideNow[];
}

function formatTime(iso?: string): string {
  if (!iso) return '--:--';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '--:--' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export const StaffInsideNowCard: React.FC<StaffInsideNowCardProps> = ({ staff }) => {
  if (staff.length === 0) return null;

  return (
    <View className="mb-4 rounded-3xl bg-card border border-border/60 p-4 shadow-sm">
      <View className="mb-1 flex-row items-center gap-2">
        <View className="h-8 w-8 items-center justify-center rounded-full bg-success-soft">
          <Icon as={UserCheck} size={16} className="text-success" />
        </View>
        <Text accessibilityRole="header" className="min-w-0 flex-1 text-lg font-bold tracking-tight text-foreground">
          Inside Community Now ({staff.length})
        </Text>
      </View>
      {staff.map((s, index) => (
        <View
          key={s.sessionId}
          className={`flex-row items-center justify-between gap-3 py-3 ${
            index < staff.length - 1 ? 'border-b border-border/60' : ''
          }`}
        >
          <View className="shrink-0">
            <StaffAvatar name={s.name} photoUrl={s.photoUrl} size={40} />
          </View>
          <View className="min-w-0 flex-1">
            <Text className="text-sm font-bold text-foreground" numberOfLines={1}>{s.name}</Text>
            <Text className="mt-0.5 text-2xs font-medium text-muted-foreground" numberOfLines={1}>
              {[s.designation || s.department, s.unitNumbers.join(', ')].filter(Boolean).join(' · ')}
            </Text>
          </View>
          <View className="shrink-0 items-end">
            <StatusBadge label="On-Site" variant="success" size="sm" className="self-end" />
            <Text className="mt-1 text-2xs font-medium text-muted-foreground">
              Since {formatTime(s.checkInTime)}
              {s.checkInGate ? ` · ${s.checkInGate}` : ''}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
};

export default StaffInsideNowCard;
