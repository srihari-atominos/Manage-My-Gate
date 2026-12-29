import React from 'react';
import { View, Pressable } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';
import { useResidentLook } from '@/src/features/persona/residentLook';

export interface SettingsRowProps {
  icon?: any;
  iconColor?: string;
  iconBgColor?: string;
  title: string;
  subtitle?: string;
  badge?: string;
  rightElement?: React.ReactNode;
  showChevron?: boolean;
  onPress?: () => void;
  isDestructive?: boolean;
  isLast?: boolean;
  disabled?: boolean;
  className?: string;
}

export const SettingsRow: React.FC<SettingsRowProps> = ({
  icon,
  iconColor,
  iconBgColor,
  title,
  subtitle,
  badge,
  rightElement,
  showChevron = true,
  onPress,
  isDestructive = false,
  isLast = false,
  disabled = false,
  className,
}) => {
  const residentLook = useResidentLook();
  return (
    <>
      <Pressable
        onPress={onPress}
        disabled={disabled || !onPress}
        className={cn(
          'min-h-[3.25rem] flex-row items-center px-4 py-2.5',
          isDestructive ? 'active:bg-danger-soft' : 'active:bg-muted',
          disabled && 'opacity-60',
          className
        )}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={`${title}${subtitle ? `, ${subtitle}` : ''}`}
      >
        {icon ? (
          <View
            style={iconBgColor ? { backgroundColor: iconBgColor } : undefined}
            className={cn(
              'me-3 h-9 w-9 shrink-0 items-center justify-center rounded-xl',
              !iconBgColor && (isDestructive ? 'bg-danger-soft' : residentLook ? 'bg-info-soft' : 'bg-primary/10')
            )}
          >
            <Icon
              as={icon}
              size={17}
              color={iconColor}
              className={cn(!iconColor && (isDestructive ? 'text-danger' : residentLook ? 'text-info' : 'text-primary'))}
            />
          </View>
        ) : null}

        <View className="flex-1 min-w-0 justify-center">
          <View className="flex-row items-center gap-2">
            <Text
              className={cn(
                'shrink text-sm font-bold',
                isDestructive ? 'text-danger' : 'text-foreground'
              )}
              numberOfLines={1}
            >
              {title}
            </Text>
            {badge ? (
              <View className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5">
                <Text className="text-micro font-bold text-primary-ink">{badge}</Text>
              </View>
            ) : null}
          </View>
          {subtitle ? (
            <Text className="mt-0.5 text-2xs font-medium text-muted-foreground" numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        {rightElement ? (
          <View className="ms-2 shrink-0">{rightElement}</View>
        ) : showChevron && onPress ? (
          <View className="ms-2 h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted">
            <Icon as={ChevronRight} size={14} className="text-muted-foreground" />
          </View>
        ) : null}
      </Pressable>

      {/* One inset for every divider. Keying it to the icon made the rule
          jump left and right down a group whose rows don't all carry one. */}
      {!isLast && <View className="mx-4 h-px bg-border" />}
    </>
  );
};

export default SettingsRow;
