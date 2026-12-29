import { renderHook } from '@testing-library/react-native';
import { ALL_TABS, MAIN_TABS, resetToTabRoot } from '../tabConfig';
import { useAllowedMainTabs } from '../useAllowedMainTabs';

let mockUser: any = null;
jest.mock('@/src/features/auth/hooks/useAuth', () => ({ useAuth: () => ({ user: mockUser }) }));

const stack = (...names: string[]) => ({
  key: 'stack-1',
  index: names.length - 1,
  routes: names.map((name, i) => ({ key: `${name}-${i}`, name })),
});

describe('main tabs', () => {
  it('keeps the four existing tabs and routes, in order', () => {
    expect(MAIN_TABS.map((t) => [t.label, t.route])).toEqual([
      ['Home', '/(resident)/dashboard'],
      ['View All', '/(resident)/all-features'],
      ['Directory', '/(resident)/directory'],
      ['Settings', '/(resident)/settings'],
    ]);
  });

  it('leaves a tab alone when it is already on its own page', () => {
    expect(resetToTabRoot({ key: 'k', name: '(menu)', state: stack('all-features') })).toBeNull();
    expect(resetToTabRoot({ key: 'k', name: '(menu)' })).toBeNull();
  });

  it('returns to the existing root page, keeping its key and so its state', () => {
    const action = resetToTabRoot({ key: 'k', name: '(menu)', state: stack('all-features', 'amenities') });
    expect(action?.target).toBe('stack-1');
    expect(action?.payload.routes).toEqual([{ key: 'all-features-0', name: 'all-features' }]);
  });

  it('opens the root page when a deep link started the stack somewhere else', () => {
    const action = resetToTabRoot({ key: 'k', name: '(home)', state: stack('visitor') });
    expect(action?.payload.routes).toEqual([{ name: 'dashboard' }]);
  });
});

describe('tabs per persona', () => {
  const labelsFor = async (user: any) => {
    mockUser = user;
    const { result } = await renderHook(() => useAllowedMainTabs());
    return result.current.map((tab) => tab.label);
  };
  const guard = (...permissions: string[]) => ({
    role: 'Security Guard',
    permissions: ['visitor:guard', 'visitor:gate_console', ...permissions],
  });

  it('gives a guard the gate tabs', async () => {
    expect(await labelsFor(guard('visitor:security_logs'))).toEqual(['Gate', 'Walk-ins', 'Logs', 'More']);
  });

  it('hides Logs from a guard whose role may not read them', async () => {
    expect(await labelsFor(guard())).toEqual(['Gate', 'Walk-ins', 'More']);
  });

  it('keeps the existing tabs for everyone else', async () => {
    const resident = { role: 'Resident Owner', permissions: ['visitor:resident', 'directory:read'] };
    expect(await labelsFor(resident)).toEqual(['Home', 'View All', 'Directory', 'Settings']);
    expect(await labelsFor({ ...resident, permissions: ['visitor:resident'] })).toEqual(['Home', 'View All', 'Settings']);
    expect(await labelsFor({ role: 'Community Admin', permissions: ['*'] })).toEqual(['Home', 'View All', 'Directory', 'Settings']);
  });

  it('registers every tab stack exactly once', () => {
    const groups = ALL_TABS.map((tab) => tab.group);
    expect(new Set(groups).size).toBe(groups.length);
    expect(groups).toEqual(expect.arrayContaining(['(home)', '(menu)', '(people)', '(preferences)', '(walkins)', '(logs)']));
  });
});

describe('native tab bar', () => {
  const nativeFor = (os: string, version: string | number, isPad = false) => {
    let result: boolean[] = [];
    jest.isolateModules(() => {
      jest.doMock('react-native', () => ({ Platform: { OS: os, Version: version, isPad } }));
      const { hasNativeTabBar } = require('../tabConfig');
      result = [hasNativeTabBar('guard'), hasNativeTabBar('default')];
    });
    jest.dontMock('react-native');
    return result;
  };

  it('is used on Android by guards only', () => {
    expect(nativeFor('android', 35)).toEqual([true, false]);
  });

  it('does not depend on the role on iPhone and iPad', () => {
    expect(nativeFor('ios', '26.3')).toEqual([true, true]);
    expect(nativeFor('ios', '18.5')).toEqual([false, false]);
    expect(nativeFor('ios', '26.3', true)).toEqual([false, false]);
  });
});
