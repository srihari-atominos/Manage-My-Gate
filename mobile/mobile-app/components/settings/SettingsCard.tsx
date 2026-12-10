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
    <View className={cn('mx-4 mt-6', containerClassName)}>
      {title ? (
        <Text accessibilityRole="header" className="mb-2 px-1 text-micro font-bold uppercase tracking-widest text-muted-foreground">
          {title}
        </Text>
      ) : null}
      <View
        className={cn(
          'overflow-hidden rounded-3xl bg-card border border-border/60 shadow-sm',
          className
        )}
      >
        {children}
      </View>
    </View>
  );
};

export default SettingsCard;
