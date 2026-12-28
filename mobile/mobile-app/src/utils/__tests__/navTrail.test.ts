type Trail = typeof import('../navTrail');

const flush = () => Promise.resolve();

describe('navTrail', () => {
  let trail: Trail;
  let now = 0;

  beforeEach(() => {
    jest.resetModules();
    now = 1_000_000;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    trail = require('../navTrail');
  });
  afterEach(() => jest.restoreAllMocks());

  const visit = (path: string, dwell = 5000) => {
    trail.recordPath(path);
    now += dwell;
  };

  it('returns to the page before a gateway, however slowly it redirects', async () => {
    visit('/dashboard');
    visit('/all-features');
    // The gateway's own effect runs before the root layout records it.
    trail.markReplace();
    trail.recordPath('/billing');
    await flush();
    now += 900;
    visit('/admin/billing');

    expect(trail.getPreviousPath()).toBe('/all-features');
  });

  it('drops a finished form that replaced itself with the result', async () => {
    visit('/complaints/dashboard');
    visit('/complaints/raise-ticket');
    trail.markReplace();
    await flush();
    visit('/complaints/my-tickets');

    expect(trail.getPreviousPath()).toBe('/complaints/dashboard');
  });

  it('keeps a dock tab the user switched away from', async () => {
    visit('/admin/villas');
    visit('/dashboard');
    trail.markReplace();
    await flush();
    visit('/all-features');

    expect(trail.getPreviousPath()).toBe('/dashboard');
  });

  it('forgets a replace that never changed the page', async () => {
    visit('/dashboard');
    visit('/amenities/discover');
    trail.markReplace();
    await flush();
    now += 5000;
    visit('/amenities/my-bookings');

    expect(trail.getPreviousPath()).toBe('/amenities/discover');
  });
});

describe('navTrail redirect-only gateways', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.resetModules();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('skips the redirect-only /billing gateway when going back from /admin/billing', () => {
    const { recordPath, getPreviousPath, goBackToPrevious } = require('../navTrail');
    const router = {
      canGoBack: jest.fn(() => true),
      back: jest.fn(),
      replace: jest.fn(),
    };

    recordPath('/dashboard');
    jest.advanceTimersByTime(1000);
    recordPath('/all-features');
    jest.advanceTimersByTime(1000);
    recordPath('/billing');
    recordPath('/admin/billing');

    expect(getPreviousPath()).toBe('/all-features');
    expect(goBackToPrevious(router)).toBe(true);
    expect(router.back).toHaveBeenCalledTimes(1);

    // Simulate stack successfully landing back on /all-features
    recordPath('/all-features');
    jest.advanceTimersByTime(1000);
    // Immediately navigate to another screen before the 450ms timer would have fired
    recordPath('/notices');
    jest.advanceTimersByTime(500);

    expect(router.replace).not.toHaveBeenCalled();
  });

  it('skips /billing for residents redirected to /billing/my-dues and replaces if back stays put', () => {
    const { recordPath, getPreviousPath, goBackToPrevious } = require('../navTrail');
    const router = {
      canGoBack: jest.fn(() => true),
      back: jest.fn(),
      replace: jest.fn(),
    };

    recordPath('/dashboard');
    jest.advanceTimersByTime(1000);
    recordPath('/billing');
    recordPath('/billing/my-dues');

    expect(getPreviousPath()).toBe('/dashboard');
    expect(goBackToPrevious(router)).toBe(true);
    expect(router.back).toHaveBeenCalledTimes(1);

    // Simulate back bouncing off /billing back to /billing/my-dues
    recordPath('/billing');
    recordPath('/billing/my-dues');
    jest.advanceTimersByTime(500);

    expect(router.replace).toHaveBeenCalledWith('/dashboard');
  });

  it('replaces directly to previous non-gateway path when canGoBack is false', () => {
    const { recordPath, goBackToPrevious } = require('../navTrail');
    const router = {
      canGoBack: jest.fn(() => false),
      back: jest.fn(),
      replace: jest.fn(),
    };

    recordPath('/all-features');
    jest.advanceTimersByTime(1000);
    recordPath('/billing?source=notification');
    recordPath('/admin/billing');

    expect(goBackToPrevious(router)).toBe(true);
    expect(router.back).not.toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith('/all-features');
  });
});

it('keeps the page before a gateway even when the gateway marks a replace', async () => {
  jest.resetModules();
  let now = 1_000_000;
  const clock = jest.spyOn(Date, 'now').mockImplementation(() => now);
  const { recordPath, markReplace, getPreviousPath } = require('../navTrail');
  recordPath('/dashboard');
  now += 5000;
  recordPath('/wallet');
  now += 5000;
  recordPath('/billing');
  markReplace();
  await Promise.resolve();
  recordPath('/admin/billing');
  expect(getPreviousPath()).toBe('/wallet');
  clock.mockRestore();
});
