import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useTheme } from '@/lib/theme/useTheme';
import { elevation } from '@/lib/theme/tokens';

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
  const { colors } = useTheme();
  return (
    <View
      style={[elevation.raised as any, { backgroundColor: colors.card }]}
      className={cn(
        'mx-4 mt-2.5 flex-row items-center justify-between gap-3 rounded-3xl border border-border bg-card px-3.5 py-3',
        className
      )}
    >
      <View className="flex-1 min-w-0">
        <Text className="text-sm font-bold text-foreground" numberOfLines={1}>
          {label}
        </Text>
        {subLabel ? (
          <Text className="mt-0.5 text-2xs font-medium text-muted-foreground" numberOfLines={2}>
            {subLabel}
          </Text>
        ) : null}
      </View>

      {buttonLabel && onPress ? (
        <Button size="sm" purpose="switch" onPress={onPress} className="shrink-0" accessibilityLabel={buttonLabel}>
          {buttonLabel}
        </Button>
      ) : null}
    </View>
  );
};

export default SettingsCtaRow;
