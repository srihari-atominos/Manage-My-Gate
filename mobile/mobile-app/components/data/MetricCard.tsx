import { Icon } from '@/components/ui/icon';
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

  const getTrendWell = () => {
    switch (direction) {
      case 'up': return 'bg-success-soft';
      case 'down': return 'bg-danger-soft';
      case 'neutral': return 'bg-muted';
    }
  };

  const getTrendIcon = () => {
    switch (direction) {
      case 'up': return <Icon as={TrendingUp} size={20} className="text-success" />;
      case 'down': return <Icon as={TrendingDown} size={20} className="text-danger" />;
      case 'neutral': return <Icon as={Minus} size={20} className="text-muted-foreground" />;
    }
  };

  return (
    <View className={cn('rounded-2xl bg-card border border-border p-4 shadow-xs', className)}>
      <View className="mb-2 flex-row items-center justify-between gap-2">
        <View className={cn('h-10 w-10 items-center justify-center rounded-full', getTrendWell())}>
          {getTrendIcon()}
        </View>
        {trend !== undefined && (
          <Text className={cn('text-xs font-bold', getTrendColor())}>
            {Math.abs(trend)}%
          </Text>
        )}
      </View>

      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        className="text-2xl font-extrabold tracking-tight text-foreground"
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {value}
      </Text>
      <Text numberOfLines={2} className="mt-0.5 text-xs font-medium text-muted-foreground">
        {title}
      </Text>
    </View>
  );
};
