import React, { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { BannerArt, type BannerPalette } from '@/components/dashboard/BannerArt';
import { getTimeOfDayGreeting } from '@/components/dashboard/RoleBasedGreeting';
import { Text } from '@/components/ui/text';
import { useTranslation } from '@/src/utils/i18n';
import { formatClock, localeFor } from '@/src/utils/i18n/locale';

/** The app's ink-to-ember wash, with a deeper wave: the date is written over it. */
const PALETTE: BannerPalette = { from: '#171C26', to: '#8A3F0B', accent: '#B4500F' };

/** The time, changing exactly on the minute, and at once when the phone wakes. */
function useMinuteClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      clearTimeout(timer);
      setNow(new Date());
      timer = setTimeout(tick, 60_000 - (Date.now() % 60_000) + 20);
    };
    tick();
    const wake = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
    return () => {
      clearTimeout(timer);
      wake?.remove?.();
    };
  }, []);
  return now;
}

/** One short band: who is on duty, and the time and date. */
export function GuardHero({ name }: { name: string }) {
  const { t, language } = useTranslation();
  const now = useMinuteClock();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const greeting = getTimeOfDayGreeting();
  const date = now.toLocaleDateString(localeFor(language), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <View
      onLayout={({ nativeEvent: { layout } }) => setSize({ width: Math.ceil(layout.width), height: Math.ceil(layout.height) })}
      className="overflow-hidden flex-row items-center gap-3 rounded-3xl bg-card-ink px-5 py-3 shadow-ink"
    >
      {size.width > 0 ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <BannerArt id="guard-hero" palette={PALETTE} width={size.width} height={size.height} />
        </View>
      ) : null}
      <View className="min-w-0 flex-1">
        <Text skipTranslate numberOfLines={1} className="text-xs leading-5 font-medium text-navy-foreground/80">
          {t(greeting.key, greeting.defaultText)}
        </Text>
        <Text
          skipTranslate
          accessibilityRole="header"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          className="text-xl leading-8 font-extrabold tracking-tight text-navy-foreground"
        >
          {name || t('role_security_guard', 'Security Guard')}
        </Text>
      </View>
      <View className="shrink-0 items-end">
        <Text skipTranslate numberOfLines={1} className="text-xl leading-8 font-extrabold tracking-tight text-navy-foreground">
          {formatClock(now, language)}
        </Text>
        <Text skipTranslate numberOfLines={1} className="text-xs leading-5 font-semibold text-navy-foreground">
          {date}
        </Text>
      </View>
    </View>
  );
}
