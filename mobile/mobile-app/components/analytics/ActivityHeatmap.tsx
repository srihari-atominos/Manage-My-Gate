import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '../../lib/utils';

export interface HeatmapData {
  day: string;
  hour: number;
  intensity: number; // 0 to 1
}

export interface ActivityHeatmapProps {
  data: HeatmapData[];
  title: string;
  className?: string;
}

export const ActivityHeatmap = ({
  data,
  title,
  className,
}: ActivityHeatmapProps) => {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const hours = [0, 4, 8, 12, 16, 20]; // Simplified axis

  const getColor = (intensity: number) => {
    // Sequential scale in the brand hue: lighter is quieter, solid is busiest.
    if (intensity === 0) return 'bg-muted';
    if (intensity < 0.25) return 'bg-primary/20';
    if (intensity < 0.5) return 'bg-primary/45';
    if (intensity < 0.75) return 'bg-primary/70';
    return 'bg-primary';
  };

  return (
    <View className={cn('rounded-2xl border border-border/60 bg-card p-4 shadow-xs', className)}>
      <Text skipTranslate className="mb-4 text-micro font-bold uppercase tracking-widest text-muted-foreground">
        {title}
      </Text>
      
      <View className="flex-row">
        {/* Y Axis */}
        <View className="me-2 justify-between py-1">
          {days.map(day => (
            <Text key={day} skipTranslate className="h-4 text-micro font-semibold text-muted-foreground">{day}</Text>
          ))}
        </View>
        
        {/* Grid */}
        <View className="flex-1">
          {days.map((day, dIdx) => (
            <View key={day} className="mb-1 h-4 flex-row gap-0.5">
              {Array.from({ length: 24 }).map((_, hIdx) => {
                const cellData = data.find(d => d.day === day && d.hour === hIdx);
                const intensity = cellData ? cellData.intensity : 0;
                return (
                  <View 
                    key={`${dIdx}-${hIdx}`}
                    className={cn('flex-1 rounded-sm', getColor(intensity))}
                  />
                );
              })}
            </View>
          ))}
          
          {/* X Axis labels */}
          <View className="flex-row justify-between mt-1">
            {hours.map(hour => (
              <Text key={hour} skipTranslate className="text-micro font-semibold text-muted-foreground">{hour}</Text>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
};
