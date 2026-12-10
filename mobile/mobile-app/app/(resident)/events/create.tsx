import React from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useSelector } from 'react-redux';
import EventFormScreen from '@/src/features/events/screens/EventFormScreen';
import { canManageEvents } from '@/src/features/events/utils/permissions';

export default function EventCreateRoute() {
  const { eventId } = useLocalSearchParams<{ eventId?: string }>();
  const user = useSelector((state: any) => state.auth?.user);
  if (!canManageEvents(user)) return <Redirect href={'/(resident)/events' as any} />;
  return <EventFormScreen eventId={eventId ? String(eventId) : undefined} />;
}
