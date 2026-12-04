import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '../../lib/utils';

export interface FunnelStep {
  label: string;
  value: number;
}

export interface ConversionFunnelViewProps {
  title: string;
  steps: FunnelStep[];
  className?: string;
}

export const ConversionFunnelView = ({
  title,
  steps,
  className,
}: ConversionFunnelViewProps) => {
  const maxVal = steps.length > 0 ? Math.max(...steps.map(s => s.value)) : 1;

  return (
    <View className={cn('rounded-2xl border border-border/60 bg-card p-4 shadow-xs', className)}>
      <Text skipTranslate className="mb-4 text-micro font-bold uppercase tracking-widest text-muted-foreground">
        {title}
      </Text>
      
      <View className="items-center">
        {steps.map((step, index) => {
          const widthPercent = Math.max((step.value / maxVal) * 100, 10);
          return (
            <View key={index} className="mb-2 w-full items-center">
              <View 
                className="h-9 flex-row items-center justify-between gap-2 rounded-lg bg-primary px-3"
                style={{ width: `${widthPercent}%` }}
              >
                {widthPercent > 30 && (
                  <Text skipTranslate numberOfLines={1} className="min-w-0 flex-1 text-xs font-semibold text-primary-foreground">
                    {step.label}
                  </Text>
                )}
                <Text skipTranslate className="text-xs font-bold text-primary-foreground">
                  {step.value}
                </Text>
              </View>
              {widthPercent <= 30 && (
                <Text skipTranslate className="mt-1 text-2xs font-medium text-muted-foreground">
                  {step.label}
                </Text>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
};
