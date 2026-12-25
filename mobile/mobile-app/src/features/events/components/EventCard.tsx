import { Icon } from '@/components/ui/icon';
import React from 'react';
import { Pressable, View } from 'react-native';
import { CalendarDays, MapPin, Users } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { CommunityEvent } from '../services/eventService';

export const formatEventWhen = (startIso: string, endIso: string): string => {
  const s = new Date(startIso);
  const e = new Date(endIso);
  if (isNaN(s.getTime())) return '';
  const day = s.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
  const t = (d: Date) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return `${day}, ${t(s)}${isNaN(e.getTime()) ? '' : ` – ${t(e)}`}`;
};

const responseLabel = (r: CommunityEvent['myResponse']) =>
  r === 'GOING' ? 'You are going' : r === 'MAYBE' ? 'Maybe' : r === 'NOT_GOING' ? 'Not going' : null;

export const EventCard: React.FC<{ event: CommunityEvent; onPress: () => void }> = ({ event, onPress }) => {
  const mine = responseLabel(event.myResponse);
  const full = event.seatsLeft !== null && event.seatsLeft <= 0;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${event.title}, ${formatEventWhen(event.startDateTime, event.endDateTime)}`}
      className="bg-card border border-border rounded-2xl p-3.5 mb-2.5 gap-1.5 active:opacity-75"
    >
      <View className="flex-row items-start justify-between gap-2">
        <Text className="flex-1 text-sm font-bold text-foreground" numberOfLines={2}>
          {event.title}
        </Text>
        {event.status === 'CANCELLED' ? (
          <StatusBadge label="Cancelled" variant="danger" size="sm" />
        ) : mine ? (
          <StatusBadge label={mine} variant={event.myResponse === 'GOING' ? 'success' : 'neutral'} size="sm" />
        ) : full ? (
          <StatusBadge label="Full" variant="warning" size="sm" />
        ) : null}
      </View>
      <View className="flex-row items-center gap-1.5">
        <Icon as={CalendarDays} size={13} className="text-muted-foreground" />
        <Text variant="muted" className="text-xs">
          {formatEventWhen(event.startDateTime, event.endDateTime)}
        </Text>
      </View>
      {event.location ? (
        <View className="flex-row items-center gap-1.5">
          <Icon as={MapPin} size={13} className="text-muted-foreground" />
          <Text variant="muted" className="text-xs flex-1" numberOfLines={1}>
            {event.location}
          </Text>
        </View>
      ) : null}
      <View className="flex-row items-center gap-1.5">
        <Icon as={Users} size={13} className="text-muted-foreground" />
        <Text variant="muted" className="text-xs">
          {event.seatsTaken} going{event.seatsLeft !== null ? ` · ${event.seatsLeft} seat${event.seatsLeft === 1 ? '' : 's'} left` : ''}
        </Text>
      </View>
    </Pressable>
  );
};

export default EventCard;
