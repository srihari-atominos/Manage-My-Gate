import { getUiPersona } from '../persona';
import { resolvePersonaHref, setRoutePersona } from '../personaRoutes';

const GUARD_PERMISSIONS = ['visitor:guard', 'visitor:gate_console', 'directory:read'];

describe('getUiPersona', () => {
  it.each([
    ['a security guard', { role: 'Security Guard', permissions: GUARD_PERMISSIONS }, 'guard'],
    ['a custom guard role', { role: 'Night Gatekeeper', permissions: ['visitor:guard'] }, 'guard'],
    ['a new security role under any name', { role: 'Watchman', permissions: ['visitor:guard', 'visitor:gate_console', 'visitor:security_logs'] }, 'guard'],
    ['a manager with gate access', { role: 'Estate Manager', permissions: GUARD_PERMISSIONS }, 'default'],
    ['a resident who also has gate access', { role: 'Resident Volunteer', permissions: ['visitor:guard', 'visitor:resident'] }, 'default'],
    ['a role that runs visitor admin', { role: 'Front Desk', permissions: ['visitor:guard', 'visitor:admin_console'] }, 'default'],
    ['the active role of someone with several', { role: 'Security Guard', roles: ['Resident Owner', 'Security Guard'], permissions: GUARD_PERMISSIONS }, 'guard'],
    ['a guard whose role has no gate access', { role: 'Security Guard', permissions: ['visitor:security_logs', 'directory:read'] }, 'default'],
    ['a manager holding visitor:admin', { role: 'Facility Manager', permissions: ['visitor:admin', 'visitor:gate_console'] }, 'default'],
    ['a community admin with gate access', { role: 'Community Admin', permissions: GUARD_PERMISSIONS }, 'default'],
    ['a platform user in a guard role', { role: 'Security Guard', isPlatform: true, permissions: ['*'] }, 'default'],
    ['a resident', { role: 'Resident Owner', permissions: ['visitor:resident'] }, 'default'],
    ['nobody signed in', null, 'default'],
  ])('%s', (_name, user, expected) => {
    expect(getUiPersona(user as any)).toBe(expected);
  });
});

describe('resolvePersonaHref', () => {
  afterEach(() => setRoutePersona('default'));

  it('opens Settings and Directory inside More for guards', () => {
    expect(resolvePersonaHref('/(resident)/settings', 'guard')).toBe('/(resident)/more-settings');
    expect(resolvePersonaHref('/directory?q=a', 'guard')).toBe('/(resident)/more-directory?q=a');
  });

  it('rewrites object links too, keeping their params', () => {
    expect(resolvePersonaHref({ pathname: '/(resident)/directory', params: { a: '1' } }, 'guard')).toEqual({
      pathname: '/(resident)/more-directory',
      params: { a: '1' },
    });
  });

  it.each([
    ['/(resident)/visitor/gate-console', 'REQUESTS'],
    ['/(resident)/visitor/gate-console?tab=inside', 'INSIDE'],
    ['/(resident)/visitor/walk-ins', 'REQUESTS'],
    [{ pathname: '/(resident)/visitor/gate-console', params: { tab: 'INSIDE' } }, 'INSIDE'],
  ])('sends old gate link %j to the Walk-ins tab', (href, tab) => {
    expect(resolvePersonaHref<any>(href, 'guard')).toEqual({
      pathname: '/(resident)/gate-walk-ins',
      params: { tab, at: expect.any(String) },
    });
    expect(resolvePersonaHref<any>(href, 'default')).toEqual(href);
  });

  it('changes nothing for everyone else', () => {
    expect(resolvePersonaHref('/(resident)/settings')).toBe('/(resident)/settings');
    expect(resolvePersonaHref('/directory')).toBe('/directory');
  });

  it('follows the persona set by the tab bar', () => {
    setRoutePersona('guard');
    expect(resolvePersonaHref('/settings')).toBe('/(resident)/more-settings');
  });

  it.each([
    '/(resident)/settings/features-guide',
    '/(resident)/directory/conversation/1',
    '/(resident)/amenities/settings',
    '/(resident)/admin/staff/directory',
    '/(resident)/dashboard',
  ])('leaves %s alone', (href) => {
    expect(resolvePersonaHref(href, 'guard')).toBe(href);
  });
});
