import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

export interface SettingsCardProps {
  children: React.ReactNode;
  title?: string;
  className?: string;
  containerClassName?: string;
}

export const SettingsCard: React.FC<SettingsCardProps> = ({
  children,
  title,
  className,
  containerClassName,
}) => {
  return (
    <View className={cn('mx-4 mt-5', containerClassName)}>
      {title ? (
        <Text accessibilityRole="header" className="mb-1.5 px-2 text-micro font-bold uppercase tracking-widest text-muted-foreground">
          {title}
        </Text>
      ) : null}
      {/* A bounded group, not a raised card: on a plain canvas the hairline
          does the grouping, and the rows inside keep their own dividers. */}
      <View
        className={cn(
          'overflow-hidden rounded-3xl border border-border bg-card',
          className
        )}
      >
        {children}
      </View>
    </View>
  );
};

export default SettingsCard;
