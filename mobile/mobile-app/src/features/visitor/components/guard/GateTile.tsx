import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { PressableScale } from '@/lib/theme/motion';
import { cn } from '@/lib/utils';

/** Pictures are drawn at this size, then scaled down to fit. */
export const ART = 112;

interface GateTileProps {
  label: string;
  onPress: () => void;
  /** Fills the box behind the picture. */ backdrop?: React.ReactNode;
  /** Shows the label under the picture. Without it the label is only for screen readers. */ textClassName?: string;
  className?: string;
  style?: { backgroundColor?: string };
  children: React.ReactNode;
}

/** One of the short boxes in a row on the guard's Home. */
export function GateTile({ label, onPress, backdrop, textClassName, className, style, children }: GateTileProps) {
  return (
    <PressableScale scaleTo={0.94} onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={{ flex: 1 }}>
      <View className={cn('h-28 items-center justify-center gap-1 overflow-hidden rounded-2xl px-1', className)} style={style}>
        {backdrop}
        <ScaledArt size={textClassName ? 48 : 60}>{children}</ScaledArt>
        {textClassName ? (
          <Text
            skipTranslate
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
            maxFontSizeMultiplier={1.15}
            className={cn('text-center text-xs leading-5 font-bold', textClassName)}
          >
            {label}
          </Text>
        ) : null}
      </View>
    </PressableScale>
  );
}

function ScaledArt({ size, children }: { size: number; children: React.ReactNode }) {
  return (
    <View pointerEvents="none" style={{ width: size, height: size }}>
      <View style={{ width: ART, height: ART, transformOrigin: 'top left', transform: [{ scale: size / ART }] }}>{children}</View>
    </View>
  );
}
