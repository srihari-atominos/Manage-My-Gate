import React, { useEffect } from 'react';
import { View, Pressable } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Moon, Sun, Smartphone } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';
import { useTheme } from '@/lib/theme/useTheme';
import { ThemeMode } from '@/src/features/settings/hooks/useSettings';
import { useResidentLook } from '@/src/features/persona/residentLook';
import { useTranslation } from '@/src/utils/i18n';

export interface ThemeToggleSwitchProps {
  themeMode: ThemeMode;
  onSelectMode: (mode: ThemeMode) => void;
  className?: string;
  t?: (key: string, fallback?: string) => string;
}

const SEGMENT = 36;
const PAD = 3;

const OPTIONS: Array<{ mode: ThemeMode; labelKey: string; fallback: string; icon: any }> = [
  { mode: 'light', labelKey: 'light', fallback: 'Light', icon: Sun },
  { mode: 'system', labelKey: 'auto', fallback: 'Auto', icon: Smartphone },
  { mode: 'dark', labelKey: 'dark', fallback: 'Dark', icon: Moon },
];

/**
 * Compact single-row theme control: label on the left, an icon-only
 * segmented pill (sun / auto / moon) with a sliding thumb on the right.
 */
export const ThemeToggleSwitch = ({
  themeMode,
  onSelectMode,
  className,
  t: customT,
}: ThemeToggleSwitchProps) => {
  const { colors } = useTheme();
  const residentLook = useResidentLook();
  const { t: hookT } = useTranslation();
  const t = customT || hookT;

  const activeIndex = Math.max(0, OPTIONS.findIndex((o) => o.mode === themeMode));
  const thumbX = useSharedValue(activeIndex * SEGMENT);

  useEffect(() => {
    thumbX.value = withSpring(activeIndex * SEGMENT, { damping: 18, stiffness: 260, mass: 0.6 });
  }, [activeIndex, thumbX]);

  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: thumbX.value }] }));

  const activeLabel =
    themeMode === 'system'
      ? t('system_default', 'Phone Default')
      : themeMode === 'dark'
      ? t('dark_mode', 'Dark Mode')
      : t('light_mode', 'Light Mode');

  const ActiveIcon = OPTIONS[activeIndex].icon;

  return (
    <View className={cn('min-h-14 flex-row items-center gap-3 px-4 py-2.5', className)}>
      <View className={cn('h-9 w-9 shrink-0 items-center justify-center rounded-xl', residentLook ? 'bg-info-soft' : 'bg-primary/10')}>
        <Icon as={ActiveIcon} size={17} className={residentLook ? 'text-info' : 'text-primary'} />
      </View>
      <View className="flex-1 min-w-0">
        <Text className="text-sm font-bold text-foreground" numberOfLines={1}>
          {t('theme_mode', 'Theme Mode')}
        </Text>
        <Text className="mt-0.5 text-2xs font-medium text-muted-foreground" numberOfLines={2}>
          {activeLabel}
        </Text>
      </View>

      <View
        className="shrink-0 flex-row rounded-full bg-muted"
        style={{ padding: PAD }}
        accessibilityRole="radiogroup"
      >
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              top: PAD,
              left: PAD,
              width: SEGMENT,
              height: SEGMENT - 6,
              borderRadius: 999,
              backgroundColor: residentLook ? colors.chip : colors.primary,
            },
            thumbStyle,
          ]}
        />
        {OPTIONS.map((opt) => {
          const isSelected = themeMode === opt.mode;
          return (
            <Pressable
              key={opt.mode}
              onPress={() => {
                if (!isSelected) void Haptics.selectionAsync().catch(() => undefined);
                onSelectMode(opt.mode);
              }}
              style={{ width: SEGMENT, height: SEGMENT - 6 }}
              className="items-center justify-center rounded-full active:opacity-70"
              hitSlop={{ top: 8, bottom: 8 }}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={t(opt.labelKey, opt.fallback)}
            >
              <Icon
                as={opt.icon}
                size={15}
                color={isSelected ? (residentLook ? colors.onChip : colors.onPrimary) : colors.mutedForeground}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

export default ThemeToggleSwitch;
