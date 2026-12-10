import { Platform } from 'react-native';

export interface CalendarEventInput {
  title: string;
  location?: string;
  notes?: string;
  start: Date;
  end: Date;
}

export interface CalendarResult {
  ok: boolean;
  message: string;
}

/**
 * Adds an event to the phone's calendar with a reminder one hour before. expo-calendar is loaded lazily so a
 * build that does not contain the native module yet answers with a clear message instead of crashing.
 */
export async function addEventToCalendar(input: CalendarEventInput): Promise<CalendarResult> {
  if (Platform.OS === 'web') {
    return { ok: false, message: 'Calendar sync is available in the mobile app.' };
  }
  let Calendar: any;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    Calendar = require('expo-calendar');
  } catch {
    return { ok: false, message: 'Update the app to add events to your calendar.' };
  }

  try {
    const permission = await Calendar.requestCalendarPermissionsAsync();
    if (permission?.status !== 'granted') {
      return { ok: false, message: 'Allow calendar access in Settings to add this event.' };
    }

    let calendarId: string | undefined;
    if (Platform.OS === 'ios') {
      const def = await Calendar.getDefaultCalendarAsync();
      calendarId = def?.id;
    } else {
      const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
      const writable = calendars.filter((c: any) => c.allowsModifications);
      calendarId = (writable.find((c: any) => c.isPrimary) || writable[0])?.id;
    }
    if (!calendarId) return { ok: false, message: 'No calendar on this phone can take new events.' };

    await Calendar.createEventAsync(calendarId, {
      title: input.title,
      location: input.location || undefined,
      notes: input.notes || undefined,
      startDate: input.start,
      endDate: input.end,
      alarms: [{ relativeOffset: -60 }],
    });
    return { ok: true, message: 'Added to your calendar with a reminder one hour before.' };
  } catch (err: any) {
    return { ok: false, message: err?.message || 'Could not add the event to your calendar.' };
  }
}
