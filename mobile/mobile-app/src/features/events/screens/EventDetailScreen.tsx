import { Icon } from '@/components/ui/icon';
import React, { useCallback, useEffect, useState } from 'react';
import { View, ScrollView, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useSelector } from 'react-redux';
import { CalendarDays, MapPin, Users, CalendarPlus, Minus, Plus, Pencil } from 'lucide-react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useTranslation } from '@/src/utils/i18n';
import { successHaptic, tapHaptic } from '@/lib/feedback';
import { eventService, type CommunityEvent, type EventResponse } from '../services/eventService';
import { formatEventWhen } from '../components/EventCard';
import { addEventToCalendar } from '../utils/calendar';
import { canManageEvents } from '../utils/permissions';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export default function EventDetailScreen({ eventId }: { eventId: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const user = useSelector((s: any) => s.auth?.user);
  const manager = canManageEvents(user);

  const [event, setEvent] = useState<CommunityEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [guests, setGuests] = useState(0);
  const [saving, setSaving] = useState<EventResponse | null>(null);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);

  const load = useCallback(async () => {
    if (!eventId) return;
    setLoading(true);
    setError(null);
    try {
      const e = await eventService.get(eventId);
      setEvent(e);
      setGuests(e.myGuests || 0);
    } catch (err: any) {
      setError(err?.message || 'Could not load this event.');
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    load();
  }, [load]);

  const answer = async (response: EventResponse) => {
    if (!event) return;
    setSaving(response);
    setNotice(null);
    tapHaptic();
    try {
      const updated = await eventService.rsvp(event.id, response, response === 'NOT_GOING' ? 0 : guests);
      setEvent({ ...event, ...updated, attendees: event.attendees });
      if (response === 'GOING') successHaptic();
      setNotice({
        ok: true,
        text:
          response === 'GOING'
            ? t('rsvp_saved_going', "You're going. See you there!")
            : response === 'MAYBE'
              ? t('rsvp_saved_maybe', 'Marked as maybe.')
              : t('rsvp_saved_not_going', 'Marked as not going.'),
      });
    } catch (err: any) {
      setNotice({ ok: false, text: err?.message || 'Could not save your answer.' });
    } finally {
      setSaving(null);
    }
  };

  const addToCalendar = async () => {
    if (!event) return;
    const result = await addEventToCalendar({
      title: event.title,
      location: event.location,
      notes: event.description,
      start: new Date(event.startDateTime),
      end: new Date(event.endDateTime),
    });
    if (result.ok) successHaptic();
    setNotice({ ok: result.ok, text: result.message });
  };

  const cancelEvent = () => {
    if (!event) return;
    Alert.alert(
      t('cancel_event_title', 'Cancel this event?'),
      t('cancel_event_body', 'Everyone who said going or maybe will be told.'),
      [
        { text: t('keep_event', 'Keep event'), style: 'cancel' },
        {
          text: t('cancel_event', 'Cancel event'),
          style: 'destructive',
          onPress: async () => {
            try {
              await eventService.cancel(event.id);
              await load();
            } catch (err: any) {
              setNotice({ ok: false, text: err?.message || 'Could not cancel the event.' });
            }
          },
        },
      ]
    );
  };

  const ended = event ? new Date(event.endDateTime).getTime() <= Date.now() : false;
  const cancelled = event?.status === 'CANCELLED';
  const canAnswer = !!event && !ended && !cancelled;
  const full = event?.seatsLeft !== null && event?.seatsLeft !== undefined && event.seatsLeft <= 0 && event.myResponse !== 'GOING';
  const maxGuests = event?.maxGuestsPerRsvp ?? 0;

  return (
    <ScreenShell
      title={event?.title || t('event', 'Event')}
      iconName="CalendarDays"
      loading={loading && !event}
      error={error}
      onRetry={load}
    >
      {event ? (
        <ScrollView {...screenScrollProps} contentContainerStyle={{ padding: 16, paddingBottom: 120 }} className="flex-1" keyboardShouldPersistTaps="handled">
          <View className="bg-card border border-border rounded-2xl p-4 gap-3">
            {cancelled ? <StatusBadge label="Cancelled" variant="danger" /> : null}
            {cancelled && event.cancelReason ? (
              <Text variant="muted" className="text-xs">{event.cancelReason}</Text>
            ) : null}
            <View className="flex-row items-center gap-2">
              <Icon as={CalendarDays} size={16} className="text-primary" />
              <Text className="flex-1 text-sm font-semibold text-foreground">
                {formatEventWhen(event.startDateTime, event.endDateTime)}
              </Text>
            </View>
            {event.location ? (
              <View className="flex-row items-center gap-2">
                <Icon as={MapPin} size={16} className="text-primary" />
                <Text className="flex-1 text-sm text-foreground">{event.location}</Text>
              </View>
            ) : null}
            <View className="flex-row items-center gap-2">
              <Icon as={Users} size={16} className="text-primary" />
              <Text className="flex-1 text-sm text-foreground">
                {event.seatsTaken} going{event.maybe ? ` · ${event.maybe} maybe` : ''}
                {event.seatsLeft !== null ? ` · ${event.seatsLeft} seat${event.seatsLeft === 1 ? '' : 's'} left` : ''}
              </Text>
            </View>
            {event.description ? (
              <Text className="text-sm text-foreground leading-relaxed">{event.description}</Text>
            ) : null}
          </View>

          {canAnswer ? (
            <View className="bg-card border border-border rounded-2xl p-4 gap-3 mt-3">
              <Text className="text-sm font-bold text-foreground">{t('are_you_going', 'Are you going?')}</Text>

              {maxGuests > 0 ? (
                <View className="flex-row items-center justify-between">
                  <Text className="text-sm text-foreground">{t('bring_guests', 'Guests you are bringing')}</Text>
                  <View className="flex-row items-center gap-3">
                    <Button size="sm" variant="outline" disabled={guests <= 0} onPress={() => setGuests((g) => Math.max(0, g - 1))} accessibilityLabel="Fewer guests">
                      <Icon as={Minus} size={14} className="text-foreground" />
                    </Button>
                    <Text className="text-base font-bold w-6 text-center text-foreground">{guests}</Text>
                    <Button size="sm" variant="outline" disabled={guests >= maxGuests} onPress={() => setGuests((g) => Math.min(maxGuests, g + 1))} accessibilityLabel="More guests">
                      <Icon as={Plus} size={14} className="text-foreground" />
                    </Button>
                  </View>
                </View>
              ) : null}

              <View className="flex-row gap-2">
                <Button
                  className="flex-1"
                  variant={event.myResponse === 'GOING' ? 'default' : 'outline'}
                  onPress={() => answer('GOING')}
                  loading={saving === 'GOING'}
                  disabled={!!saving || (full && event.myResponse !== 'GOING')}
                >
                  <Text className={event.myResponse === 'GOING' ? 'font-bold text-primary-foreground' : 'font-bold'}>
                    {full ? t('event_full', 'Full') : t('going', 'Going')}
                  </Text>
                </Button>
                <Button
                  className="flex-1"
                  variant={event.myResponse === 'MAYBE' ? 'default' : 'outline'}
                  onPress={() => answer('MAYBE')}
                  loading={saving === 'MAYBE'}
                  disabled={!!saving}
                >
                  <Text className={event.myResponse === 'MAYBE' ? 'font-bold text-primary-foreground' : 'font-bold'}>
                    {t('maybe', 'Maybe')}
                  </Text>
                </Button>
                <Button
                  className="flex-1"
                  variant={event.myResponse === 'NOT_GOING' ? 'default' : 'outline'}
                  onPress={() => answer('NOT_GOING')}
                  loading={saving === 'NOT_GOING'}
                  disabled={!!saving}
                >
                  <Text className={event.myResponse === 'NOT_GOING' ? 'font-bold text-primary-foreground' : 'font-bold'}>
                    {t('cant_go', "Can't go")}
                  </Text>
                </Button>
              </View>
            </View>
          ) : ended ? (
            <Text variant="muted" className="text-center mt-4 text-xs">{t('event_ended', 'This event has ended.')}</Text>
          ) : null}

          {notice ? (
            <Text className={`mt-3 text-xs font-semibold ${notice.ok ? 'text-success' : 'text-destructive'}`} accessibilityLiveRegion="polite">
              {notice.text}
            </Text>
          ) : null}

          {!cancelled && !ended ? (
            <Button variant="outline" className="mt-3" onPress={addToCalendar}>
              <View className="flex-row items-center gap-2">
                <Icon as={CalendarPlus} size={16} className="text-foreground" />
                <Text className="font-semibold">{t('add_to_calendar', 'Add to my calendar')}</Text>
              </View>
            </Button>
          ) : null}

          {manager ? (
            <View className="mt-4 gap-3">
              {!cancelled && !ended ? (
                <View className="flex-row gap-2">
                  <Button variant="outline" className="flex-1" onPress={() => router.navigate({ pathname: '/(resident)/events/create' as any, params: { eventId: event.id } })}>
                    <View className="flex-row items-center gap-2">
                      <Icon as={Pencil} size={14} className="text-foreground" />
                      <Text className="font-semibold">{t('edit_event', 'Edit')}</Text>
                    </View>
                  </Button>
                  <Button variant="destructive" className="flex-1" onPress={cancelEvent}>
                    <Text className="font-semibold text-destructive-foreground">{t('cancel_event', 'Cancel event')}</Text>
                  </Button>
                </View>
              ) : null}

              <View className="bg-card border border-border rounded-2xl p-4 gap-2">
                <Text className="text-sm font-bold text-foreground">
                  {t('who_is_coming', 'Who is coming')} ({event.attendees?.length || 0})
                </Text>
                {(event.attendees || []).length === 0 ? (
                  <Text variant="muted" className="text-xs">{t('no_rsvps_yet', 'No answers yet.')}</Text>
                ) : (
                  (event.attendees || []).map((a, i) => (
                    <View key={`${a.name}-${i}`} className="flex-row items-center justify-between">
                      <Text className="text-sm text-foreground">
                        {a.name}{a.guests ? ` +${a.guests}` : ''}
                      </Text>
                      <StatusBadge label={a.response === 'GOING' ? 'Going' : 'Maybe'} variant={a.response === 'GOING' ? 'success' : 'neutral'} size="sm" />
                    </View>
                  ))
                )}
              </View>
            </View>
          ) : null}
        </ScrollView>
      ) : null}
    </ScreenShell>
  );
}
