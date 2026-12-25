import React from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { BottomSheet } from '../common/BottomSheet';
import { cn } from '../../lib/utils';
import { LucideIcon } from 'lucide-react-native';
import GorhomBottomSheet from '@gorhom/bottom-sheet';

export interface ActionSheetOption {
  key: string;
  label: string;
  icon?: LucideIcon;
  destructive?: boolean;
}

export interface ActionSheetProps {
  sheetRef: React.RefObject<GorhomBottomSheet>;
  title?: string;
  options: ActionSheetOption[];
  onSelect: (key: string) => void;
  onCancel?: () => void;
  className?: string;
}

export const ActionSheet = ({
  sheetRef,
  title,
  options,
  onSelect,
  onCancel,
  className,
}: ActionSheetProps) => {
  // Dynamically calculate snap points based on content height
  const baseHeight = title ? 60 : 20;
  const itemHeight = 56;
  const totalHeight = baseHeight + (options.length * itemHeight) + (onCancel ? itemHeight + 16 : 0) + 40; // padding

  return (
    <BottomSheet
      ref={sheetRef}
      // A number, not `${totalHeight}`: a bare numeric string is not a snap
      // point @gorhom/bottom-sheet understands, so the sheet fell back to the
      // default and opened part-way up the screen.
      snapPoints={[totalHeight]}
      className={className}
    >
      {Boolean(title) && (
        <Text className="mb-4 text-center text-xs font-medium text-muted-foreground">
          {title}
        </Text>
      )}

      <View className="overflow-hidden rounded-3xl bg-muted">
        {options.map((option, index) => {
          const Icon = option.icon;
          return (
            <Pressable
              key={option.key}
              onPress={() => {
                onSelect(option.key);
                sheetRef.current?.close();
              }}
              accessibilityRole="button"
              className={cn(
                'min-h-14 flex-row items-center justify-center gap-2 px-4 active:bg-border/60',
                index < options.length - 1 && 'border-b border-border'
              )}
            >
              {Icon && (
                <Icon
                  size={20}
                  className={option.destructive ? 'text-danger' : 'text-muted-foreground'}
                />
              )}
              <Text
                numberOfLines={2}
                className={cn(
                  'min-w-0 flex-1 text-base font-semibold',
                  option.destructive ? 'text-danger' : 'text-foreground'
                )}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {onCancel && (
        <Pressable
          onPress={() => {
            onCancel();
            sheetRef.current?.close();
          }}
          accessibilityRole="button"
          className="mt-4 min-h-control items-center justify-center rounded-full bg-secondary px-4 active:opacity-85"
        >
          <Text className="text-base font-bold text-secondary-foreground">
            Cancel
          </Text>
        </Pressable>
      )}
    </BottomSheet>
  );
};
