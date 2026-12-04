import React from 'react';
import { View } from 'react-native';
import { Text } from '../ui/text';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react-native';
import { cn } from '../../lib/utils';

export interface MetricCardProps {
  title: string;
  value: number | string; // Strict raw data constraint
  trend?: number; // percentage change
  trendDirection?: 'up' | 'down' | 'neutral';
  className?: string;
}

export const MetricCard = ({
  title,
  value,
  trend,
  trendDirection,
  className,
}: MetricCardProps) => {
  
  // Auto-determine direction if not provided
  const direction = trendDirection || 
    (trend !== undefined 
      ? (trend > 0 ? 'up' : trend < 0 ? 'down' : 'neutral') 
      : 'neutral');

  const getTrendColor = () => {
    switch (direction) {
      case 'up': return 'text-success';
      case 'down': return 'text-danger';
      case 'neutral': return 'text-muted-foreground';
    }
  };

  const getTrendIcon = () => {
    switch (direction) {
      case 'up': return <TrendingUp size={16} className="text-success" />;
      case 'down': return <TrendingDown size={16} className="text-danger" />;
      case 'neutral': return <Minus size={16} className="text-muted-foreground" />;
    }
  };

  return (
    <View className={cn('rounded-2xl border border-border/60 bg-card p-4 shadow-xs', className)}>
      <Text numberOfLines={1} className="mb-2 text-micro font-bold uppercase tracking-widest text-muted-foreground">
        {title}
      </Text>

      <View className="flex-row items-end justify-between gap-2">
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          className="min-w-0 flex-1 text-3xl font-extrabold tracking-tight text-foreground"
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {value}
        </Text>

        {trend !== undefined && (
          <View className="mb-1 shrink-0 flex-row items-center gap-1">
            {getTrendIcon()}
            <Text className={cn('text-xs font-bold', getTrendColor())}>
              {Math.abs(trend)}%
            </Text>
          </View>
        )}
      </View>
    </View>
  );
};
