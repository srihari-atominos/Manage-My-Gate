import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View } from 'react-native';
import { ShieldAlert, CheckCircle2 } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface PermissionRequestCardProps {
  title: string;
  description: string;
  status: 'granted' | 'denied' | 'undetermined';
  canAskAgain?: boolean;
  onRequest: () => void;
  className?: string;
}

export const PermissionRequestCard = ({
  title,
  description,
  status,
  canAskAgain = true,
  onRequest,
  className,
}: PermissionRequestCardProps) => {
  const isGranted = status === 'granted';

  return (
    <View
      className={cn(
        'rounded-3xl bg-card border border-border p-4 shadow-sm',
        className
      )}
    >
      <View className={cn('flex-row items-start gap-3', !isGranted && 'mb-4')}>
        <View
          className={cn(
            'h-11 w-11 shrink-0 items-center justify-center rounded-full',
            isGranted ? 'bg-success-soft' : 'bg-warning-soft'
          )}
        >
          {isGranted ? (
            <Icon as={CheckCircle2} size={20} className="text-success" />
          ) : (
            <Icon as={ShieldAlert} size={20} className="text-warning" />
          )}
        </View>
        <View className="min-w-0 flex-1">
          <Text className="text-sm font-bold text-foreground">
            {title}
          </Text>
          <Text className="mt-0.5 text-xs font-medium text-muted-foreground">
            {description}
          </Text>
        </View>
      </View>

      {!isGranted && (
        <Button
          variant={status === 'denied' ? 'outline' : 'default'}
          size="sm"
          onPress={onRequest}
          className="w-full"
        >
          {status === 'denied' && !canAskAgain ? 'Open System Settings' : 'Continue'}
        </Button>
      )}
    </View>
  );
};

