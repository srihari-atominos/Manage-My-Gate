import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { Terminal, Copy } from 'lucide-react-native';
import { cn } from '../../lib/utils';

export interface DiagnosticLogViewerProps {
  logs: string[];
  onCopyLogs?: () => void;
  className?: string;
}

export const DiagnosticLogViewer = ({
  logs,
  onCopyLogs,
  className,
}: DiagnosticLogViewerProps) => {
  // Console surface: navy in both themes, like a terminal.
  return (
    <View className={cn('overflow-hidden rounded-3xl bg-navy', className)}>
      <View className="flex-row items-center justify-between gap-2 border-b border-white/10 px-4 py-2">
        <View className="min-w-0 flex-1 flex-row items-center gap-2">
          <Icon as={Terminal} size={16} className="text-navy-foreground/70" />
          <Text className="text-micro font-bold uppercase tracking-widest text-navy-foreground/80">
            Diagnostic Logs
          </Text>
        </View>
        {onCopyLogs && (
          <Pressable
            onPress={onCopyLogs}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Copy logs"
            className="h-9 w-9 items-center justify-center rounded-full active:bg-white/10"
          >
            <Icon as={Copy} size={16} className="text-navy-foreground/80" />
          </Pressable>
        )}
      </View>

      <ScrollView className="max-h-48 p-4">
        {logs.length > 0 ? (
          logs.map((log, index) => (
            <Text key={index} className="mb-1 font-mono text-2xs text-navy-foreground">
              {log}
            </Text>
          ))
        ) : (
          <Text className="font-mono text-2xs italic text-navy-foreground/60">No logs recorded.</Text>
        )}
      </ScrollView>
    </View>
  );
};
