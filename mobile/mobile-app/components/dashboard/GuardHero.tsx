import React, { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { CalendarDays, ShieldCheck } from 'lucide-react-native';
import { BannerArt, type BannerPalette } from '@/components/dashboard/BannerArt';
import { getTimeOfDayGreeting } from '@/components/dashboard/RoleBasedGreeting';
import { Icon } from '@/components/ui/icon';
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

/** Who is on duty, and the time and date. */
export function GuardHero({ name }: { name: string }) {
  const { t, language } = useTranslation();
  const now = useMinuteClock();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const greeting = getTimeOfDayGreeting();
  const date = now.toLocaleDateString(localeFor(language), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <View
      onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}
      className="overflow-hidden rounded-3xl bg-card-ink p-5 shadow-ink"
    >
      {size.width > 0 ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <BannerArt id="guard-hero" palette={PALETTE} icon={ShieldCheck} width={size.width} height={size.height} />
        </View>
      ) : null}
      <Text skipTranslate numberOfLines={1} className="text-sm leading-6 font-medium text-navy-foreground/80">
        {t(greeting.key, greeting.defaultText)}
      </Text>
      <Text
        skipTranslate
        accessibilityRole="header"
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        className="text-2xl leading-9 font-extrabold tracking-tight text-navy-foreground"
      >
        {name || t('role_security_guard', 'Security Guard')}
      </Text>
      <Text
        skipTranslate
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        className="mt-3 text-4xl leading-[3rem] font-extrabold tracking-tight text-navy-foreground"
      >
        {formatClock(now, language)}
      </Text>
      <View className="flex-row items-center gap-2">
        <Icon as={CalendarDays} size={16} className="text-navy-foreground" />
        <Text skipTranslate numberOfLines={2} className="min-w-0 flex-1 text-sm leading-6 font-semibold text-navy-foreground">
          {date}
        </Text>
      </View>
    </View>
  );
}
