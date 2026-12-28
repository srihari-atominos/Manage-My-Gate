describe('navTrail', () => {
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
    recordPath('/all-features');
    recordPath('/billing');
    recordPath('/admin/billing');

    expect(getPreviousPath()).toBe('/all-features');
    expect(goBackToPrevious(router)).toBe(true);
    expect(router.back).toHaveBeenCalledTimes(1);

    // Simulate stack successfully landing back on /all-features
    recordPath('/all-features');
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
    recordPath('/billing?source=notification');
    recordPath('/admin/billing');

    expect(goBackToPrevious(router)).toBe(true);
    expect(router.back).not.toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith('/all-features');
  });
});
