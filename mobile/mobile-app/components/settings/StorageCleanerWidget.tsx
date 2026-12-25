import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View } from 'react-native';
import { HardDrive, Trash2 } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface StorageCleanerWidgetProps {
  usedSpace: string;
  totalSpace: string;
  onClearCache: () => void;
  className?: string;
}

export const StorageCleanerWidget = ({
  usedSpace,
  totalSpace,
  onClearCache,
  className,
}: StorageCleanerWidgetProps) => {
  return (
    <View
      className={cn(
        'rounded-3xl bg-card border border-border p-4 shadow-sm',
        className
      )}
    >
      <View className="mb-4 flex-row items-center gap-3">
        <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10">
          <Icon as={HardDrive} size={20} className="text-primary" />
        </View>
        <View className="min-w-0 flex-1">
          <Text className="text-sm font-bold text-foreground">
            Storage & Cache
          </Text>
          <Text className="mt-0.5 text-xs font-medium text-muted-foreground">
            {usedSpace} of {totalSpace} utilized
          </Text>
        </View>
      </View>

      <Button
        variant="outline"
        size="sm"
        className="w-full"
        onPress={onClearCache}
        leftIcon={Trash2}
      >
        Clear Application Cache
      </Button>
    </View>
  );
};

