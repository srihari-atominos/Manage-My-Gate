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
