import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';
import { useRouter } from 'expo-router';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/common/DatePicker';
import { TimePicker } from '@/components/common/TimePicker';
import { useTranslation } from '@/src/utils/i18n';
import { successHaptic } from '@/lib/feedback';
import { eventService } from '../services/eventService';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
const combine = (day: Date, time: Date) => {
  const d = new Date(day);
  d.setHours(time.getHours(), time.getMinutes(), 0, 0);
  return d;
};

const nextHour = () => {
  const d = new Date();
  d.setHours(d.getHours() + 1, 0, 0, 0);
  return d;
};

export default function EventFormScreen({ eventId }: { eventId?: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const editing = !!eventId;

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [day, setDay] = useState<Date>(() => nextHour());
  const [startTime, setStartTime] = useState<Date>(() => nextHour());
  const [endTime, setEndTime] = useState<Date>(() => new Date(nextHour().getTime() + 2 * 3600000));
  const [capacity, setCapacity] = useState('');
  const [maxGuests, setMaxGuests] = useState('4');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!eventId) return;
    eventService
      .get(eventId)
      .then((e) => {
        setTitle(e.title);
        setDescription(e.description || '');
        setLocation(e.location || '');
        setDay(new Date(e.startDateTime));
        setStartTime(new Date(e.startDateTime));
        setEndTime(new Date(e.endDateTime));
        setCapacity(e.capacity ? String(e.capacity) : '');
        setMaxGuests(String(e.maxGuestsPerRsvp));
      })
      .catch((err) => setError(err?.message || 'Could not load the event.'));
  }, [eventId]);

  const submit = async () => {
    setError(null);
    if (title.trim().length < 3) return setError(t('event_title_short', 'Give the event a title (at least 3 letters).'));
    const start = combine(day, startTime);
    const end = combine(day, endTime);
    if (end <= start) return setError(t('event_end_after_start', 'The event must end after it starts.'));
    if (!editing && end <= new Date()) return setError(t('event_in_past', 'Pick a time in the future.'));

    const draft = {
      title: title.trim(),
      description: description.trim(),
      location: location.trim(),
      startDateTime: start.toISOString(),
      endDateTime: end.toISOString(),
      capacity: Number(capacity) || 0,
      maxGuestsPerRsvp: Math.max(0, Math.min(20, Number(maxGuests) || 0)),
    };
    setSaving(true);
    try {
      const saved = editing ? await eventService.update(eventId!, draft) : await eventService.create(draft);
      successHaptic();
      router.replace(`/(resident)/events/${saved.id}` as any);
    } catch (err: any) {
      setError(err?.message || 'Could not save the event.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenShell
      title={editing ? t('edit_event_title', 'Edit event') : t('new_event_title', 'New event')}
      subtitle={editing ? undefined : t('new_event_sub', 'Your community is notified when you publish')}
      iconName="CalendarPlus"
    >
      {/* Keyboard-aware so the focused field (e.g. Seats, low on the form) scrolls above the keyboard */}
      <KeyboardAwareScrollView {...screenScrollProps} contentContainerStyle={{ padding: 16, paddingBottom: 140 }} keyboardShouldPersistTaps="handled" className="flex-1">
        <View className="gap-4">
          <Input label={t('event_title', 'Title')} value={title} onChangeText={setTitle} placeholder="e.g. Diwali get-together" maxLength={150} />
          <Input label={t('event_location', 'Where')} value={location} onChangeText={setLocation} placeholder="e.g. Clubhouse lawn" maxLength={200} />
          <Input
            label={t('event_description', 'Details')}
            value={description}
            onChangeText={setDescription}
            placeholder={t('event_description_ph', 'What should people know?')}
            multiline
            numberOfLines={4}
            maxLength={3000}
          />
          <DatePicker label={t('event_date', 'Date')} value={day} onChange={setDay} minDate={new Date()} />
          <View className="flex-row gap-3">
            <View className="flex-1">
              <TimePicker label={t('event_starts', 'Starts')} value={startTime} onChange={setStartTime} />
            </View>
            <View className="flex-1">
              <TimePicker label={t('event_ends', 'Ends')} value={endTime} onChange={setEndTime} />
            </View>
          </View>
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Input
                label={t('event_capacity', 'Seats (blank = no limit)')}
                value={capacity}
                onChangeText={(v) => setCapacity(v.replace(/[^0-9]/g, ''))}
                keyboardType="number-pad"
                placeholder="No limit"
              />
            </View>
            <View className="flex-1">
              <Input
                label={t('event_max_guests', 'Guests per RSVP')}
                value={maxGuests}
                onChangeText={(v) => setMaxGuests(v.replace(/[^0-9]/g, ''))}
                keyboardType="number-pad"
              />
            </View>
          </View>

          {error ? (
            <Text className="text-xs font-semibold text-destructive" accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}

          <Button onPress={submit} loading={saving} disabled={saving} className="mt-2">
            <Text className="font-bold text-primary-foreground">
              {editing ? t('save_changes', 'Save changes') : t('publish_event', 'Publish event')}
            </Text>
          </Button>
        </View>
      </KeyboardAwareScrollView>
    </ScreenShell>
  );
}
