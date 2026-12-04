import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface SettingsCtaRowProps {
  label: string;
  subLabel?: string;
  buttonLabel?: string;
  onPress?: () => void;
  className?: string;
}

export const SettingsCtaRow: React.FC<SettingsCtaRowProps> = ({
  label,
  subLabel,
  buttonLabel,
  onPress,
  className,
}) => {
  return (
    <View
      className={cn(
        'mx-4 mt-3 flex-row items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-xs',
        className
      )}
    >
      <View className="flex-1 min-w-0">
        <Text className="text-sm font-semibold text-foreground" numberOfLines={1}>
          {label}
        </Text>
        {subLabel ? (
          <Text className="mt-0.5 text-2xs font-medium text-muted-foreground" numberOfLines={1}>
            {subLabel}
          </Text>
        ) : null}
      </View>

      {buttonLabel && onPress ? (
        <Button size="sm" onPress={onPress} className="shrink-0" accessibilityLabel={buttonLabel}>
          {buttonLabel}
        </Button>
      ) : null}
    </View>
  );
};

export default SettingsCtaRow;
