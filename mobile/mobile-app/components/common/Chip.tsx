import { Icon as ThemedIcon } from '@/components/ui/icon';
import React from 'react';
import { Pressable, PressableProps } from 'react-native';
import { Text } from '../ui/text';
import { LucideIcon, X } from 'lucide-react-native';
import { cn } from '../../lib/utils';
import { useTranslation } from '../../src/utils/i18n';

export interface ChipProps extends PressableProps {
  label: string;
  icon?: LucideIcon;
  onRemove?: () => void;
  selected?: boolean;
  shape?: 'pill' | 'box';
  className?: string;
  labelClassName?: string;
}

/** Filter chip: pill shape, brand orange with a navy label when selected. */
export const Chip = ({
  label,
  icon: Icon,
  onRemove,
  selected = false,
  shape = 'pill',
  className,
  labelClassName,
  ...props
}: ChipProps) => {
  const { translateText } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      hitSlop={{ top: 4, bottom: 4 }}
      className={cn(
        // gap-2 spaces the icon from the label: a margin class on the raw lucide icon isn't applied on native
        'min-h-9 flex-row items-center justify-center gap-2 px-4 py-2 active:opacity-80',
        shape === 'box' ? 'rounded-xl' : 'rounded-full',
        selected ? 'bg-primary' : 'bg-card shadow-xs active:bg-muted',
        className
      )}
      {...props}
    >
      {Icon && (
        <Icon
          size={14}
          className={cn(
            'shrink-0',
            selected ? 'text-primary-foreground' : 'text-muted-foreground'
          )}
        />
      )}
      <Text
        className={cn(
          'text-xs leading-tight text-center',
          selected ? 'font-bold text-primary-foreground' : 'font-semibold text-muted-foreground',
          labelClassName
        )}
      >
        {translateText(label)}
      </Text>
      {onRemove && (
        <Pressable
          onPress={onRemove}
          className="p-0.5 active:opacity-60"
          hitSlop={14}
          accessibilityRole="button"
          accessibilityLabel="Remove"
        >
          <ThemedIcon as={X}
            size={14}
            className={cn(selected ? 'text-primary-foreground' : 'text-muted-foreground')}
          />
        </Pressable>
      )}
    </Pressable>
  );
};
