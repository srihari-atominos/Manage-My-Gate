import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useBottomNavScroll } from '@/components/navigation/BottomNavScrollContext';
import type { Period } from '@/src/features/visitor/utils/calendar';
import { logTime } from '@/src/features/visitor/utils/todayEntries';
import { fetchVisitorLogs, type VisitorLog } from '@/src/features/visitor/utils/visitorLogsCsv';
import { useTranslation } from '@/src/utils/i18n';
import { formatClock, localeFor } from '@/src/utils/i18n/locale';
import { LogRow } from './RecentLogs';
import { StaffIdCardButton } from './StaffIdCardModal';

const PAGE = 20;

/** Every visitor of one day, month or year, newest first. Give it a `key` per period: it does not reset itself. */
export function VisitorHistoryList({ orgId, period }: { orgId: string; period: Period }) {
  const { t, language } = useTranslation();
  const { scrollHandlerProps } = useBottomNavScroll();
  const [logs, setLogs] = useState<VisitorLog[]>([]);
  const [total, setTotal] = useState(0);
  const [state, setState] = useState<'loading' | 'ready' | 'more' | 'refreshing' | 'failed'>('loading');
  const next = useRef(1);
  const request = useRef(0);

  const load = useCallback(
    async (page: number) => {
      const mine = ++request.current;
      try {
        const result = await fetchVisitorLogs(orgId, period, page, PAGE);
        if (mine !== request.current) return;
        next.current = result.received < PAGE ? 0 : page + 1;
        setTotal(result.total);
        setLogs((before) => {
          const kept = page === 1 ? [] : before;
          const known = new Set(kept.map((log) => log._id));
          return [...kept, ...result.logs.filter((log) => !known.has(log._id))];
        });
        setState('ready');
      } catch {
        if (mine === request.current) setState('failed');
      }
    },
    [orgId, period]
  );

  useEffect(() => {
    void load(1);
    return () => {
      request.current += 1;
    };
  }, [load]);

  const when = (log: VisitorLog) => {
    const time = logTime(log);
    if (!time) return '';
    const date = new Date(time);
    const clock = formatClock(date, language);
    if (period.unit === 'DAY') return clock;
    return `${date.toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short' })}\n${clock}`;
  };

  const retry = (
    <View className="items-center gap-3 rounded-3xl bg-sunken p-6">
      <Text skipTranslate className="text-center text-sm leading-6 font-medium text-foreground">
        {t('gate_logs_failed', 'Could not load the visitors. Try again.')}
      </Text>
      <Button
        variant="outline"
        className="h-12 px-6"
        onPress={() => {
          setState(logs.length ? 'more' : 'loading');
          void load(next.current || 1);
        }}
      >
        <Text skipTranslate className="text-base leading-7 font-bold text-foreground">{t('retry', 'Retry')}</Text>
      </Button>
    </View>
  );

  return (
    <FlatList
      data={logs}
      keyExtractor={(log, index) => String(log._id || index)}
      onScroll={scrollHandlerProps.onScroll}
      scrollEventThrottle={16}
      contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 112 }}
      refreshControl={
        <RefreshControl
          refreshing={state === 'refreshing'}
          onRefresh={() => {
            setState('refreshing');
            void load(1);
          }}
        />
      }
      onEndReached={() => {
        if (state !== 'ready' || !next.current) return;
        setState('more');
        void load(next.current);
      }}
      onEndReachedThreshold={0.4}
      ListHeaderComponent={
        logs.length > 0 ? (
          <Text skipTranslate className="py-2 text-sm leading-6 font-semibold text-muted-foreground">
            {t('gate_visitor_total', 'Visitors: {count}', { count: total })}
          </Text>
        ) : undefined
      }
      ListEmptyComponent={
        state === 'loading' ? (
          <ActivityIndicator className="mt-16" />
        ) : state === 'failed' ? (
          retry
        ) : (
          <View className="rounded-3xl bg-sunken p-6">
            <Text skipTranslate className="text-center text-sm leading-6 font-medium text-muted-foreground">
              {t('gate_no_visitors_period', 'No visitors in this period.')}
            </Text>
          </View>
        )
      }
      ListFooterComponent={
        state === 'more' ? <ActivityIndicator className="my-6" /> : state === 'failed' && logs.length > 0 ? retry : undefined
      }
      renderItem={({ item }) => (
        <View className="border-b border-border">
          <LogRow log={item} when={when(item)} />
          {item.walkIn?.passType === 'SERVICE' && item.passId?._id ? (
            <View className="pb-3">
              <StaffIdCardButton passId={String(item.passId._id)} />
            </View>
          ) : null}
        </View>
      )}
    />
  );
}
