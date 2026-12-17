import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import { Check, X } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme/useTheme';

const BAR_COUNT = 28;

interface DictationBarProps {
  /** Live input level 0..1 from the microphone (optional; bars idle-animate without it). */
  level: number;
  /** Words recognised so far, shown above the waveform. */
  transcript: string;
  onCancel: () => void;
  onDone: () => void;
}

/**
 * Recording state of the composer: a live waveform that scrolls with your voice,
 * a red recording dot with a timer, and cancel / done buttons. The recognised
 * words appear above it as you speak.
 */
export function DictationBar({ level, transcript, onCancel, onDone }: DictationBarProps) {
  const { colors } = useTheme();
  const [seconds, setSeconds] = useState(0);
  const [bars, setBars] = useState<number[]>(() => Array(BAR_COUNT).fill(0.08));
  const levelRef = useRef(level);
  levelRef.current = level;
  const pulse = useRef(new Animated.Value(1)).current;

  // Timer
  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  // Scrolling waveform: push the newest level in on the right every 90ms.
  useEffect(() => {
    let t = 0;
    const id = setInterval(() => {
      t += 1;
      const live = levelRef.current;
      // Gentle idle motion so the bar never looks frozen, plus the real voice level.
      const idle = 0.08 + 0.05 * Math.abs(Math.sin(t / 2.2));
      const next = Math.max(idle, Math.min(1, live * (0.75 + Math.random() * 0.5)));
      setBars((prev) => [...prev.slice(1), next]);
    }, 90);
    return () => clearInterval(id);
  }, []);

  // Pulsing red recording dot
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.35, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const mm = Math.floor(seconds / 60);
  const ss = String(seconds % 60).padStart(2, '0');

  return (
    <View>
      <View className="min-h-[2.5rem] justify-end px-3 pb-2">
        <Text
          numberOfLines={3}
          className={`text-base ${transcript ? 'text-foreground' : 'text-muted-foreground'}`}
          testID="dictation-transcript"
        >
          {transcript || 'Listening… start speaking'}
        </Text>
      </View>

      <View className="flex-row items-center gap-2 rounded-[26px] border border-border/60 bg-muted px-1.5 py-1.5">
        <Pressable
          onPress={onCancel}
          hitSlop={6}
          className="h-10 w-10 items-center justify-center rounded-full bg-card active:opacity-80"
          accessibilityRole="button"
          accessibilityLabel="Cancel dictation"
          testID="dictation-cancel"
        >
          <X size={18} color={colors.foreground} strokeWidth={2.5} />
        </Pressable>

        <View className="min-w-0 flex-1 flex-row items-center gap-2">
          <Animated.View style={{ opacity: pulse, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.danger }} />
          <View className="min-w-0 flex-1 flex-row items-center justify-between" style={{ height: 32 }}>
            {bars.map((b, i) => (
              <View
                key={i}
                style={{
                  width: 3,
                  height: Math.max(3, b * 30),
                  borderRadius: 2,
                  backgroundColor: colors.foreground,
                  opacity: 0.35 + 0.65 * (i / BAR_COUNT),
                }}
              />
            ))}
          </View>
          <Text className="text-xs font-semibold text-muted-foreground" style={{ fontVariant: ['tabular-nums'] }}>
            {`${mm}:${ss}`}
          </Text>
        </View>

        <Pressable
          onPress={onDone}
          className="h-10 w-10 items-center justify-center rounded-full active:opacity-80"
          style={{ backgroundColor: colors.foreground }}
          accessibilityRole="button"
          accessibilityLabel="Finish dictation"
          testID="dictation-done"
        >
          <Check size={20} color={colors.background} strokeWidth={3} />
        </Pressable>
      </View>
    </View>
  );
}

export default DictationBar;
