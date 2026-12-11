import React from 'react';
import { Pressable } from 'react-native';
import { BlurView } from 'expo-blur';
import { brand } from '@/lib/theme/tokens';

/** Frosted circle used for the header controls. */
export function GlassIconButton({
  onPress,
  label,
  active,
  children,
}: {
  onPress: () => void;
  label: string;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={active !== undefined ? { selected: active } : undefined}
      className="h-11 w-11 items-center justify-center overflow-hidden rounded-full border border-white/15 active:opacity-80"
      style={active ? { backgroundColor: brand.orange } : undefined}
    >
      {!active ? <BlurView intensity={40} tint="dark" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} /> : null}
      {children}
    </Pressable>
  );
}

export default GlassIconButton;
