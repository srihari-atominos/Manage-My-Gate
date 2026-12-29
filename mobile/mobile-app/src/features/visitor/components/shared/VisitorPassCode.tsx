import { Icon } from '@/components/ui/icon';
import React, { useState, useCallback } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { Copy, Check, KeyRound } from 'lucide-react-native';
import Animated from 'react-native-reanimated';
import { enter } from '@/lib/theme';
import { copyText } from '@/src/features/visitor/utils/copyText';

export interface VisitorPassCodeProps {
  code: string;
  label?: string;
  /** Pops the tick in when the code is copied. */
  animated?: boolean;
}

export const VisitorPassCode: React.FC<VisitorPassCodeProps> = ({
  code,
  label = 'Gate Security Pass Code',
  animated = false,
}) => {
  const [copied, setCopied] = useState(false);

  const cleanCode = (code || '').replace(/^PASS-?/i, '').trim();
  const formattedCode = cleanCode.length === 6 ? `${cleanCode.slice(0, 3)} ${cleanCode.slice(3)}` : cleanCode;

  const handleCopy = useCallback(() => {
    copyText(cleanCode);
    setCopied(true);
    setTimeout(() => {
      setCopied(false);
    }, 2000);
  }, [cleanCode]);

  return (
    <View className="bg-muted rounded-2xl p-4 items-center justify-center gap-3">
      <View className="flex-row items-center gap-2">
        <Icon as={KeyRound} size={16} className="text-muted-foreground" />
        <Text className="text-xs font-semibold text-muted-foreground">
          {label}
        </Text>
      </View>

      <TouchableOpacity
        onPress={handleCopy}
        activeOpacity={0.7}
        className="min-h-touch flex-row items-center gap-3 bg-card border border-border px-5 py-3 rounded-xl shadow-xs"
        accessibilityRole="button"
        accessibilityLabel={`Copy pass code ${code}`}
      >
        <Text className="text-2xl font-extrabold font-mono tracking-widest text-foreground">
          {formattedCode}
        </Text>

        <View className="w-8 h-8 rounded-lg bg-primary/10 items-center justify-center">
          {copied ? (
            <Animated.View entering={animated ? enter.pop() : undefined}>
              <Icon as={Check} size={16} className="text-success" />
            </Animated.View>
          ) : (
            <Icon as={Copy} size={16} className="text-primary" />
          )}
        </View>
      </TouchableOpacity>

      <Text className="text-2xs font-medium text-muted-foreground text-center">
        {copied ? 'Copied code to clipboard!' : 'Tap code box to copy 6-digit entry code'}
      </Text>
    </View>
  );
};
