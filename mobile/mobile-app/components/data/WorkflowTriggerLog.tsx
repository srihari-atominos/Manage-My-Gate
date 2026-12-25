import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View, ScrollView } from 'react-native';
import { Text } from '@/components/ui/text';
import { Zap, ArrowRight } from 'lucide-react-native';
import { cn } from '../../lib/utils';

export interface WorkflowTriggerEvent {
  id: string;
  timestamp: string;
  triggerSource: string;
  targetNode: string;
  payloadSize: number;
  status: 'success' | 'dropped' | 'pending';
}

export interface WorkflowTriggerLogProps {
  events: WorkflowTriggerEvent[];
  className?: string;
}

export const WorkflowTriggerLog = ({ events, className }: WorkflowTriggerLogProps) => {
  return (
    <View className={cn('overflow-hidden rounded-3xl bg-card border border-border shadow-sm', className)}>
      <View className="flex-row items-center gap-3 px-4 pb-2 pt-4">
        <View className="h-10 w-10 items-center justify-center rounded-full bg-primary/10">
          <Icon as={Zap} size={20} className="text-primary" />
        </View>
        <Text className="text-lg font-bold tracking-tight text-foreground">
          Trigger Logs
        </Text>
      </View>

      <ScrollView className="max-h-64">
        {events.map((event, index) => (
          <View
            key={event.id}
            className={cn(
              'flex-row items-center gap-3 px-4 py-3',
              index !== events.length - 1 && 'border-b border-border'
            )}
          >
            <View className="min-w-0 flex-1">
              <View className="mb-1 flex-row items-center gap-2">
                <Text numberOfLines={1} className="shrink text-xs font-bold text-foreground">
                  {event.triggerSource}
                </Text>
                <Icon as={ArrowRight} size={12} className="shrink-0 text-muted-foreground" />
                <Text numberOfLines={1} className="shrink text-xs font-bold text-foreground">
                  {event.targetNode}
                </Text>
              </View>
              <Text className="text-2xs font-medium text-muted-foreground">
                {event.timestamp} • {event.payloadSize} bytes
              </Text>
            </View>
            <View className={cn(
              'shrink-0 rounded-full px-2 py-0.5',
              event.status === 'success' ? 'bg-success-soft' :
              event.status === 'dropped' ? 'bg-danger-soft' :
              'bg-warning-soft'
            )}>
              <Text className={cn(
                'text-micro font-bold uppercase tracking-widest',
                event.status === 'success' ? 'text-success' :
                event.status === 'dropped' ? 'text-danger' :
                'text-warning'
              )}>
                {event.status}
              </Text>
            </View>
          </View>
        ))}

        {events.length === 0 && (
          <View className="items-center p-6">
            <Text className="text-sm font-medium text-muted-foreground">No triggers recorded yet.</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
};
