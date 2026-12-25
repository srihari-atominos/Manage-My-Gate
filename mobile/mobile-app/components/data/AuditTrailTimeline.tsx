import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { CheckCircle2, Clock, AlertCircle } from 'lucide-react-native';
import { cn } from '../../lib/utils';

export interface AuditEvent {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  status: 'success' | 'pending' | 'error';
  actor?: string;
}

export interface AuditTrailTimelineProps {
  events: AuditEvent[];
  className?: string;
}

export const AuditTrailTimeline = ({
  events,
  className,
}: AuditTrailTimelineProps) => {
  const getStatusIcon = (status: AuditEvent['status']) => {
    switch (status) {
      case 'success':
        return <Icon as={CheckCircle2} size={16} className="text-success" />;
      case 'pending':
        return <Icon as={Clock} size={16} className="text-warning" />;
      case 'error':
        return <Icon as={AlertCircle} size={16} className="text-danger" />;
    }
  };

  const getStatusWell = (status: AuditEvent['status']) => {
    switch (status) {
      case 'success':
        return 'bg-success-soft';
      case 'pending':
        return 'bg-warning-soft';
      case 'error':
        return 'bg-danger-soft';
    }
  };

  return (
    <View className={cn('ps-1', className)}>
      {events.map((event, index) => {
        const isLast = index === events.length - 1;

        return (
          <View key={event.id} className="flex-row gap-3">
            {/* Timeline Line & Icon */}
            <View className="items-center">
              <View className={cn('z-10 h-7 w-7 items-center justify-center rounded-full', getStatusWell(event.status))}>
                {getStatusIcon(event.status)}
              </View>
              {!isLast && (
                <View className="my-1 w-px flex-1 bg-border" />
              )}
            </View>

            {/* Content */}
            <View className={cn('min-w-0 flex-1 pb-6', isLast && 'pb-0')}>
              <Text className="text-sm font-semibold text-foreground">
                {event.title}
              </Text>
              <Text className="mt-0.5 text-xs font-medium text-muted-foreground">
                {event.description}
              </Text>
              <View className="mt-2 flex-row items-center justify-between gap-2">
                <Text className="text-2xs font-medium text-muted-foreground">
                  {event.timestamp}
                </Text>
                {event.actor && (
                  <Text numberOfLines={2} className="min-w-0 shrink text-2xs font-medium text-muted-foreground">
                    By {event.actor}
                  </Text>
                )}
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
};
