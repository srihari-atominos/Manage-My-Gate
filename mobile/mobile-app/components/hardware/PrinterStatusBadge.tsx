import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Printer } from 'lucide-react-native';
import { cn } from '../../lib/utils';

export interface PrinterStatusBadgeProps {
  status: 'connected' | 'disconnected' | 'printing' | 'error';
  printerName?: string;
  className?: string;
}

export const PrinterStatusBadge = ({
  status,
  printerName = 'Thermal Printer',
  className,
}: PrinterStatusBadgeProps) => {
  const getStatusConfig = () => {
    switch (status) {
      case 'connected':
        return { color: 'bg-success', text: 'Connected' };
      case 'printing':
        return { color: 'bg-info', text: 'Printing...' };
      case 'error':
        return { color: 'bg-danger', text: 'Paper Out / Error' };
      case 'disconnected':
      default:
        return { color: 'bg-muted-foreground', text: 'Disconnected' };
    }
  };

  const config = getStatusConfig();

  return (
    <View className={cn('min-h-touch flex-row items-center gap-3 rounded-full bg-card px-4 py-2 shadow-xs', className)}>
      <Icon as={Printer} size={16} className="text-muted-foreground" />
      <View className="min-w-0 flex-1">
        <Text skipTranslate className="text-xs font-semibold text-foreground" numberOfLines={1}>
          {printerName}
        </Text>
      </View>
      <View className="shrink-0 flex-row items-center gap-2">
        <View className={cn('h-2 w-2 rounded-full', config.color)} />
        <Text skipTranslate className="text-2xs font-semibold text-muted-foreground">
          {config.text}
        </Text>
      </View>
    </View>
  );
};
