import { canManageEvents } from '../utils/permissions';
import { addEventToCalendar } from '../utils/calendar';

const input = { title: 'Diwali', location: 'Clubhouse', start: new Date('2030-11-01T13:00:00Z'), end: new Date('2030-11-01T15:00:00Z') };

describe('canManageEvents', () => {
  it('allows admins and anyone who can create notices', () => {
    expect(canManageEvents({ role: 'Community Admin' })).toBe(true);
    expect(canManageEvents({ role: 'Resident', permissions: ['notices:create'] })).toBe(true);
    expect(canManageEvents({ role: 'Resident', permissions: ['notices.manage_notices'] })).toBe(true);
    expect(canManageEvents({ role: 'Resident', permissions: ['*'] })).toBe(true);
  });
  it('does not allow ordinary residents', () => {
    expect(canManageEvents({ role: 'Resident', permissions: ['notices:read', 'notices:active_board'] })).toBe(false);
    expect(canManageEvents(null)).toBe(false);
  });
});

describe('addEventToCalendar', () => {
  afterEach(() => {
    jest.resetModules();
    jest.dontMock('expo-calendar');
  });

  it('asks for permission and adds the event with a reminder an hour before', async () => {
    const createEventAsync = jest.fn().mockResolvedValue('evt-1');
    jest.doMock('expo-calendar', () => ({
      requestCalendarPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
      getDefaultCalendarAsync: jest.fn().mockResolvedValue({ id: 'cal-1' }),
      getCalendarsAsync: jest.fn().mockResolvedValue([{ id: 'cal-1', allowsModifications: true, isPrimary: true }]),
      EntityTypes: { EVENT: 'event' },
      createEventAsync,
    }));
    const { addEventToCalendar: add } = require('../utils/calendar');
    const result = await add(input);
    expect(result.ok).toBe(true);
    expect(createEventAsync).toHaveBeenCalledWith(
      'cal-1',
      expect.objectContaining({ title: 'Diwali', location: 'Clubhouse', alarms: [{ relativeOffset: -60 }] })
    );
  });

  it('explains what to do when calendar access is refused', async () => {
    const createEventAsync = jest.fn();
    jest.doMock('expo-calendar', () => ({
      requestCalendarPermissionsAsync: jest.fn().mockResolvedValue({ status: 'denied' }),
      createEventAsync,
    }));
    const { addEventToCalendar: add } = require('../utils/calendar');
    const result = await add(input);
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/Settings/);
    expect(createEventAsync).not.toHaveBeenCalled();
  });

  it('answers clearly instead of crashing when the native module is missing', async () => {
    jest.doMock('expo-calendar', () => {
      throw new Error('Cannot find native module');
    });
    const { addEventToCalendar: add } = require('../utils/calendar');
    const result = await add(input);
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/Update the app/);
  });
});

// keep the static import used so the module is type-checked
void addEventToCalendar;
