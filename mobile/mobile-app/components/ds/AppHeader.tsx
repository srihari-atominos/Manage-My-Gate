import * as React from 'react';
import { Pressable, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cn } from '../../lib/utils';
import { Text } from '../ui/text';
import { Icon } from '../ui/icon';
import { useTranslation } from '../../src/utils/i18n';

export interface AppHeaderProps {
  title: string;
  subtitle?: string;
  /** Shows the back button when provided. */
  onBackPress?: () => void;
  /** Action slot on the trailing edge (icon buttons, menus). */
  right?: React.ReactNode;
  /** Add the device top safe-area inset. Default true. */
  safeArea?: boolean;
  className?: string;
}

/**
 * Standalone screen header.
 *
 * Most screens get their header from <ScreenShell>. Use AppHeader only on
 * full-screen flows that pass `hideHeader` to ScreenShell (wizards, scanners)
 * so their custom header still matches the rest of the app.
 */
export function AppHeader({ title, subtitle, onBackPress, right, safeArea = true, className }: AppHeaderProps) {
  const insets = useSafeAreaInsets();
  const { translateText } = useTranslation();

  return (
    <View
      className={cn('px-screen tablet:px-6 pb-3', className)}
      style={{ paddingTop: safeArea ? Math.max(insets.top, 12) + 4 : 4 }}
    >
      <View className="min-h-touch flex-row items-center gap-3">
        {onBackPress ? (
          <Pressable
            onPress={onBackPress}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            className="h-touch w-touch shrink-0 items-center justify-center rounded-full border border-border/60 bg-card shadow-xs active:bg-muted"
          >
            <Icon as={ChevronLeft} size={20} className="text-foreground" />
          </Pressable>
        ) : null}
        <View className="min-w-0 flex-1 justify-center">
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            className="text-xl tablet:text-2xl font-bold leading-tight tracking-tight text-foreground"
          >
            {translateText(title)}
          </Text>
          {subtitle ? (
            <Text numberOfLines={1} className="mt-0.5 text-xs tablet:text-sm font-medium leading-snug text-muted-foreground">
              {translateText(subtitle)}
            </Text>
          ) : null}
        </View>
        {right ? <View className="shrink-0 flex-row items-center gap-1.5">{right}</View> : null}
      </View>
    </View>
  );
}

export default AppHeader;
