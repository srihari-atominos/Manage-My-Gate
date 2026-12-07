import { createSocketLifecycle, visitorRefetchPlan, BACKGROUND_DISCONNECT_DELAY_MS } from '../socketLifecycle';

const makeSocket = () => {
  const sock = { connected: true, connect: jest.fn(() => { sock.connected = true; }), disconnect: jest.fn(() => { sock.connected = false; }) };
  return sock;
};

describe('socket background lifecycle', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('closes the socket after a while in the background', () => {
    const sock = makeSocket();
    const onState = createSocketLifecycle(() => sock);
    onState('background');
    jest.advanceTimersByTime(BACKGROUND_DISCONNECT_DELAY_MS - 1);
    expect(sock.disconnect).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(sock.disconnect).toHaveBeenCalledTimes(1);
  });

  it('keeps the socket for a short trip out of the app', () => {
    const sock = makeSocket();
    const onState = createSocketLifecycle(() => sock);
    onState('background');
    jest.advanceTimersByTime(5000);
    onState('active');
    jest.advanceTimersByTime(BACKGROUND_DISCONNECT_DELAY_MS * 2);
    expect(sock.disconnect).not.toHaveBeenCalled();
    expect(sock.connect).not.toHaveBeenCalled();
  });

  it('reconnects when the app is opened again', () => {
    const sock = makeSocket();
    const onState = createSocketLifecycle(() => sock);
    onState('background');
    jest.advanceTimersByTime(BACKGROUND_DISCONNECT_DELAY_MS);
    onState('active');
    expect(sock.connect).toHaveBeenCalledTimes(1);
    expect(sock.connected).toBe(true);
  });

  it('ignores inactive (control centre, call banner)', () => {
    const sock = makeSocket();
    createSocketLifecycle(() => sock)('inactive');
    jest.advanceTimersByTime(BACKGROUND_DISCONNECT_DELAY_MS * 2);
    expect(sock.disconnect).not.toHaveBeenCalled();
  });
});

describe('visitor event refetch plan', () => {
  const resident = { id: 'u1', permissions: ['visitor:resident'] };

  it('a resident does not reload for someone else\'s pass or visitor', () => {
    expect(visitorRefetchPlan({ createdById: 'u2' }, resident)).toEqual({ passes: false, activeVisitors: false });
    expect(visitorRefetchPlan({ residentId: 'u2' }, resident)).toEqual({ passes: false, activeVisitors: false });
  });

  it('a resident reloads their passes for their own events, never the staff list', () => {
    expect(visitorRefetchPlan({ createdById: 'u1' }, resident)).toEqual({ passes: true, activeVisitors: false });
    expect(visitorRefetchPlan({ residentId: 'u1' }, resident)).toEqual({ passes: true, activeVisitors: false });
  });

  it('events from an older server without an owner still reload the pass list', () => {
    expect(visitorRefetchPlan({ passId: 'p1' }, resident)).toEqual({ passes: true, activeVisitors: false });
  });

  it('gate staff and admins reload everything', () => {
    expect(visitorRefetchPlan({ createdById: 'u2' }, { id: 'g1', permissions: ['visitor:guard'] })).toEqual({ passes: true, activeVisitors: true });
    expect(visitorRefetchPlan({ residentId: 'u2' }, { id: 'a1', permissions: ['visitor:admin'] })).toEqual({ passes: true, activeVisitors: true });
  });
});
