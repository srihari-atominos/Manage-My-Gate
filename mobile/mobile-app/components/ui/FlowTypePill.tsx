import * as React from 'react';
import { View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { Text } from './text';
import { brand } from '../../lib/theme/tokens';
import { useTheme } from '../../lib/theme/useTheme';

type FlowTypePillProps = {
  label: string;
  icon?: LucideIcon;
};

/**
 * The "what you're creating" tag in wizard headers (Facility, Guest Pass, Notice...).
 * Sized to sit level with the 44pt round header buttons, in the brand orange wash,
 * replacing the small grey pills that didn't match the theme.
 */
export function FlowTypePill({ label, icon: IconComp }: FlowTypePillProps) {
  const { isDark, colors } = useTheme();
  return (
    <View
      className="min-w-0 shrink flex-row items-center gap-2 rounded-full px-3.5"
      style={{
        height: 36,
        backgroundColor: isDark ? 'rgba(255,138,36,0.16)' : brand.iconWash,
        borderWidth: 1,
        borderColor: isDark ? 'rgba(255,138,36,0.45)' : 'rgba(255,138,36,0.35)',
      }}>
      {IconComp ? <IconComp size={16} color={brand.orange} strokeWidth={2.25} /> : null}
      <Text
        numberOfLines={1}
        className="min-w-0 shrink text-sm font-semibold"
        style={{ color: colors.foreground }}>
        {label}
      </Text>
    </View>
  );
}

export default FlowTypePill;
