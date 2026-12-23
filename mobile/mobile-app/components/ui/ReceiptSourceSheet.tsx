import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Camera, FolderOpen, Image as ImageIcon } from 'lucide-react-native';
import { BottomSheet } from './BottomSheet';
import { Text } from './text';
import { Icon } from './icon';
import { registerReceiptSheet, type ReceiptSource } from '@/src/utils/receiptPicker';

const OPTIONS: { key: ReceiptSource; label: string; hint: string; icon: any }[] = [
  { key: 'camera', label: 'Camera', hint: 'Take a photo of the bill', icon: Camera },
  { key: 'gallery', label: 'Gallery', hint: 'Choose a photo or screenshot', icon: ImageIcon },
  { key: 'files', label: 'Files', hint: 'Choose an image or PDF', icon: FolderOpen },
];

/** Mounted once at the app root; opened by pickReceipt(). */
export function ReceiptSourceSheet() {
  const [visible, setVisible] = useState(false);
  const resolver = useRef<((s: ReceiptSource | null) => void) | null>(null);

  useEffect(() => {
    registerReceiptSheet((onChoose) => {
      resolver.current?.(null);
      resolver.current = onChoose;
      setVisible(true);
    });
    return () => registerReceiptSheet(null);
  }, []);

  const finish = (source: ReceiptSource | null) => {
    const done = resolver.current;
    resolver.current = null;
    setVisible(false);
    done?.(source);
  };

  if (!visible) return null;
  return (
    <BottomSheet visible={visible} onClose={() => finish(null)} title="Upload receipt" scrollable={false}>
      <View className="gap-2 pb-6">
        {OPTIONS.map((o) => (
          <Pressable
            key={o.key}
            accessibilityRole="button"
            accessibilityLabel={o.label}
            onPress={() => finish(o.key)}
            className="min-h-[3.5rem] flex-row items-center gap-4 rounded-2xl border border-border/60 bg-card px-4 py-3 active:opacity-70"
          >
            <View className="h-11 w-11 items-center justify-center rounded-full bg-primary/10">
              <Icon as={o.icon} size={22} className="text-primary" />
            </View>
            <View className="min-w-0 flex-1">
              <Text className="text-sm font-bold text-foreground">{o.label}</Text>
              <Text className="text-xs text-muted-foreground" numberOfLines={1}>{o.hint}</Text>
            </View>
          </Pressable>
        ))}
      </View>
    </BottomSheet>
  );
}

export default ReceiptSourceSheet;
