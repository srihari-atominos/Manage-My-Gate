import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Activity, CheckCircle, Clock, XCircle } from 'lucide-react-native';
import { cn } from '../../lib/utils';

export type AgentState = 'idle' | 'running' | 'completed' | 'failed';

export interface AgenticStateTrackerProps {
  state: AgentState;
  agentName: string;
  lastActive?: string;
  logs?: string[];
  className?: string;
}

export const AgenticStateTracker = ({
  state,
  agentName,
  lastActive,
  logs = [],
  className,
}: AgenticStateTrackerProps) => {
  const getStateColor = () => {
    switch (state) {
      case 'running': return 'bg-info';
      case 'completed': return 'bg-success';
      case 'failed': return 'bg-danger';
      default: return 'bg-muted-foreground';
    }
  };

  const StateIcon = () => {
    switch (state) {
      case 'running': return <Icon as={Activity} size={20} className="text-info" />;
      case 'completed': return <Icon as={CheckCircle} size={20} className="text-success" />;
      case 'failed': return <Icon as={XCircle} size={20} className="text-danger" />;
      default: return <Icon as={Clock} size={20} className="text-muted-foreground" />;
    }
  };

  return (
    <View className={cn('rounded-2xl bg-card border border-border p-4 shadow-xs', className)}>
      <View className="flex-row items-center justify-between gap-3">
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted">
            <StateIcon />
          </View>
          <View className="min-w-0 flex-1">
            <Text numberOfLines={1} className="text-sm font-bold text-foreground">
              {agentName}
            </Text>
            {lastActive && (
              <Text numberOfLines={2} className="mt-0.5 text-xs font-medium text-muted-foreground">
                Last active: {lastActive}
              </Text>
            )}
          </View>
        </View>
        <View className="shrink-0 flex-row items-center gap-2 rounded-full bg-muted px-3 py-1">
          <View className={cn('h-2 w-2 rounded-full', getStateColor())} />
          <Text className="text-2xs font-semibold capitalize text-foreground">
            {state}
          </Text>
        </View>
      </View>

      {logs.length > 0 && (
        <View className="mt-3 gap-1 rounded-2xl bg-navy p-3">
          {logs.map((log, index) => (
            <Text key={index} className="font-mono text-2xs text-navy-foreground">
              &gt; {log}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
};
