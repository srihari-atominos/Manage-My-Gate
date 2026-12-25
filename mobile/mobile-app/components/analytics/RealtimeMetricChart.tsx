import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Activity } from 'lucide-react-native';
import { cn } from '../../lib/utils';

export interface DataPoint {
  time: string;
  value: number;
}

export interface RealtimeMetricChartProps {
  title: string;
  subtitle?: string;
  data: DataPoint[];
  currentValOverride?: any;
  className?: string;
}

export const RealtimeMetricChart = ({
  title,
  data,
  className,
}: RealtimeMetricChartProps) => {
  // Finds max to scale the mock bars
  const maxVal = Math.max(...data.map(d => d.value), 1);
  const currentVal = data.length > 0 ? data[data.length - 1].value : 0;

  return (
    <View className={cn('rounded-3xl bg-card border border-border p-4 shadow-sm', className)}>
      <View className="mb-2 flex-row items-center justify-between gap-2">
        <Text skipTranslate numberOfLines={1} className="min-w-0 flex-1 text-lg font-bold tracking-tight text-foreground">
          {title}
        </Text>
        <View className="h-10 w-10 items-center justify-center rounded-full bg-primary/10">
          <Icon as={Activity} size={20} className="text-primary" />
        </View>
      </View>
      
      <View className="mb-6 flex-row items-end">
        <Text
          skipTranslate
          className="text-2xl font-extrabold tracking-tight text-foreground"
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {currentVal}
        </Text>
      </View>
      
      <View className="h-32 flex-row items-end justify-between border-b border-border pb-2">
        {data.map((point, index) => {
          const heightPercent = (point.value / maxVal) * 100;
          return (
            <View key={index} className="items-center flex-1">
              <View 
                className="mx-0.5 w-full rounded-t-md bg-primary"
                style={{ height: `${heightPercent}%` }} 
              />
              <Text skipTranslate className="mt-2 text-micro font-semibold text-muted-foreground" numberOfLines={2}>
                {point.time}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
};
