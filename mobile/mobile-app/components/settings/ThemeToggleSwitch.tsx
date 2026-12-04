import React from 'react';
import { View, Pressable } from 'react-native';
import { Moon, Sun, Smartphone } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';
import { useTheme } from '@/lib/theme/useTheme';
import { ThemeMode } from '@/src/features/settings/hooks/useSettings';
import { useTranslation } from '@/src/utils/i18n';

export interface ThemeToggleSwitchProps {
  themeMode: ThemeMode;
  onSelectMode: (mode: ThemeMode) => void;
  className?: string;
  t?: (key: string, fallback?: string) => string;
}

export const ThemeToggleSwitch = ({
  themeMode,
  onSelectMode,
  className,
  t: customT,
}: ThemeToggleSwitchProps) => {
  const { colors } = useTheme();
  const { t: hookT } = useTranslation();
  const t = customT || hookT;

  const activeLabel =
    themeMode === 'system'
      ? t('system_default', 'Phone Default')
      : themeMode === 'dark'
      ? t('dark_mode', 'Dark Mode')
      : t('light_mode', 'Light Mode');

  const OPTIONS: Array<{ mode: ThemeMode; labelKey: string; fallback: string; icon: any }> = [
    { mode: 'light', labelKey: 'light', fallback: 'Light', icon: Sun },
    { mode: 'system', labelKey: 'auto', fallback: 'Auto', icon: Smartphone },
    { mode: 'dark', labelKey: 'dark', fallback: 'Dark', icon: Moon },
  ];

  return (
    <View className={cn('p-4 gap-3', className)}>
      <View className="flex-row items-center gap-3">
        <View className="h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
          {themeMode === 'system' ? (
            <Icon as={Smartphone} size={18} className="text-primary" />
          ) : themeMode === 'dark' ? (
            <Icon as={Moon} size={18} className="text-primary" />
          ) : (
            <Icon as={Sun} size={18} className="text-primary" />
          )}
        </View>
        <View className="flex-1 min-w-0">
          <Text className="text-sm font-bold text-foreground">
            {t('theme_mode', 'Theme Mode')}
          </Text>
          <Text className="mt-0.5 text-xs font-medium text-muted-foreground">
            {activeLabel}
          </Text>
        </View>
      </View>

      {/* 3-Way Segmented Selector */}
      <View className="flex-row rounded-full bg-muted p-1" accessibilityRole="radiogroup">
        {OPTIONS.map((opt) => {
          const isSelected = themeMode === opt.mode;
          return (
            <Pressable
              key={opt.mode}
              onPress={() => onSelectMode(opt.mode)}
              className={cn(
                'min-h-9 flex-1 flex-row items-center justify-center gap-1.5 rounded-full px-1',
                isSelected ? 'bg-primary' : 'bg-transparent active:opacity-70'
              )}
              hitSlop={{ top: 4, bottom: 4 }}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={t(opt.labelKey, opt.fallback)}
            >
              <Icon
                as={opt.icon}
                size={16}
                color={isSelected ? colors.onPrimary : colors.mutedForeground}
              />
              <Text
                numberOfLines={1}
                className={cn(
                  'text-xs',
                  isSelected ? 'font-bold text-primary-foreground' : 'font-semibold text-muted-foreground'
                )}
              >
                {t(opt.labelKey, opt.fallback)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

export default ThemeToggleSwitch;
