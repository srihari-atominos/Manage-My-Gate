import { Icon } from '@/components/ui/icon';
import React, { useState, useCallback } from 'react';
import { View, TouchableOpacity, Clipboard, Platform } from 'react-native';
import { Text } from '@/components/ui/text';
import { Copy, Check, KeyRound } from 'lucide-react-native';

export interface VisitorPassCodeProps {
  code: string;
  label?: string;
}

export const VisitorPassCode: React.FC<VisitorPassCodeProps> = ({
  code,
  label = 'Gate Security Pass Code',
}) => {
  const [copied, setCopied] = useState(false);

  const cleanCode = (code || '').replace(/^PASS-?/i, '').trim();
  const formattedCode = cleanCode.length === 6 ? `${cleanCode.slice(0, 3)} ${cleanCode.slice(3)}` : cleanCode;

  const handleCopy = useCallback(() => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(cleanCode);
    } else if (Clipboard && typeof Clipboard.setString === 'function') {
      Clipboard.setString(cleanCode);
    }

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
            <Icon as={Check} size={16} className="text-success" />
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
