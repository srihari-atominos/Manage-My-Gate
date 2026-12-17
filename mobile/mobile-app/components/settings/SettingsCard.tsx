import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { useTheme } from '@/lib/theme/useTheme';
import { elevation } from '@/lib/theme/tokens';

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
  const { colors } = useTheme();
  return (
    <View className={cn('mx-4 mt-5', containerClassName)}>
      {title ? (
        <Text accessibilityRole="header" className="mb-1.5 px-2 text-micro font-bold uppercase tracking-widest text-muted-foreground">
          {title}
        </Text>
      ) : null}
      <View className="rounded-3xl" style={[elevation.raised as any, { backgroundColor: colors.card }]}>
        <View
          className={cn(
            'overflow-hidden rounded-3xl bg-card border border-border/40',
            className
          )}
        >
          {children}
        </View>
      </View>
    </View>
  );
};

export default SettingsCard;
