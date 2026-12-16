import React, { useCallback, useState } from 'react';
import { View, FlatList, RefreshControl } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSelector } from 'react-redux';
import { CalendarPlus, CalendarX } from 'lucide-react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { HeaderActionButton } from '@/components/ui/HeaderActionButton';
import { EmptyState } from '@/components/feedback/EmptyState';
import { useTranslation } from '@/src/utils/i18n';
import { eventService, type CommunityEvent } from '../services/eventService';
import { EventCard } from '../components/EventCard';
import { canManageEvents } from '../utils/permissions';
import { useBottomNavScroll } from '@/components/navigation/BottomNavScrollContext';

export default function EventsListScreen() {
  const { scrollHandlerProps } = useBottomNavScroll();
  const { t } = useTranslation();
  const router = useRouter();
  const user = useSelector((s: any) => s.auth?.user);
  const manager = canManageEvents(user);
  const [events, setEvents] = useState<CommunityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      setEvents(await eventService.list({ includeCancelled: true }));
    } catch (err: any) {
      setError(err?.message || 'Could not load events.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load(events.length > 0);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [load])
  );

  return (
    <ScreenShell
      title={t('community_events', 'Community Events')}
      subtitle={t('community_events_sub', 'See what is coming up and let us know if you are going')}
      iconName="CalendarDays"
      loading={loading && events.length === 0}
      error={error}
      onRetry={() => load()}
      headerRight={
        manager ? (
          <HeaderActionButton
            icon={CalendarPlus}
            label={t('new_event', 'New event')}
            onPress={() => router.navigate('/(resident)/events/create' as any)}
            accessibilityRole="button"
            accessibilityLabel="Create event"
          />
        ) : undefined
      }
    >
      <FlatList
          {...scrollHandlerProps}
        data={events}
        keyExtractor={(e) => e.id}
        renderItem={({ item }) => (
          <EventCard event={item} onPress={() => router.navigate(`/(resident)/events/${item.id}` as any)} />
        )}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} />}
        ListEmptyComponent={
          !loading && !error ? (
            <View className="pt-6">
              <EmptyState
                icon={CalendarX}
                title={t('no_events_title', 'No upcoming events')}
                description={t('no_events_desc', 'When your community plans an event, it will show up here.')}
                actionLabel={manager ? t('plan_an_event', 'Plan an event') : undefined}
                onAction={manager ? () => router.navigate('/(resident)/events/create' as any) : undefined}
              />
            </View>
          ) : undefined
        }
      />
    </ScreenShell>
  );
}
