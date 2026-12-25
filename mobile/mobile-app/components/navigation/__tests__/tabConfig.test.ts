import { MAIN_TABS, resetToTabRoot } from '../tabConfig';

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
